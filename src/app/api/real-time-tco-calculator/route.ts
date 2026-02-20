import { NextRequest, NextResponse } from 'next/server';
import { TcoCalculatorInputSchema } from '@/lib/types';
import { tcoCalculator } from '@/lib/services/tco-calculator';
import { createErrorResponse, addRateLimitHeaders, generateRequestId } from '@/lib/utils';

export async function POST(request: NextRequest) {
  const startTime = Date.now();
  const requestId = generateRequestId();
  
  try {
    const body = await request.json();
    
    // Validate input
    const validationResult = TcoCalculatorInputSchema.safeParse(body);
    
    if (!validationResult.success) {
      return createErrorResponse(
        'Invalid input: ' + validationResult.error.errors.map(e => `${e.path.join('.')}: ${e.message}`).join(', '),
        'VALIDATION_ERROR',
        400,
        validationResult.error.errors
      );
    }
    
    const validatedInput = validationResult.data;
    
    // Calculate TCO
    const comparison = await tcoCalculator.calculate(validatedInput);
    
    const response = NextResponse.json({
      result: {
        current: comparison.current,
        armAlternative: comparison.armAlternative,
        projections: comparison.projections,
        recommendation: {
          shouldMigrate: comparison.armAlternative.savingsPercent > 20,
          confidence: comparison.current.instanceType.startsWith('t3') || comparison.current.instanceType.startsWith('m5') ? 'high' : 'medium',
          reason: comparison.armAlternative.savingsPercent > 20 
            ? `Potential ${comparison.armAlternative.savingsPercent}% cost savings detected`
            : 'Savings potential does not justify migration effort'
        }
      },
      metadata: {
        timestamp: new Date().toISOString(),
        duration: Date.now() - startTime,
        requestId
      }
    }, { status: 200 });
    
    return addRateLimitHeaders(response);
    
  } catch (error) {
    console.error('TCO Calculator error:', error);
    
    if (error instanceof Error) {
      if (error.message.includes('pricing') || error.message.includes('rate limit')) {
        return createErrorResponse(
          'AWS Pricing API temporarily unavailable. Using cached pricing data.',
          'PRICING_API_ERROR',
          503
        );
      }
      if (error.message.includes('region')) {
        return createErrorResponse(
          'Invalid AWS region specified',
          'INVALID_REGION',
          400
        );
      }
      
      return createErrorResponse(
        error.message,
        'CALCULATION_ERROR',
        500
      );
    }
    
    return createErrorResponse(
      'An unexpected error occurred during TCO calculation',
      'INTERNAL_ERROR',
      500
    );
  }
}

export async function GET(request: NextRequest) {
  // Support for batch comparison via query params
  const searchParams = request.nextUrl.searchParams;
  const instances = searchParams.get('instances')?.split(',') || [];
  const region = searchParams.get('region') || 'us-east-1';
  
  if (instances.length === 0) {
    return createErrorResponse(
      'No instances specified. Use ?instances=t3.medium,t3.large&region=us-east-1',
      'MISSING_PARAMETERS',
      400
    );
  }
  
  try {
    const comparisons = await tcoCalculator.generateComparisonReport(instances, region);
    
    const response = NextResponse.json({
      result: {
        comparisons,
        summary: {
          totalInstances: comparisons.length,
          totalPotentialSavings: comparisons.reduce((sum, c) => sum + c.armAlternative.savingsAmount, 0),
          averageSavingsPercent: comparisons.reduce((sum, c) => sum + c.armAlternative.savingsPercent, 0) / comparisons.length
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
      'Failed to generate comparison report',
      'REPORT_ERROR',
      500
    );
  }
}
