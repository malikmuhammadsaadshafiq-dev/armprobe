import { NextRequest, NextResponse } from 'next/server';
import { CiCdWebhookInputSchema } from '@/lib/types';
import { ciCdIntegration } from '@/lib/services/ci-cd-integration';
import { createErrorResponse, addRateLimitHeaders, generateRequestId } from '@/lib/utils';

export async function POST(request: NextRequest) {
  const startTime = Date.now();
  const requestId = generateRequestId();
  
  try {
    const body = await request.json();
    
    // Validate input
    const validationResult = CiCdWebhookInputSchema.safeParse(body);
    
    if (!validationResult.success) {
      return createErrorResponse(
        'Invalid input: ' + validationResult.error.errors.map(e => `${e.path.join('.')}: ${e.message}`).join(', '),
        'VALIDATION_ERROR',
        400,
        validationResult.error.errors
      );
    }
    
    const validatedInput = validationResult.data;
    
    // Process webhook
    const result = await ciCdIntegration.handleWebhook(validatedInput);
    
    const response = NextResponse.json({
      result: {
        jobId: result.jobId,
        status: result.status,
        message: result.message,
        webhookProcessed: true,
        provider: validatedInput.options?.provider || 'generic'
      },
      metadata: {
        timestamp: new Date().toISOString(),
        duration: Date.now() - startTime,
        requestId
      }
    }, { status: 202 }); // 202 Accepted for async processing
    
    return addRateLimitHeaders(response);
    
  } catch (error) {
    console.error('CI/CD Integration error:', error);
    
    if (error instanceof Error) {
      if (error.message.includes('signature') || error.message.includes('Invalid webhook')) {
        return createErrorResponse(
          'Invalid webhook signature. Check your webhook secret configuration.',
          'AUTHENTICATION_ERROR',
          401
        );
      }
      if (error.message.includes('payload')) {
        return createErrorResponse(
          'Invalid webhook payload format',
          'INVALID_PAYLOAD',
          400
        );
      }
      if (error.message.includes('queue') || error.message.includes('database')) {
        return createErrorResponse(
          'Failed to queue test job. Database may be unavailable.',
          'QUEUE_ERROR',
          503
        );
      }
      
      return createErrorResponse(
        error.message,
        'WEBHOOK_PROCESSING_ERROR',
        500
      );
    }
    
    return createErrorResponse(
      'An unexpected error occurred processing webhook',
      'INTERNAL_ERROR',
      500
    );
  }
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const jobId = searchParams.get('jobId');
  
  if (!jobId) {
    return createErrorResponse(
      'Missing jobId parameter',
      'MISSING_PARAMETER',
      400
    );
  }
  
  try {
    const results = await ciCdIntegration.getJobStatus(jobId);
    
    if (!results) {
      return createErrorResponse(
        'Job not found',
        'NOT_FOUND',
        404
      );
    }
    
    const response = NextResponse.json({
      result: {
        jobId,
        status: results.length > 0 ? results[results.length - 1].status : 'pending',
        tests: results,
        summary: {
          total: results.length,
          passed: results.filter(r => r.status === 'passed').length,
          failed: results.filter(r => r.status === 'failed').length,
          errors: results.filter(r => r.status === 'error').length
        }
      },
      metadata: {
        timestamp: new Date().toISOString(),
        requestId: generateRequestId()
      }
    });
    
    return addRateLimitHeaders(response);
  } catch (error) {
    return createErrorResponse(
      'Failed to retrieve job status',
      'STATUS_ERROR',
      500
    );
  }
}

export async function DELETE(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const jobId = body.jobId;
  
  if (!jobId) {
    return createErrorResponse(
      'Missing jobId in request body',
      'MISSING_PARAMETER',
      400
    );
  }
  
  try {
    const cancelled = await ciCdIntegration.cancelJob(jobId);
    
    if (!cancelled) {
      return createErrorResponse(
        'Job not found or already completed',
        'CANCEL_FAILED',
        400
      );
    }
    
    const response = NextResponse.json({
      result: {
        jobId,
        status: 'cancelled',
        message: 'Test job cancelled successfully'
      },
      metadata: {
        timestamp: new Date().toISOString(),
        requestId: generateRequestId()
      }
    });
    
    return addRateLimitHeaders(response);
  } catch (error) {
    return createErrorResponse(
      'Failed to cancel job',
      'CANCEL_ERROR',
      500
    );
  }
}
