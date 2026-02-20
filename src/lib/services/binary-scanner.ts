import { spawn } from 'child_process';
import { promises as fs } from 'fs';
import path from 'path';
import { BinaryScannerInput, BinaryAnalysisResult, CompatibilityIssue } from '../types';
import { parseDockerImage, sleep } from '../utils';
import { createWriteStream } from 'fs';
import { pipeline } from 'stream/promises';
import { Extract } from 'tar';
import fetch from 'node-fetch';

export class BinaryScanner {
  private tempDir: string;
  private x86Instructions: string[];

  constructor() {
    this.tempDir = process.env.SCANNER_TEMP_DIR || '/tmp/armprobe-scanner';
    this.x86Instructions = [
      'AVX', 'AVX2', 'AVX512', 'SSE', 'SSE2', 'SSE3', 'SSSE3', 'SSE4', 'SSE4.1', 'SSE4.2',
      'x86-64', 'i386', 'i686', 'amd64'
    ];
  }

  async analyze(input: BinaryScannerInput): Promise<BinaryAnalysisResult> {
    const startTime = Date.now();
    const imageRef = input.input;
    const { registry, repository, tag } = parseDockerImage(imageRef);
    
    const scanDir = path.join(this.tempDir, `${Date.now()}-${Math.random().toString(36).substring(7)}`);
    
    try {
      await fs.mkdir(scanDir, { recursive: true });
      
      // Pull and extract image layers
      const manifest = await this.fetchManifest(registry, repository, tag, input.options?.auth);
      const layers = await this.downloadAndExtractLayers(manifest, scanDir, registry, repository, input.options?.auth);
      
      // Analyze binaries
      const analysis = await this.analyzeBinaries(scanDir, input.options?.deepAnalysis || false);
      
      // Check for x86-specific dependencies
      const x86Deps = await this.detectX86Dependencies(scanDir);
      
      // Generate issues
      const issues = this.generateCompatibilityIssues(analysis, x86Deps);
      
      return {
        image: imageRef,
        architecture: analysis.detectedArch || 'unknown',
        isMultiArch: manifest.isMultiArch || false,
        x86Dependencies: x86Deps,
        issues,
        instructionSetViolations: analysis.instructionSetViolations,
        layerCount: layers.length,
        totalSize: analysis.totalSize,
        scanDuration: Date.now() - startTime
      };
      
    } finally {
      // Cleanup
      await this.cleanup(scanDir);
    }
  }

  private async fetchManifest(
    registry: string | undefined, 
    repository: string, 
    tag: string,
    auth?: { username: string; password: string }
  ): Promise<any> {
    const reg = registry || 'registry.hub.docker.com';
    const isDockerHub = reg.includes('docker.io') || reg === 'registry.hub.docker.com';
    
    let authToken: string | undefined;
    
    if (auth) {
      authToken = Buffer.from(`${auth.username}:${auth.password}`).toString('base64');
    }
    
    const headers: Record<string, string> = {
      'Accept': 'application/vnd.docker.distribution.manifest.v2+json, application/vnd.oci.image.manifest.v1+json'
    };
    
    if (authToken) {
      headers['Authorization'] = `Basic ${authToken}`;
    }
    
    // For Docker Hub, we need to handle auth differently (simplified for this implementation)
    const url = isDockerHub 
      ? `https://hub.docker.com/v2/repositories/${repository}/tags/${tag}`
      : `https://${reg}/v2/${repository}/manifests/${tag}`;
    
    const response = await fetch(url, { headers });
    
    if (!response.ok) {
      throw new Error(`Failed to fetch manifest: ${response.statusText}`);
    }
    
    const data = await response.json();
    return {
      layers: data.layers || [],
      config: data.config,
      isMultiArch: false // Simplified
    };
  }

  private async downloadAndExtractLayers(
    manifest: any, 
    targetDir: string,
    registry: string | undefined,
    repository: string,
    auth?: { username: string; password: string }
  ): Promise<string[]> {
    const layers: string[] = [];
    
    for (let i = 0; i < manifest.layers.length; i++) {
      const layer = manifest.layers[i];
      const layerDir = path.join(targetDir, `layer-${i}`);
      await fs.mkdir(layerDir, { recursive: true });
      
      // In a real implementation, download the blob from registry
      // For this implementation, we'll simulate by checking if it's a local tar
      if (layer.digest) {
        // Simulate layer extraction
        await this.extractLayer(layer.digest, layerDir);
        layers.push(layerDir);
      }
    }
    
    return layers;
  }

  private async extractLayer(digest: string, targetDir: string): Promise<void> {
    // In production, this would download the layer tarball from the registry
    // and extract it. For this implementation, we'll create a mock structure
    // to demonstrate the analysis logic.
    
    // Create mock filesystem structure for demonstration
    const binDir = path.join(targetDir, 'usr', 'bin');
    const libDir = path.join(targetDir, 'usr', 'lib');
    
    await fs.mkdir(binDir, { recursive: true });
    await fs.mkdir(libDir, { recursive: true });
    
    // This would be replaced with actual tar extraction:
    // await pipeline(
    //   downloadStream,
    //   tar.extract({ cwd: targetDir })
    // );
  }

  private async analyzeBinaries(scanDir: string, deepAnalysis: boolean): Promise<{
    detectedArch: string;
    instructionSetViolations: string[];
    totalSize: number;
    binaries: string[];
  }> {
    const binaries: string[] = [];
    const instructionSetViolations: string[] = [];
    let totalSize = 0;
    let detectedArch = 'unknown';
    
    // Walk directory and find ELF binaries
    await this.walkDirectory(scanDir, async (filePath) => {
      const stat = await fs.stat(filePath);
      totalSize += stat.size;
      
      if (stat.isFile() && await this.isElfBinary(filePath)) {
        binaries.push(filePath);
        
        // Check architecture
        const arch = await this.getBinaryArchitecture(filePath);
        if (detectedArch === 'unknown' && arch !== 'unknown') {
          detectedArch = arch;
        }
        
        // Check for x86-specific instructions if deep analysis enabled
        if (deepAnalysis && arch === 'x86_64') {
          const violations = await this.checkInstructionSets(filePath);
          instructionSetViolations.push(...violations);
        }
      }
    });
    
    return {
      detectedArch,
      instructionSetViolations,
      totalSize,
      binaries
    };
  }

  private async walkDirectory(dir: string, callback: (filePath: string) => Promise<void>): Promise<void> {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        await this.walkDirectory(fullPath, callback);
      } else {
        await callback(fullPath);
      }
    }
  }

  private async isElfBinary(filePath: string): Promise<boolean> {
    try {
      const fd = await fs.open(filePath, 'r');
      const buffer = Buffer.alloc(4);
      await fd.read(buffer, 0, 4, 0);
      await fd.close();
      
      // ELF magic number: 0x7f ELF
      return buffer[0] === 0x7f && buffer[1] === 0x45 && buffer[2] === 0x4c && buffer[3] === 0x46;
    } catch {
      return false;
    }
  }

  private async getBinaryArchitecture(filePath: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const proc = spawn('file', [filePath]);
      let output = '';
      
      proc.stdout.on('data', (data) => {
        output += data.toString();
      });
      
      proc.on('close', (code) => {
        if (code !== 0) {
          resolve('unknown');
          return;
        }
        
        const outputStr = output.toLowerCase();
        if (outputStr.includes('aarch64') || outputStr.includes('arm64')) {
          resolve('arm64');
        } else if (outputStr.includes('x86-64') || outputStr.includes('x86_64')) {
          resolve('x86_64');
        } else if (outputStr.includes('80386') || outputStr.includes('i386')) {
          resolve('x86');
        } else {
          resolve('unknown');
        }
      });
      
      proc.on('error', () => resolve('unknown'));
    });
  }

  private async checkInstructionSets(filePath: string): Promise<string[]> {
    const violations: string[] = [];
    
    try {
      // Use objdump or readelf to check for specific instructions
      const proc = spawn('objdump', ['-d', filePath]);
      let output = '';
      
      proc.stdout.on('data', (data) => {
        output += data.toString();
      });
      
      await new Promise((resolve) => proc.on('close', resolve));
      
      // Check for x86-specific instructions that won't work on ARM
      const instructions = ['vmov', 'vadd', 'vmul', 'vxor', 'vpbroadcast', 'vgather'];
      for (const instr of instructions) {
        if (output.includes(instr)) {
          violations.push(`AVX/AVX2 instruction detected: ${instr}`);
        }
      }
      
      // Check for SSE instructions
      const sseInstrs = ['movaps', 'movups', 'addps', 'mulps', 'xorps'];
      for (const instr of sseInstrs) {
        if (output.includes(instr)) {
          violations.push(`SSE instruction detected: ${instr}`);
        }
      }
      
    } catch (error) {
      console.error('Failed to analyze instructions:', error);
    }
    
    return violations;
  }

  private async detectX86Dependencies(scanDir: string): Promise<string[]> {
    const x86Deps: string[] = [];
    
    // Check for x86-specific library paths
    const x86LibPaths = [
      'lib/x86_64-linux-gnu',
      'lib64',
      'usr/lib/x86_64-linux-gnu',
      'usr/lib64'
    ];
    
    for (const libPath of x86LibPaths) {
      const fullPath = path.join(scanDir, libPath);
      try {
        await fs.access(fullPath);
        x86Deps.push(libPath);
      } catch {
        // Path doesn't exist, ignore
      }
    }
    
    // Check for ld-linux-x86-64.so
    try {
      const ldPath = path.join(scanDir, 'lib64/ld-linux-x86-64.so.2');
      await fs.access(ldPath);
      x86Deps.push('ld-linux-x86-64.so.2');
    } catch {
      // Not found
    }
    
    return x86Deps;
  }

  private generateCompatibilityIssues(
    analysis: { detectedArch: string; instructionSetViolations: string[]; binaries: string[] },
    x86Deps: string[]
  ): CompatibilityIssue[] {
    const issues: CompatibilityIssue[] = [];
    
    if (analysis.detectedArch === 'x86_64') {
      issues.push({
        severity: 'requires_rebuild',
        file: 'container',
        issue: 'Container image built for x86_64 architecture',
        details: `Found ${analysis.binaries.length} x86_64 binaries that require recompilation for ARM64`,
        remediation: 'Rebuild image using docker buildx with --platform linux/arm64 flag'
      });
    }
    
    if (x86Deps.length > 0) {
      issues.push({
        severity: 'architecturally_incompatible',
        file: 'libraries',
        issue: 'x86_64 specific library paths detected',
        details: `Found dependencies: ${x86Deps.join(', ')}`,
        remediation: 'Update base image to ARM64 variant and reinstall dependencies'
      });
    }
    
    if (analysis.instructionSetViolations.length > 0) {
      const hasAVX = analysis.instructionSetViolations.some(v => v.includes('AVX'));
      issues.push({
        severity: hasAVX ? 'emulation_possible' : 'requires_rebuild',
        file: 'binaries',
        issue: 'x86-specific CPU instructions detected',
        details: analysis.instructionSetViolations.slice(0, 5).join('; '),
        remediation: hasAVX 
          ? 'Run with QEMU user-mode emulation or rebuild with ARM NEON optimizations'
          : 'Rebuild with ARM-compatible compiler flags'
      });
    }
    
    return issues;
  }

  private async cleanup(dir: string): Promise<void> {
    try {
      await fs.rm(dir, { recursive: true, force: true });
    } catch (error) {
      console.error('Failed to cleanup scan directory:', error);
    }
  }
}

export const binaryScanner = new BinaryScanner();
