import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { ArmOrchestrationInputSchema } from '@/lib/types';
import { armOrchestrator } from '@/lib/services/arm-orchestrator';
import { createErrorResponse, addRateLimitHeaders, generateRequestId } from '@/lib/utils';

export async function POST(request: NextRequest) {
  const startTime = Date.now();
  const requestId = generateRequestId();
  
  try {
    // Parse request body
    const body = await request.json();
    
    // Validate input with Zod
    const validationResult = ArmOrchestrationInputSchema.safeParse(body);
    
    if (!validationResult.success) {
      return createErrorResponse(
        'Invalid input: ' + validationResult.error.errors.map(e => `${e.path.join('.')}: ${e.message}`).join(', '),
        'VALIDATION_ERROR',
        400,
        validationResult.error.errors
      );
    }
    
    const validatedInput = validationResult.data;
    
    // Execute orchestration
    const result = await armOrchestrator.orchestrate(validatedInput);
    
    // Build success response
    const response = NextResponse.json({
      result: {
        instanceId: result.instanceId,
        publicIp: result.publicIp,
        privateIp: result.privateIp,
        logs: result.logs,
        exitCode: result.exitCode,
        duration: result.duration,
        architecture: result.architecture,
        provider: result.provider,
        status: result.exitCode === 0 ? 'success' : 'execution_failed'
      },
      metadata: {
        timestamp: new Date().toISOString(),
        duration: Date.now() - startTime,
        requestId
      }
    }, { status: 200 });
    
    return addRateLimitHeaders(response);
    
  } catch (error) {
    console.error('ARM Orchestration error:', error);
    
    if (error instanceof Error) {
      if (error.message.includes('credentials')) {
        return createErrorResponse(
          'AWS credentials not configured or invalid',
          'AUTHENTICATION_ERROR',
          500
        );
      }
      if (error.message.includes('timeout')) {
        return createErrorResponse(
          'Instance provisioning or execution timed out',
          'TIMEOUT_ERROR',
          504
        );
      }
      if (error.message.includes('insufficient')) {
        return createErrorResponse(
          'Insufficient instance capacity or quota exceeded',
          'CAPACITY_ERROR',
          503
        );
      }
      
      return createErrorResponse(
        error.message,
        'ORCHESTRATION_ERROR',
        500
      );
    }
    
    return createErrorResponse(
      'An unexpected error occurred',
      'INTERNAL_ERROR',
      500
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const body = await request.json();
    const schema = z.object({
      instanceId: z.string(),
      provider: z.enum(['aws', 'oracle', 'azure']).default('aws')
    });
    
    const validation = schema.safeParse(body);
    if (!validation.success) {
      return createErrorResponse('Invalid input', 'VALIDATION_ERROR', 400);
    }
    
    await armOrchestrator.teardownInstance(validation.data.instanceId, validation.data.provider);
    
    const response = NextResponse.json({
      result: { message: 'Instance terminated successfully' },
      metadata: { timestamp: new Date().toISOString() }
    });
    
    return addRateLimitHeaders(response);
  } catch (error) {
    return createErrorResponse(
      error instanceof Error ? error.message : 'Teardown failed',
      'TEARDOWN_ERROR',
      500
    );
  }
}
