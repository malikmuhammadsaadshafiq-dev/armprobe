import { z } from 'zod';

// Base schemas
export const BaseInputSchema = z.object({
  input: z.string().min(1, 'Input is required'),
  options: z.record(z.any()).optional()
});

export const BaseResponseSchema = z.object({
  result: z.any(),
  metadata: z.object({
    timestamp: z.string(),
    duration: z.number(),
    requestId: z.string()
  })
});

// ARM Orchestration Types
export const CloudProviderSchema = z.enum(['aws', 'oracle', 'azure']);
export const InstanceSizeSchema = z.enum(['small', 'medium', 'large', 'xlarge']);

export const ArmOrchestrationInputSchema = z.object({
  input: z.string().min(1),
  options: z.object({
    provider: CloudProviderSchema.default('aws'),
    instanceType: z.string().optional(),
    image: z.string().min(1),
    command: z.array(z.string()).optional(),
    environment: z.record(z.string()).optional(),
    timeout: z.number().min(1000).max(3600000).default(300000),
    autoTeardown: z.boolean().default(true),
    vpcId: z.string().optional(),
    subnetId: z.string().optional()
  }).optional()
});

export type CloudProvider = z.infer<typeof CloudProviderSchema>;
export type ArmOrchestrationInput = z.infer<typeof ArmOrchestrationInputSchema>;

export interface InstanceConfig {
  provider: CloudProvider;
  instanceType: string;
  imageId: string;
  userData?: string;
  keyName?: string;
  securityGroupIds?: string[];
  subnetId?: string;
}

export interface ExecutionResult {
  instanceId: string;
  publicIp?: string;
  privateIp?: string;
  logs: string;
  exitCode: number;
  duration: number;
  architecture: string;
  provider: CloudProvider;
}

// Binary Scanner Types
export const BinaryScannerInputSchema = z.object({
  input: z.string().min(1, 'Container image reference required'),
  options: z.object({
    registryUrl: z.string().url().optional(),
    auth: z.object({
      username: z.string(),
      password: z.string()
    }).optional(),
    deepAnalysis: z.boolean().default(false),
    checkInstructionSets: z.boolean().default(true)
  }).optional()
});

export type BinaryScannerInput = z.infer<typeof BinaryScannerInputSchema>;

export interface CompatibilityIssue {
  severity: 'emulation_possible' | 'requires_rebuild' | 'architecturally_incompatible';
  file: string;
  issue: string;
  details: string;
  remediation: string;
}

export interface BinaryAnalysisResult {
  image: string;
  architecture: string;
  isMultiArch: boolean;
  x86Dependencies: string[];
  issues: CompatibilityIssue[];
  instructionSetViolations: string[];
  layerCount: number;
  totalSize: number;
  scanDuration: number;
}

// TCO Calculator Types
export const TcoCalculatorInputSchema = z.object({
  input: z.string().min(1),
  options: z.object({
    currentInstanceType: z.string(),
    region: z.string().default('us-east-1'),
    hoursPerMonth: z.number().min(1).max(744).default(730),
    utilization: z.number().min(0).max(100).default(100),
    storageGB: z.number().default(100),
    dataTransferGB: z.number().default(1000)
  }).optional()
});

export type TcoCalculatorInput = z.infer<typeof TcoCalculatorInputSchema>;

export interface CostComparison {
  current: {
    instanceType: string;
    hourlyRate: number;
    monthlyCost: number;
    storageCost: number;
    dataTransferCost: number;
    totalMonthly: number;
  };
  armAlternative: {
    instanceType: string;
    hourlyRate: number;
    monthlyCost: number;
    storageCost: number;
    dataTransferCost: number;
    totalMonthly: number;
    savingsPercent: number;
    savingsAmount: number;
  };
  projections: {
    annualSavings: number;
    threeYearSavings: number;
    breakEvenMonths: number;
  };
}

// CI/CD Integration Types
export const CiCdWebhookInputSchema = z.object({
  input: z.string(),
  options: z.object({
    provider: z.enum(['github', 'gitlab', 'generic']),
    event: z.string(),
    signature: z.string().optional(),
    payload: z.record(z.any()),
    testConfig: z.object({
      image: z.string(),
      command: z.array(z.string()).optional(),
      timeout: z.number().default(600000)
    })
  }).optional()
});

export type CiCdWebhookInput = z.infer<typeof CiCdWebhookInputSchema>;

export interface TestResult {
  jobId: string;
  status: 'pending' | 'running' | 'passed' | 'failed' | 'error';
  provider: CloudProvider;
  instanceId: string;
  startTime: Date;
  endTime?: Date;
  duration?: number;
  logs?: string;
  error?: {
    type: string;
    message: string;
    classification: 'emulation_possible' | 'requires_rebuild' | 'architecturally_incompatible' | 'infrastructure';
    remediation?: string;
  };
  artifacts?: string[];
}

// Database Types
export interface MigrationMetrics {
  teamId: string;
  serviceName: string;
  compatibilityScore: number;
  blockingIssues: number;
  estimatedSavings: number;
  lastUpdated: Date;
}

export interface TestGridJob {
  id: string;
  commitSha: string;
  repository: string;
  branch: string;
  providers: CloudProvider[];
  status: 'queued' | 'running' | 'completed' | 'failed';
  results: TestResult[];
  createdAt: Date;
}

// API Response Types
export interface ApiError {
  error: string;
  code: string;
  details?: any;
}

export interface ApiSuccess<T> {
  result: T;
  metadata: {
    timestamp: string;
    duration: number;
    requestId: string;
    rateLimit: {
      limit: number;
      remaining: number;
      reset: number;
    };
  };
}
