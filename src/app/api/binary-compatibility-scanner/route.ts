import { NextRequest, NextResponse } from 'next/server';
import { BinaryScannerInputSchema } from '@/lib/types';
import { binaryScanner } from '@/lib/services/binary-scanner';
import { createErrorResponse, addRateLimitHeaders, generateRequestId } from '@/lib/utils';

export async function POST(request: NextRequest) {
  const startTime = Date.now();
  const requestId = generateRequestId();
  
  try {
    const body = await request.json();
    
    // Validate input
    const validationResult = BinaryScannerInputSchema.safeParse(body);
    
    if (!validationResult.success) {
      return createErrorResponse(
        'Invalid input: ' + validationResult.error.errors.map(e => `${e.path.join('.')}: ${e.message}`).join(', '),
        'VALIDATION_ERROR',
        400,
        validationResult.error.errors
      );
    }
    
    const validatedInput = validationResult.data;
    
    // Execute scan
    const scanResult = await binaryScanner.analyze(validatedInput);
    
    // Determine overall status
    const hasCriticalIssues = scanResult.issues.some(i => 
      i.severity === 'architecturally_incompatible'
    );
    const hasRebuildIssues = scanResult.issues.some(i => 
      i.severity === 'requires_rebuild'
    );
    
    let status = 'compatible';
    if (hasCriticalIssues) status = 'incompatible';
    else if (hasRebuildIssues) status = 'requires_modification';
    else if (scanResult.issues.length > 0) status = 'emulation_possible';
    
    const response = NextResponse.json({
      result: {
        image: scanResult.image,
        status,
        architecture: scanResult.architecture,
        isMultiArch: scanResult.isMultiArch,
        compatibility: {
          score: Math.max(0, 100 - (scanResult.issues.length * 20)),
          issues: scanResult.issues,
          x86Dependencies: scanResult.x86Dependencies,
          instructionSetViolations: scanResult.instructionSetViolations
        },
        metadata: {
          layerCount: scanResult.layerCount,
          totalSize: scanResult.totalSize,
          scanDuration: scanResult.scanDuration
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
    console.error('Binary scanner error:', error);
    
    if (error instanceof Error) {
      if (error.message.includes('manifest') || error.message.includes('registry')) {
        return createErrorResponse(
          'Failed to fetch container manifest. Ensure the image exists and registry credentials are valid.',
          'REGISTRY_ERROR',
          400
        );
      }
      if (error.message.includes('permission') || error.message.includes('access')) {
        return createErrorResponse(
          'Permission denied accessing container layers',
          'PERMISSION_ERROR',
          403
        );
      }
      
      return createErrorResponse(
        error.message,
        'SCAN_ERROR',
        500
      );
    }
    
    return createErrorResponse(
      'An unexpected error occurred during binary analysis',
      'INTERNAL_ERROR',
      500
    );
  }
}
