# NexFlow Pulse Overview

NexFlow Pulse is a cloud-native HTTP scheduler that executes HTTP requests on your behalf at specified intervals or times. It's designed for reliability, observability, and ease of integration.

---

## Core Concepts

### Jobs

A **Job** is a scheduled HTTP request. Each job defines:

- **Target URL** – The endpoint to call
- **HTTP Method** – GET, POST, PUT, PATCH, or DELETE
- **Schedule** – When to execute (interval or cron)
- **Headers & Body** – Optional custom request data
- **Retry Policy** – How to handle failures

```
┌─────────────────────────────────────────────────────────┐
│                        JOB                              │
├─────────────────────────────────────────────────────────┤
│  id: "550e8400-e29b-41d4-a716-446655440000"            │
│  targetUrl: "https://api.example.com/webhook"          │
│  method: "POST"                                         │
│  scheduleType: "interval"                               │
│  intervalSeconds: 60                                    │
│  status: "active"                                       │
│  nextRunAt: "2026-01-09T22:00:00Z"                     │
└─────────────────────────────────────────────────────────┘
```

### Runs

A **Run** is a single execution of a job. Runs track:

- **Started/Finished timestamps**
- **HTTP status code**
- **Response body** (truncated to 4KB)
- **Latency in milliseconds**
- **Error messages** (if failed)
- **Retry attempt number**

```
┌─────────────────────────────────────────────────────────┐
│                        RUN                              │
├─────────────────────────────────────────────────────────┤
│  id: "run-123"                                          │
│  jobId: "550e8400-..."                                  │
│  status: "success"                                      │
│  httpStatus: 200                                        │
│  latencyMs: 142                                         │
│  startedAt: "2026-01-09T22:00:00.000Z"                 │
│  finishedAt: "2026-01-09T22:00:00.142Z"                │
└─────────────────────────────────────────────────────────┘
```

---

## Schedule Types

### Interval Scheduling

Execute a job every N seconds:

```json
{
  "scheduleType": "interval",
  "intervalSeconds": 60
}
```

- Minimum interval: **1 second**
- Maximum interval: No limit
- After each execution, `nextRunAt` is set to `now + intervalSeconds`

### Cron Scheduling

Execute a job based on a cron expression:

```json
{
  "scheduleType": "cron",
  "cronExpression": "0 */6 * * *"
}
```

Common patterns:

| Expression | Schedule |
|------------|----------|
| `* * * * *` | Every minute |
| `0 * * * *` | Every hour |
| `0 0 * * *` | Every day at midnight |
| `0 9 * * 1` | Every Monday at 9 AM |
| `0 */6 * * *` | Every 6 hours |

---

## Job Lifecycle

```
                    ┌──────────────┐
                    │   CREATED    │
                    └──────┬───────┘
                           │
                           ▼
┌───────────────────────────────────────────────────┐
│                                                   │
│    ┌──────────┐     ┌──────────┐     ┌────────┐ │
│    │  ACTIVE  │────▶│ EXECUTE  │────▶│SUCCESS │ │
│    └────┬─────┘     └────┬─────┘     └────┬───┘ │
│         │                │                │     │
│         │                │                │     │
│         ▼                ▼                ▼     │
│    ┌──────────┐     ┌──────────┐     Schedule   │
│    │  PAUSED  │     │  FAILED  │     Next Run   │
│    └──────────┘     └────┬─────┘               │
│                          │                      │
│                          ▼                      │
│                    ┌──────────┐                 │
│                    │  RETRY?  │                 │
│                    └────┬─────┘                 │
│                    yes  │  no                   │
│                    ┌────┴────┐                  │
│                    ▼         ▼                  │
│              Schedule    ┌───────┐              │
│              Retry       │ ERROR │              │
│                          └───────┘              │
│                                                 │
└───────────────────────────────────────────────────┘
```

### Job States

| State | Description |
|-------|-------------|
| `active` | Job is scheduled and will execute at `nextRunAt` |
| `paused` | Job is paused; no executions until resumed |
| `error` | Job failed and exhausted all retries |

---

## Retry Policy

When an execution fails (network error, timeout, or non-2xx response), Pulse automatically retries:

### Exponential Backoff

Retry delays increase exponentially:

```
Retry 1: baseBackoff × 2^0 = 30s  (default)
Retry 2: baseBackoff × 2^1 = 60s
Retry 3: baseBackoff × 2^2 = 120s
...
Maximum: 1 hour cap
```

### Configuration

```json
{
  "maxRetries": 3,
  "retryBackoffSeconds": 30,
  "timeoutMs": 10000
}
```

| Parameter | Default | Description |
|-----------|---------|-------------|
| `maxRetries` | 3 | Number of retry attempts |
| `retryBackoffSeconds` | 30 | Base backoff time in seconds |
| `timeoutMs` | 10000 | Request timeout in milliseconds |

### Failure Conditions

An execution is marked as failed if:

- **Network error** – DNS failure, connection refused, etc.
- **Timeout** – Request exceeds `timeoutMs`
- **Non-2xx response** – HTTP status 4xx or 5xx

---

## Billing

### Per-Execution Pricing

Each job execution costs **$0.0015 USDC**, regardless of:

- HTTP method
- Request/response size
- Execution duration
- Success or failure

### What Counts as an Execution?

✅ **Billed:**
- Successful executions (2xx response)
- Failed executions (4xx, 5xx, timeout, network error)
- Retry attempts

❌ **Not Billed:**
- Paused jobs
- API calls (create, list, update, delete)
- Test runs (optional – may be billed depending on plan)

### Cost Estimation

```
Monthly cost = (executions per month) × $0.0015

Examples:
- 1 job, every minute   = 43,200 executions = $64.80/month
- 1 job, every hour     = 720 executions    = $1.08/month  
- 10 jobs, every 5 min  = 86,400 executions = $129.60/month
```

---

## Best Practices

### 1. Make Endpoints Idempotent

Pulse provides **at-least-once** delivery. Your endpoints should handle duplicate calls gracefully:

```javascript
app.post('/webhook', (req, res) => {
  const { jobId, executionId } = req.body;
  
  // Check if already processed
  if (alreadyProcessed(executionId)) {
    return res.status(200).json({ status: 'already_processed' });
  }
  
  // Process the request
  processWebhook(req.body);
  markAsProcessed(executionId);
  
  res.status(200).json({ status: 'ok' });
});
```

### 2. Respond Quickly

Return a response as soon as possible. Do heavy processing asynchronously:

```javascript
app.post('/webhook', async (req, res) => {
  // Acknowledge immediately
  res.status(202).json({ status: 'accepted' });
  
  // Process in background
  setImmediate(() => processInBackground(req.body));
});
```

### 3. Use Appropriate Timeouts

Set `timeoutMs` based on your endpoint's expected response time:

- Fast endpoints: 5,000ms (5 seconds)
- Standard APIs: 10,000ms (10 seconds)
- Slow operations: 30,000ms (30 seconds)

### 4. Monitor Job Health

Regularly check job status and runs:

```bash
# Check job status
curl https://api.nexflowapp.app/v1/pulse/jobs/YOUR_JOB_ID

# Check recent runs
curl https://api.nexflowapp.app/v1/pulse/jobs/YOUR_JOB_ID/runs?limit=10
```

### 5. Use Test Runs for Debugging

Before relying on scheduled executions, verify your endpoint works:

```bash
curl -X POST https://api.nexflowapp.app/v1/pulse/jobs/YOUR_JOB_ID/test-run
```

---

## Request Headers

Pulse adds these headers to every request:

| Header | Description |
|--------|-------------|
| `User-Agent` | `NexFlow-Pulse/1.0` |
| `X-Pulse-Job-Id` | The job's unique identifier |
| `X-Pulse-Execution-Time` | ISO 8601 timestamp of execution |
| `Content-Type` | `application/json` (for POST/PUT/PATCH) |

Your custom headers are merged with these defaults.

---

## Limits & Quotas

| Resource | Limit |
|----------|-------|
| Jobs per account | 1,000 |
| Minimum interval | 1 second |
| Maximum retries | 10 |
| Request body size | 64 KB |
| Custom headers size | 8 KB |
| Response body stored | 4 KB |
| Run history retention | 30 days |

---

## Next Steps

- [API Reference](./api.md) – Detailed endpoint documentation
- [x402 Integration](./x402-integration.md) – Wallet-based payments for agents
- [Examples](../examples/) – Code samples in various languages
