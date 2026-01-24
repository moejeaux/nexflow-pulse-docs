/**
 * NexFlow Pulse - Node.js/TypeScript Example
 *
 * This example demonstrates how to:
 * 1. Create a scheduled job
 * 2. Check job status
 * 3. List recent executions
 *
 * Prerequisites:
 * - Node.js 18+
 * - An API key from https://nexflowapp.app
 *
 * Usage:
 *   PULSE_API_KEY=your_api_key npx ts-node node-create-job.ts
 *
 * Or compile and run:
 *   tsc node-create-job.ts
 *   PULSE_API_KEY=your_api_key node node-create-job.js
 */

// ============================================================================
// Configuration
// ============================================================================

const PULSE_API_KEY = process.env.PULSE_API_KEY;
const PULSE_BASE_URL = 'https://api.nexflowapp.app/v1/pulse';

if (!PULSE_API_KEY) {
  console.error('Error: PULSE_API_KEY environment variable is required');
  console.error('Usage: PULSE_API_KEY=your_api_key npx ts-node node-create-job.ts');
  process.exit(1);
}

// ============================================================================
// Types
// ============================================================================

interface PulseJob {
  id: string;
  ownerId: string;
  name: string | null;
  targetUrl: string;
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  headers: Record<string, string> | null;
  body: unknown;
  scheduleType: 'interval' | 'cron';
  intervalSeconds: number | null;
  cronExpression: string | null;
  nextRunAt: string;
  status: 'active' | 'paused' | 'error';
  maxRetries: number;
  retryBackoffSeconds: number;
  timeoutMs: number;
  currentRetryCount: number;
  lastError: string | null;
  lastRunAt: string | null;
  billableExecutions: number;
  estimatedCostUsdc: number;
  createdAt: string;
  updatedAt: string;
}

interface PulseJobRun {
  id: string;
  jobId: string;
  startedAt: string;
  finishedAt: string | null;
  status: 'success' | 'failed' | 'timeout';
  httpStatus: number | null;
  errorMessage: string | null;
  latencyMs: number | null;
  responseBody: string | null;
  retryAttempt: number;
  createdAt: string;
}

interface CreateJobRequest {
  name?: string;
  targetUrl: string;
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  headers?: Record<string, string>;
  body?: unknown;
  scheduleType: 'interval' | 'cron';
  intervalSeconds?: number;
  cronExpression?: string;
  maxRetries?: number;
  retryBackoffSeconds?: number;
  timeoutMs?: number;
}

interface ListResponse<T> {
  data: T[];
  pagination: {
    total: number;
    limit: number;
    offset: number;
    hasMore: boolean;
  };
}

// ============================================================================
// API Client
// ============================================================================

class PulseClient {
  private baseUrl: string;
  private apiKey: string;

  constructor(apiKey: string, baseUrl: string = PULSE_BASE_URL) {
    this.apiKey = apiKey;
    this.baseUrl = baseUrl;
  }

  private async request<T>(
    method: string,
    path: string,
    body?: unknown
  ): Promise<T> {
    const url = `${this.baseUrl}${path}`;

    const response = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      const error = (await response.json().catch(() => ({}))) as any;
      throw new Error(
        `API Error ${response.status}: ${error.error?.message || response.statusText}`
      );
    }

    return (await response.json()) as T;
  }

  /**
   * Create a new scheduled job
   */
  async createJob(job: CreateJobRequest): Promise<PulseJob> {
    return this.request<PulseJob>('POST', '/jobs', job);
  }

  /**
   * Get a job by ID
   */
  async getJob(jobId: string): Promise<PulseJob> {
    return this.request<PulseJob>('GET', `/jobs/${jobId}`);
  }

  /**
   * List all jobs
   */
  async listJobs(params?: {
    status?: 'active' | 'paused' | 'error';
    limit?: number;
    offset?: number;
  }): Promise<ListResponse<PulseJob>> {
    const searchParams = new URLSearchParams();
    if (params?.status) searchParams.set('status', params.status);
    if (params?.limit) searchParams.set('limit', String(params.limit));
    if (params?.offset) searchParams.set('offset', String(params.offset));

    const query = searchParams.toString();
    return this.request<ListResponse<PulseJob>>(
      'GET',
      `/jobs${query ? `?${query}` : ''}`
    );
  }

  /**
   * Update a job
   */
  async updateJob(
    jobId: string,
    updates: Partial<CreateJobRequest> & { status?: 'active' | 'paused' }
  ): Promise<PulseJob> {
    return this.request<PulseJob>('PATCH', `/jobs/${jobId}`, updates);
  }

  /**
   * Delete a job
   */
  async deleteJob(jobId: string): Promise<void> {
    await this.request<{ message: string }>('DELETE', `/jobs/${jobId}`);
  }

  /**
   * List job executions
   */
  async listJobRuns(
    jobId: string,
    params?: { limit?: number; offset?: number }
  ): Promise<ListResponse<PulseJobRun>> {
    const searchParams = new URLSearchParams();
    if (params?.limit) searchParams.set('limit', String(params.limit));
    if (params?.offset) searchParams.set('offset', String(params.offset));

    const query = searchParams.toString();
    return this.request<ListResponse<PulseJobRun>>(
      'GET',
      `/jobs/${jobId}/runs${query ? `?${query}` : ''}`
    );
  }

  /**
   * Trigger immediate test execution
   */
  async testRun(jobId: string): Promise<{
    testRun: boolean;
    jobId: string;
    result: {
      status: 'success' | 'failed' | 'timeout';
      httpStatus: number | null;
      latencyMs: number;
      responseBody: string | null;
      errorMessage: string | null;
    };
    executedAt: string;
  }> {
    return this.request('POST', `/jobs/${jobId}/test-run`);
  }
}

// ============================================================================
// Demo Functions
// ============================================================================

async function createDemoJob(client: PulseClient): Promise<PulseJob> {
  console.log('\n📝 Creating a new scheduled job...\n');

  const job = await client.createJob({
    name: 'Demo Webhook - Every 10 seconds',
    targetUrl: 'https://httpbin.org/post',
    method: 'POST',
    scheduleType: 'interval',
    intervalSeconds: 10, // Run every 10 seconds
    headers: {
      'X-Custom-Header': 'NexFlow-Demo',
    },
    body: {
      message: 'Hello from NexFlow Pulse!',
      timestamp: new Date().toISOString(),
    },
    maxRetries: 3,
    timeoutMs: 10000,
  });

  console.log('✅ Job created successfully!');
  console.log(`   ID: ${job.id}`);
  console.log(`   Name: ${job.name}`);
  console.log(`   Target: ${job.targetUrl}`);
  console.log(`   Schedule: Every ${job.intervalSeconds} seconds`);
  console.log(`   Next run: ${job.nextRunAt}`);
  console.log(`   Status: ${job.status}`);

  return job;
}

async function checkJobStatus(
  client: PulseClient,
  jobId: string
): Promise<void> {
  console.log('\n🔍 Checking job status...\n');

  const job = await client.getJob(jobId);

  console.log(`   Status: ${job.status}`);
  console.log(`   Next run: ${job.nextRunAt}`);
  console.log(`   Last run: ${job.lastRunAt || 'Never'}`);
  console.log(`   Executions: ${job.billableExecutions}`);
  console.log(`   Total cost: $${job.estimatedCostUsdc.toFixed(4)} USDC`);

  if (job.lastError) {
    console.log(`   ⚠️ Last error: ${job.lastError}`);
  }
}

async function listRecentRuns(
  client: PulseClient,
  jobId: string
): Promise<void> {
  console.log('\n📊 Recent executions...\n');

  const { data: runs, pagination } = await client.listJobRuns(jobId, {
    limit: 5,
  });

  if (runs.length === 0) {
    console.log('   No executions yet. Wait for the job to run!');
    return;
  }

  runs.forEach((run, index) => {
    const statusIcon =
      run.status === 'success' ? '✅' : run.status === 'failed' ? '❌' : '⏱️';
    console.log(`   ${index + 1}. ${statusIcon} ${run.status.toUpperCase()}`);
    console.log(`      Started: ${run.startedAt}`);
    console.log(`      HTTP Status: ${run.httpStatus || 'N/A'}`);
    console.log(`      Latency: ${run.latencyMs}ms`);
    if (run.errorMessage) {
      console.log(`      Error: ${run.errorMessage}`);
    }
    console.log('');
  });

  console.log(`   Total runs: ${pagination.total}`);
}

async function pauseAndResumeDemo(
  client: PulseClient,
  jobId: string
): Promise<void> {
  console.log('\n⏸️ Pausing job...\n');

  let job = await client.updateJob(jobId, { status: 'paused' });
  console.log(`   Status: ${job.status}`);

  console.log('\n▶️ Resuming job...\n');

  job = await client.updateJob(jobId, { status: 'active' });
  console.log(`   Status: ${job.status}`);
  console.log(`   Next run: ${job.nextRunAt}`);
}

async function cleanup(client: PulseClient, jobId: string): Promise<void> {
  console.log('\n🗑️ Cleaning up (deleting demo job)...\n');

  await client.deleteJob(jobId);
  console.log('   Job deleted successfully.');
}

// ============================================================================
// Main
// ============================================================================

async function main() {
  console.log('═══════════════════════════════════════════════════════════════');
  console.log('                   NexFlow Pulse Demo');
  console.log('═══════════════════════════════════════════════════════════════');

  const client = new PulseClient(PULSE_API_KEY!);

  try {
    // 1. Create a demo job
    const job = await createDemoJob(client);

    // 2. Check job status
    await checkJobStatus(client, job.id);

    // 3. Wait a bit for some executions
    console.log('\n⏳ Waiting 15 seconds for job executions...');
    await new Promise((resolve) => setTimeout(resolve, 15000));

    // 4. Check status again
    await checkJobStatus(client, job.id);

    // 5. List recent runs
    await listRecentRuns(client, job.id);

    // 6. Demo pause/resume
    await pauseAndResumeDemo(client, job.id);

    // 7. Cleanup
    await cleanup(client, job.id);

    console.log('\n═══════════════════════════════════════════════════════════════');
    console.log('                   Demo Complete! 🎉');
    console.log('═══════════════════════════════════════════════════════════════\n');
  } catch (error) {
    console.error('\n❌ Error:', error);
    process.exit(1);
  }
}

main();
