import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { ApiError } from './types';

export function generateRequestId(): string {
  return `${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
}

export function createErrorResponse(error: string, code: string, status: number = 400, details?: any): NextResponse {
  const body: ApiError = { error, code, details };
  return NextResponse.json(body, { 
    status,
    headers: {
      'Content-Type': 'application/json',
      'X-Request-Id': generateRequestId(),
      'X-RateLimit-Limit': '100',
      'X-RateLimit-Remaining': '99',
      'X-RateLimit-Reset': String(Math.ceil(Date.now() / 1000) + 3600)
    }
  });
}

export function addRateLimitHeaders(response: NextResponse, remaining: number = 99): NextResponse {
  response.headers.set('X-RateLimit-Limit', '100');
  response.headers.set('X-RateLimit-Remaining', String(remaining));
  response.headers.set('X-RateLimit-Reset', String(Math.ceil(Date.now() / 1000) + 3600));
  response.headers.set('X-Request-Id', generateRequestId());
  return response;
}

export function verifyWebhookSignature(payload: string, signature: string, secret: string, provider: 'github' | 'gitlab'): boolean {
  try {
    if (provider === 'github') {
      const hmac = crypto.createHmac('sha256', secret);
      const digest = 'sha256=' + hmac.update(payload).digest('hex');
      return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(digest));
    } else if (provider === 'gitlab') {
      const hmac = crypto.createHmac('sha256', secret);
      const digest = hmac.update(payload).digest('hex');
      return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(digest));
    }
    return false;
  } catch (error) {
    return false;
  }
}

export function parseDockerImage(imageRef: string): { registry?: string; repository: string; tag: string; digest?: string } {
  const parts = imageRef.split('/');
  let registry: string | undefined;
  let repository: string;
  let tag = 'latest';
  let digest: string | undefined;

  if (parts.length > 2 && (parts[0].includes('.') || parts[0].includes(':'))) {
    registry = parts[0];
    repository = parts.slice(1).join('/');
  } else if (parts.length === 1) {
    repository = `library/${parts[0]}`;
  } else {
    repository = imageRef;
  }

  const tagSplit = repository.split('@');
  if (tagSplit.length === 2) {
    repository = tagSplit[0];
    digest = tagSplit[1];
  } else {
    const colonSplit = repository.split(':');
    if (colonSplit.length === 2) {
      repository = colonSplit[0];
      tag = colonSplit[1];
    }
  }

  return { registry, repository, tag, digest };
}

export function classifyError(errorMessage: string): { classification: 'emulation_possible' | 'requires_rebuild' | 'architecturally_incompatible' | 'infrastructure'; remediation: string } {
  const msg = errorMessage.toLowerCase();
  
  if (msg.includes('illegal instruction') || msg.includes('sigill') || msg.includes('avx') || msg.includes('sse')) {
    return {
      classification: 'emulation_possible',
      remediation: 'Run with QEMU user-mode emulation or rebuild with ARM-compatible compiler flags (-march=armv8-a)'
    };
  }
  
  if (msg.includes('cannot execute binary') || msg.includes('exec format error')) {
    return {
      classification: 'requires_rebuild',
      remediation: 'Rebuild container image for ARM64 architecture using docker buildx with --platform linux/arm64'
    };
  }
  
  if (msg.includes('no such file') && msg.includes('ld-linux')) {
    return {
      classification: 'architecturally_incompatible',
      remediation: 'Application has hardcoded x86 library paths. Update Dockerfile to use ARM64 base images and install ARM64 dependencies.'
    };
  }
  
  if (msg.includes('connection refused') || msg.includes('timeout') || msg.includes('econnrefused')) {
    return {
      classification: 'infrastructure',
      remediation: 'Check network connectivity and instance health. Retry with increased timeout or different availability zone.'
    };
  }
  
  return {
    classification: 'requires_rebuild',
    remediation: 'Review application dependencies for platform-specific code. Consider using multi-arch builds.'
  };
}

export function mapX86ToArm(instanceType: string): string {
  const mapping: Record<string, string> = {
    't2.micro': 't4g.micro',
    't2.small': 't4g.small',
    't2.medium': 't4g.medium',
    't2.large': 't4g.large',
    't3.micro': 't4g.micro',
    't3.small': 't4g.small',
    't3.medium': 't4g.medium',
    't3.large': 't4g.large',
    't3.xlarge': 't4g.xlarge',
    't3.2xlarge': 't4g.2xlarge',
    'm5.large': 'm6g.large',
    'm5.xlarge': 'm6g.xlarge',
    'm5.2xlarge': 'm6g.2xlarge',
    'm5.4xlarge': 'm6g.4xlarge',
    'c5.large': 'c6g.large',
    'c5.xlarge': 'c6g.xlarge',
    'c5.2xlarge': 'c6g.2xlarge',
    'r5.large': 'r6g.large',
    'r5.xlarge': 'r6g.xlarge'
  };
  
  return mapping[instanceType] || 't4g.medium';
}

export async function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export function sanitizeShellCommand(cmd: string[]): string[] {
  return cmd.map(arg => arg.replace(/[;&|`$]/g, ''));
}
