import crypto from 'crypto';
import { CiCdWebhookInput, TestResult, CloudProvider } from '../types';
import { armOrchestrator } from './arm-orchestrator';
import { binaryScanner } from './binary-scanner';
import { classifyError, verifyWebhookSignature } from '../utils';
import { createTestGridJob, updateTestGridJob, saveTestResult, getTestGridJob } from './db';

export class CiCdIntegration {
  private supportedProviders = ['github', 'gitlab', 'generic'];
  private activeJobs: Map<string, AbortController>;

  constructor() {
    this.activeJobs = new Map();
  }

  async handleWebhook(input: CiCdWebhookInput): Promise<{ jobId: string; status: string; message: string }> {
    const provider = input.options?.provider || 'generic';
    const payload = input.options?.payload;
    
    // Verify signature if provided
    if (input.options?.signature && process.env.WEBHOOK_SECRET) {
      const isValid = verifyWebhookSignature(
        JSON.stringify(payload),
        input.options.signature,
        process.env.WEBHOOK_SECRET,
        provider === 'github' ? 'github' : 'gitlab'
      );
      
      if (!isValid) {
        throw new Error('Invalid webhook signature');
      }
    }
    
    // Parse payload based on provider
    const { repository, commitSha, branch, cloneUrl } = this.parseWebhookPayload(provider, payload);
    
    // Create job entry
    const jobId = await createTestGridJob({
      commitSha,
      repository,
      branch,
      providers: ['aws', 'oracle'],
      status: 'queued',
      results: []
    });
    
    // Start async test execution
    this.executeTests(jobId, input).catch(error => {
      console.error(`Test execution failed for job ${jobId}:`, error);
      this.updateJobStatus(jobId, 'failed', error.message);
    });
    
    return {
      jobId,
      status: 'queued',
      message: `ARM compatibility tests queued for ${repository}@${commitSha}`
    };
  }

  private parseWebhookPayload(provider: string, payload: any): { repository: string; commitSha: string; branch: string; cloneUrl: string } {
    if (provider === 'github') {
      return {
        repository: payload.repository?.full_name || 'unknown',
        commitSha: payload.after || payload.head_commit?.id || 'unknown',
        branch: payload.ref?.replace('refs/heads/', '') || 'main',
        cloneUrl: payload.repository?.clone_url || ''
      };
    } else if (provider === 'gitlab') {
      return {
        repository: payload.project?.path_with_namespace || 'unknown',
        commitSha: payload.after || payload.object_attributes?.last_commit?.id || 'unknown',
        branch: payload.ref?.replace('refs/heads/', '') || 'main',
        cloneUrl: payload.project?.git_http_url || ''
      };
    }
    
    return {
      repository: payload.repository || 'unknown',
      commitSha: payload.commit || 'unknown',
      branch: payload.branch || 'main',
      cloneUrl: payload.cloneUrl || ''
    };
  }

  private async executeTests(jobId: string, input: CiCdWebhookInput): Promise<void> {
    const abortController = new AbortController();
    this.activeJobs.set(jobId, abortController);
    
    try {
      await updateTestGridJob(jobId, { status: 'running' });
      
      // Step 1: Binary compatibility scan
      if (input.options?.testConfig?.image) {
        const scanResult = await binaryScanner.analyze({
          input: input.options.testConfig.image,
          options: { deepAnalysis: true }
        });
        
        // If critical issues found, fail fast
        const criticalIssues = scanResult.issues.filter(i => 
          i.severity === 'architecturally_incompatible'
        );
        
        if (criticalIssues.length > 0) {
          const result: TestResult = {
            jobId,
            status: 'failed',
            provider: 'aws',
            instanceId: 'scanner',
            startTime: new Date(),
            endTime: new Date(),
            duration: 0,
            error: {
              type: 'CompatibilityCheckFailed',
              message: `Critical compatibility issues found: ${criticalIssues.map(i => i.issue).join(', ')}`,
              classification: 'architecturally_incompatible',
              remediation: criticalIssues[0].remediation
            }
          };
          
          await saveTestResult(jobId, result);
          await updateTestGridJob(jobId, { status: 'failed' });
          return;
        }
      }
      
      // Step 2: Multi-cloud test execution
      const providers: CloudProvider[] = ['aws', 'oracle'];
      const testPromises = providers.map(provider => 
        this.runTestOnProvider(jobId, provider, input, abortController.signal)
      );
      
      const results = await Promise.allSettled(testPromises);
      
      // Aggregate results
      const allPassed = results.every(r => r.status === 'fulfilled' && (r.value as TestResult).status === 'passed');
      
      await updateTestGridJob(jobId, { 
        status: allPassed ? 'completed' : 'failed'
      });
      
    } catch (error) {
      console.error(`Test execution error for job ${jobId}:`, error);
      await updateTestGridJob(jobId, { status: 'failed' });
      throw error;
    } finally {
      this.activeJobs.delete(jobId);
    }
  }

  private async runTestOnProvider(
    jobId: string, 
    provider: CloudProvider, 
    input: CiCdWebhookInput,
    signal: AbortSignal
  ): Promise<TestResult> {
    const startTime = new Date();
    let instanceId = '';
    
    try {
      // Provision ARM instance
      const orchestrationResult = await armOrchestrator.orchestrate({
        input: jobId,
        options: {
          provider,
          image: input.options?.testConfig?.image || 'alpine:latest',
          command: input.options?.testConfig?.command || ['echo', 'test'],
          timeout: input.options?.testConfig?.timeout || 600000,
          autoTeardown: true
        }
      });
      
      instanceId = orchestrationResult.instanceId;
      
      if (signal.aborted) {
        throw new Error('Test aborted');
      }
      
      const result: TestResult = {
        jobId,
        status: orchestrationResult.exitCode === 0 ? 'passed' : 'failed',
        provider,
        instanceId,
        startTime,
        endTime: new Date(),
        duration: orchestrationResult.duration,
        logs: orchestrationResult.logs
      };
      
      await saveTestResult(jobId, result);
      
      // Update severity matrix
      if (result.status === 'failed') {
        await this.updateSeverityMatrix(input.options?.payload?.repository || 'unknown', result);
      }
      
      return result;
      
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      const classification = classifyError(errorMessage);
      
      const result: TestResult = {
        jobId,
        status: 'error',
        provider,
        instanceId,
        startTime,
        endTime: new Date(),
        error: {
          type: error instanceof Error ? error.constructor.name : 'Error',
          message: errorMessage,
          classification: classification.classification,
          remediation: classification.remediation
        }
      };
      
      await saveTestResult(jobId, result);
      return result;
    }
  }

  private async updateSeverityMatrix(repository: string, result: TestResult): Promise<void> {
    if (!result.error) return;
    
    const { classification } = result.error;
    // This would update the database severity matrix
    // Implementation depends on the specific schema requirements
    console.log(`Updating severity matrix for ${repository}: ${classification}`);
  }

  private async updateJobStatus(jobId: string, status: string, errorMessage?: string): Promise<void> {
    await updateTestGridJob(jobId, { 
      status: status as any,
      results: errorMessage ? [{ error: errorMessage }] : undefined
    });
  }

  async getJobStatus(jobId: string): Promise<TestResult[] | null> {
    const job = await getTestGridJob(jobId);
    return job?.results || null;
  }

  async cancelJob(jobId: string): Promise<boolean> {
    const controller = this.activeJobs.get(jobId);
    if (controller) {
      controller.abort();
      await updateTestGridJob(jobId, { status: 'failed' });
      return true;
    }
    return false;
  }

  async generateReport(jobId: string): Promise<{
    summary: { total: number; passed: number; failed: number; errors: number };
    details: TestResult[];
    recommendations: string[];
  }> {
    const results = await this.getJobStatus(jobId);
    if (!results) {
      throw new Error('Job not found');
    }
    
    const summary = {
      total: results.length,
      passed: results.filter(r => r.status === 'passed').length,
      failed: results.filter(r => r.status === 'failed').length,
      errors: results.filter(r => r.status === 'error').length
    };
    
    const recommendations: string[] = [];
    
    results.forEach(result => {
      if (result.error?.remediation) {
        recommendations.push(result.error.remediation);
      }
    });
    
    return {
      summary,
      details: results,
      recommendations: [...new Set(recommendations)] // deduplicate
    };
  }
}

export const ciCdIntegration = new CiCdIntegration();
