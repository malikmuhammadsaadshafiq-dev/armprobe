import { 
  EC2Client, 
  RunInstancesCommand, 
  DescribeInstancesCommand, 
  TerminateInstancesCommand,
  DescribeInstanceStatusCommand,
  waitUntilInstanceRunning,
  waitUntilInstanceTerminated
} from '@aws-sdk/client-ec2';
import { SSMClient, SendCommandCommand, GetCommandInvocationCommand } from '@aws-sdk/client-ssm';
import { NodeSSH } from 'node-ssh';
import { ArmOrchestrationInput, ExecutionResult, CloudProvider, InstanceConfig } from '../types';
import { sleep, sanitizeShellCommand } from '../utils';

export class ArmOrchestrator {
  private awsEc2: EC2Client;
  private awsSsm: SSMClient;
  private activeInstances: Map<string, { provider: CloudProvider; instanceId: string; timeout: NodeJS.Timeout }>;

  constructor() {
    this.awsEc2 = new EC2Client({ 
      region: process.env.AWS_REGION || 'us-east-1',
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || ''
      }
    });
    
    this.awsSsm = new SSMClient({ 
      region: process.env.AWS_REGION || 'us-east-1',
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || ''
      }
    });
    
    this.activeInstances = new Map();
  }

  async orchestrate(input: ArmOrchestrationInput): Promise<ExecutionResult> {
    const startTime = Date.now();
    const provider = input.options?.provider || 'aws';
    const timeout = input.options?.timeout || 300000;
    
    try {
      // Provision instance
      const instanceConfig = await this.buildInstanceConfig(input, provider);
      const instance = await this.provisionInstance(instanceConfig, provider);
      
      // Setup auto-teardown if enabled
      if (input.options?.autoTeardown !== false) {
        this.scheduleTeardown(instance.instanceId, provider, timeout + 60000);
      }
      
      // Wait for instance ready
      await this.waitForInstanceReady(instance.instanceId, provider);
      
      // Execute Docker container
      const executionResult = await this.executeDocker(
        instance.instanceId,
        instance.publicIp || instance.privateIp,
        input.options?.image || input.input,
        input.options?.command,
        input.options?.environment,
        provider
      );
      
      // Capture logs
      const logs = await this.captureLogs(instance.instanceId, executionResult.commandId, provider);
      
      // Teardown if auto-teardown enabled
      if (input.options?.autoTeardown !== false) {
        await this.teardownInstance(instance.instanceId, provider);
      }
      
      return {
        instanceId: instance.instanceId,
        publicIp: instance.publicIp,
        privateIp: instance.privateIp,
        logs: logs.stdout + logs.stderr,
        exitCode: logs.exitCode,
        duration: Date.now() - startTime,
        architecture: 'arm64',
        provider
      };
      
    } catch (error) {
      console.error('Orchestration failed:', error);
      throw error;
    }
  }

  private async buildInstanceConfig(input: ArmOrchestrationInput, provider: CloudProvider): Promise<InstanceConfig> {
    const baseConfig: InstanceConfig = {
      provider,
      instanceType: input.options?.instanceType || this.getDefaultInstanceType(provider),
      imageId: await this.getArmImageId(provider),
      subnetId: input.options?.subnetId,
      keyName: process.env.EC2_KEY_NAME
    };

    // Generate user data for Docker installation and setup
    const userData = `#!/bin/bash
set -e
exec > >(tee /var/log/user-data.log|logger -t user-data -s 2>/dev/console) 2>&1

# Update system
apt-get update -y || yum update -y

# Install Docker
if command -v apt-get &> /dev/null; then
  apt-get install -y docker.io
else
  yum install -y docker
fi

# Start Docker
systemctl start docker
systemctl enable docker

# Install CloudWatch agent for log streaming
wget https://s3.amazonaws.com/amazoncloudwatch-agent/ubuntu/arm64/latest/amazon-cloudwatch-agent.deb
dpkg -i amazon-cloudwatch-agent.deb || rpm -i amazon-cloudwatch-agent.rpm

# Configure CloudWatch
mkdir -p /opt/aws/amazon-cloudwatch-agent/etc
cat > /opt/aws/amazon-cloudwatch-agent/etc/amazon-cloudwatch-agent.json <<'EOF'
{
  "logs": {
    "logs_collected": {
      "files": {
        "collect_list": [
          {
            "file_path": "/var/log/docker-execution.log",
            "log_group_name": "/armprobe/docker-execution",
            "log_stream_name": "{instance_id}"
          }
        ]
      }
    }
  }
}
EOF

/opt/aws/amazon-cloudwatch-agent/bin/amazon-cloudwatch-agent-ctl -a fetch-config -m ec2 -s -c file:/opt/aws/amazon-cloudwatch-agent/etc/amazon-cloudwatch-agent.json

# Mark as ready
touch /var/lib/cloud/instance/boot-finished
`;

    return {
      ...baseConfig,
      userData: Buffer.from(userData).toString('base64')
    };
  }

  private getDefaultInstanceType(provider: CloudProvider): string {
    switch (provider) {
      case 'aws':
        return 't4g.medium';
      case 'oracle':
        return 'VM.Standard.A1.Flex';
      case 'azure':
        return 'Standard_D2ps_v5';
      default:
        return 't4g.medium';
    }
  }

  private async getArmImageId(provider: CloudProvider): Promise<string> {
    if (provider === 'aws') {
      // Amazon Linux 2023 ARM64 AMI
      const command = new DescribeInstancesCommand({
        Filters: [
          { Name: 'name', Values: ['al2023-ami-*-arm64'] },
          { Name: 'virtualization-type', Values: ['hvm'] },
          { Name: 'architecture', Values: ['arm64'] }
        ],
        MaxResults: 5
      });
      
      // In real implementation, query AWS for latest AMI
      // For now, return a known Amazon Linux 2023 ARM64 AMI for us-east-1
      return 'ami-0c02fb55956c7d316'; // Amazon Linux 2023 ARM64
    } else if (provider === 'oracle') {
      // Oracle Cloud ARM image OCID
      return process.env.ORACLE_ARM_IMAGE_ID || 'ocid1.image.oc1.iad.aaaaaaaaxxx';
    }
    return 'ami-0c02fb55956c7d316';
  }

  private async provisionInstance(config: InstanceConfig, provider: CloudProvider): Promise<{ instanceId: string; publicIp?: string; privateIp?: string }> {
    if (provider === 'aws') {
      const command = new RunInstancesCommand({
        ImageId: config.imageId,
        InstanceType: config.instanceType,
        MinCount: 1,
        MaxCount: 1,
        UserData: config.userData,
        KeyName: config.keyName,
        SubnetId: config.subnetId,
        SecurityGroupIds: process.env.EC2_SECURITY_GROUP?.split(','),
        TagSpecifications: [{
          ResourceType: 'instance',
          Tags: [
            { Key: 'Name', Value: `armprobe-${Date.now()}` },
            { Key: 'ManagedBy', Value: 'ARMProbe' },
            { Key: 'AutoTeardown', Value: 'true' }
          ]
        }],
        MetadataOptions: {
          HttpTokens: 'required',
          HttpPutResponseHopLimit: 1
        }
      });

      const response = await this.awsEc2.send(command);
      const instanceId = response.Instances?.[0].InstanceId;
      
      if (!instanceId) {
        throw new Error('Failed to create EC2 instance');
      }

      // Wait for instance to be running
      await waitUntilInstanceRunning({ client: this.awsEc2, maxWaitTime: 300 }, { InstanceIds: [instanceId] });
      
      // Get instance details
      const describeCommand = new DescribeInstancesCommand({ InstanceIds: [instanceId] });
      const describeResponse = await this.awsEc2.send(describeCommand);
      const instance = describeResponse.Reservations?.[0].Instances?.[0];
      
      return {
        instanceId,
        publicIp: instance?.PublicIpAddress,
        privateIp: instance?.PrivateIpAddress
      };
    } else if (provider === 'oracle') {
      // Oracle Cloud Infrastructure SDK implementation
      // This would use the OCI SDK to launch ARM instances
      throw new Error('Oracle Cloud provider implementation requires OCI SDK setup');
    }
    
    throw new Error(`Unsupported provider: ${provider}`);
  }

  private async waitForInstanceReady(instanceId: string, provider: CloudProvider): Promise<void> {
    if (provider === 'aws') {
      // Wait for SSM to be ready (for command execution)
      let attempts = 0;
      const maxAttempts = 30;
      
      while (attempts < maxAttempts) {
        try {
          const command = new DescribeInstanceStatusCommand({
            InstanceIds: [instanceId],
            IncludeAllInstances: true
          });
          const response = await this.awsEc2.send(command);
          const status = response.InstanceStatuses?.[0];
          
          if (status?.SystemStatus?.Status === 'ok' && status?.InstanceStatus?.Status === 'ok') {
            // Additional check for boot completion
            await sleep(10000); // Give extra time for user data to complete
            return;
          }
        } catch (error) {
          console.log('Waiting for instance status...');
        }
        
        await sleep(10000);
        attempts++;
      }
      
      throw new Error('Timeout waiting for instance to be ready');
    }
  }

  private async executeDocker(
    instanceId: string, 
    ipAddress: string | undefined, 
    image: string, 
    command?: string[], 
    environment?: Record<string, string>,
    provider?: CloudProvider
  ): Promise<{ commandId: string }> {
    
    const envVars = environment ? Object.entries(environment).map(([k, v]) => `-e ${k}=${v}`).join(' ') : '';
    const cmd = command ? command.join(' ') : '';
    const dockerCommand = `docker run --rm ${envVars} ${image} ${cmd}`;
    
    if (provider === 'aws' && process.env.USE_SSM === 'true') {
      // Use AWS Systems Manager for command execution (more secure, no SSH needed)
      const sendCommand = new SendCommandCommand({
        InstanceIds: [instanceId],
        DocumentName: 'AWS-RunShellScript',
        Parameters: {
          commands: [
            `echo "Starting Docker execution at $(date)" > /var/log/docker-execution.log`,
            `${dockerCommand} 2>&1 | tee -a /var/log/docker-execution.log`,
            `echo "Exit code: $?" >> /var/log/docker-execution.log`
          ],
          executionTimeout: ['300']
        },
        CloudWatchOutputConfig: {
          CloudWatchLogGroupName: '/armprobe/docker-execution',
          CloudWatchOutputEnabled: true
        }
      });
      
      const response = await this.awsSsm.send(sendCommand);
      const commandId = response.Command?.CommandId;
      
      if (!commandId) {
        throw new Error('Failed to send SSM command');
      }
      
      return { commandId };
    } else {
      // Fallback to SSH
      if (!ipAddress) {
        throw new Error('IP address required for SSH connection');
      }
      
      const ssh = new NodeSSH();
      await ssh.connect({
        host: ipAddress,
        username: 'ec2-user',
        privateKeyPath: process.env.SSH_KEY_PATH || '/root/.ssh/id_rsa'
      });
      
      const result = await ssh.execCommand(dockerCommand, {
        cwd: '/home/ec2-user',
        onStdout: (chunk) => console.log('stdout:', chunk.toString()),
        onStderr: (chunk) => console.error('stderr:', chunk.toString())
      });
      
      ssh.dispose();
      
      return { commandId: `ssh-${Date.now()}` };
    }
  }

  private async captureLogs(instanceId: string, commandId: string, provider: CloudProvider): Promise<{ stdout: string; stderr: string; exitCode: number }> {
    if (provider === 'aws' && process.env.USE_SSM === 'true') {
      // Wait for command completion and get results
      let attempts = 0;
      const maxAttempts = 60;
      
      while (attempts < maxAttempts) {
        const command = new GetCommandInvocationCommand({
          CommandId: commandId,
          InstanceId: instanceId
        });
        
        try {
          const response = await this.awsSsm.send(command);
          
          if (response.Status === 'Success' || response.Status === 'Failed' || response.Status === 'Cancelled') {
            return {
              stdout: response.StandardOutputContent || '',
              stderr: response.StandardErrorContent || '',
              exitCode: response.ResponseCode || 1
            };
          }
        } catch (error) {
          // Command might not be ready yet
        }
        
        await sleep(5000);
        attempts++;
      }
      
      throw new Error('Timeout waiting for command completion');
    }
    
    return { stdout: '', stderr: '', exitCode: 0 };
  }

  private scheduleTeardown(instanceId: string, provider: CloudProvider, delay: number): void {
    const timeout = setTimeout(async () => {
      try {
        await this.teardownInstance(instanceId, provider);
      } catch (error) {
        console.error(`Auto-teardown failed for ${instanceId}:`, error);
      }
    }, delay);
    
    this.activeInstances.set(instanceId, { provider, instanceId, timeout });
  }

  async teardownInstance(instanceId: string, provider: CloudProvider): Promise<void> {
    // Clear scheduled teardown if exists
    const scheduled = this.activeInstances.get(instanceId);
    if (scheduled) {
      clearTimeout(scheduled.timeout);
      this.activeInstances.delete(instanceId);
    }
    
    if (provider === 'aws') {
      const command = new TerminateInstancesCommand({
        InstanceIds: [instanceId]
      });
      
      await this.awsEc2.send(command);
      
      // Wait for termination to complete
      await waitUntilInstanceTerminated(
        { client: this.awsEc2, maxWaitTime: 300 },
        { InstanceIds: [instanceId] }
      );
    } else if (provider === 'oracle') {
      // OCI termination logic
      console.log(`Terminating Oracle instance ${instanceId}`);
    }
  }

  async cleanupAll(): Promise<void> {
    const promises = Array.from(this.activeInstances.values()).map(instance => 
      this.teardownInstance(instance.instanceId, instance.provider).catch(console.error)
    );
    
    await Promise.all(promises);
    this.activeInstances.clear();
  }
}

export const armOrchestrator = new ArmOrchestrator();
