# NexFlow Pulse Examples

This directory contains example code for integrating with the NexFlow Pulse API.

## Files

| File | Description |
|------|-------------|
| `node-create-job.ts` | TypeScript example showing full API integration |
| `http-examples.http` | Raw HTTP requests for VS Code REST Client or similar |

## Running the TypeScript Example

### Prerequisites

- Node.js 18 or higher
- An API key from [nexflowapp.app](https://nexflowapp.app)

### Setup

```bash
cd examples
npm install
```

### Run

```bash
# Set your API key and run
PULSE_API_KEY=your_api_key npm run create-job
```

Or compile and run directly:

```bash
npm run build
PULSE_API_KEY=your_api_key node dist/node-create-job.js
```

## Using the HTTP Examples

### VS Code REST Client

1. Install the [REST Client extension](https://marketplace.visualstudio.com/items?itemName=humao.rest-client)
2. Open `http-examples.http`
3. Replace `YOUR_API_KEY` with your actual key
4. Click "Send Request" above any request

### cURL

Each request in `http-examples.http` includes a commented cURL equivalent. For example:

```bash
# Create a job
curl -X POST https://api.nexflowapp.app/v1/pulse/jobs \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -d '{
    "name": "My Job",
    "targetUrl": "https://httpbin.org/post",
    "method": "POST",
    "scheduleType": "interval",
    "intervalSeconds": 60
  }'
```

### HTTPie

```bash
# Create a job
http POST https://api.nexflowapp.app/v1/pulse/jobs \
  Authorization:"Bearer YOUR_API_KEY" \
  name="My Job" \
  targetUrl="https://httpbin.org/post" \
  method="POST" \
  scheduleType="interval" \
  intervalSeconds:=60
```

## Quick Reference

### Create a Job

```typescript
const response = await fetch('https://api.nexflowapp.app/v1/pulse/jobs', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${API_KEY}`,
  },
  body: JSON.stringify({
    targetUrl: 'https://your-endpoint.com/webhook',
    method: 'POST',
    scheduleType: 'interval',
    intervalSeconds: 60,
  }),
});

const job = await response.json();
console.log('Created job:', job.id);
```

### List Jobs

```typescript
const response = await fetch('https://api.nexflowapp.app/v1/pulse/jobs', {
  headers: {
    'Authorization': `Bearer ${API_KEY}`,
  },
});

const { data: jobs } = await response.json();
```

### Check Job Runs

```typescript
const response = await fetch(`https://api.nexflowapp.app/v1/pulse/jobs/${jobId}/runs`, {
  headers: {
    'Authorization': `Bearer ${API_KEY}`,
  },
});

const { data: runs } = await response.json();
```
