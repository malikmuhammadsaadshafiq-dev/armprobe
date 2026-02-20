import { 
  PricingClient, 
  GetProductsCommand,
  Filter
} from '@aws-sdk/client-pricing';
import { 
  CloudWatchClient, 
  GetMetricStatisticsCommand 
} from '@aws-sdk/client-cloudwatch';
import { TcoCalculatorInput, CostComparison } from '../types';
import { mapX86ToArm } from '../utils';

export class TcoCalculator {
  private pricingClient: PricingClient;
  private cloudWatchClient: CloudWatchClient;

  constructor() {
    // Pricing API is only available in us-east-1
    this.pricingClient = new PricingClient({ 
      region: 'us-east-1',
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || ''
      }
    });
    
    this.cloudWatchClient = new CloudWatchClient({
      region: process.env.AWS_REGION || 'us-east-1',
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || ''
      }
    });
  }

  async calculate(input: TcoCalculatorInput): Promise<CostComparison> {
    const region = input.options?.region || 'us-east-1';
    const currentInstance = input.options?.currentInstanceType || input.input;
    const armInstance = mapX86ToArm(currentInstance);
    const hoursPerMonth = input.options?.hoursPerMonth || 730;
    const utilization = (input.options?.utilization || 100) / 100;
    const storageGB = input.options?.storageGB || 100;
    const dataTransferGB = input.options?.dataTransferGB || 1000;
    
    // Get pricing for both instance types
    const [currentPrice, armPrice] = await Promise.all([
      this.getInstancePrice(currentInstance, region),
      this.getInstancePrice(armInstance, region)
    ]);
    
    // Get CloudWatch metrics for actual utilization if instance is running
    let actualUtilization = utilization;
    try {
      const metrics = await this.getUtilizationMetrics(currentInstance, region);
      if (metrics > 0) {
        actualUtilization = metrics;
      }
    } catch (error) {
      console.log('Could not retrieve CloudWatch metrics, using estimated utilization');
    }
    
    // Calculate costs
    const currentMonthly = currentPrice * hoursPerMonth * actualUtilization;
    const armMonthly = armPrice * hoursPerMonth * actualUtilization;
    
    // Storage costs (EBS gp3)
    const storageCostCurrent = storageGB * 0.08; // $0.08 per GB-month
    const storageCostArm = storageGB * 0.08;
    
    // Data transfer costs (simplified)
    const dataTransferCost = dataTransferGB * 0.09; // $0.09 per GB
    
    const currentTotal = currentMonthly + storageCostCurrent + dataTransferCost;
    const armTotal = armMonthly + storageCostArm + dataTransferCost;
    const savingsAmount = currentTotal - armTotal;
    const savingsPercent = (savingsAmount / currentTotal) * 100;
    
    return {
      current: {
        instanceType: currentInstance,
        hourlyRate: currentPrice,
        monthlyCost: currentMonthly,
        storageCost: storageCostCurrent,
        dataTransferCost: dataTransferCost,
        totalMonthly: currentTotal
      },
      armAlternative: {
        instanceType: armInstance,
        hourlyRate: armPrice,
        monthlyCost: armMonthly,
        storageCost: storageCostArm,
        dataTransferCost: dataTransferCost,
        totalMonthly: armTotal,
        savingsPercent: Math.round(savingsPercent * 100) / 100,
        savingsAmount: Math.round(savingsAmount * 100) / 100
      },
      projections: {
        annualSavings: Math.round(savingsAmount * 12 * 100) / 100,
        threeYearSavings: Math.round(savingsAmount * 36 * 100) / 100,
        breakEvenMonths: 0 // Immediate for lift-and-shift
      }
    };
  }

  private async getInstancePrice(instanceType: string, region: string): Promise<number> {
    const regionCode = this.mapRegionToCode(region);
    
    const filters: Filter[] = [
      { Type: 'TERM_MATCH', Field: 'instanceType', Value: instanceType },
      { Type: 'TERM_MATCH', Field: 'location', Value: regionCode },
      { Type: 'TERM_MATCH', Field: 'tenancy', Value: 'Shared' },
      { Type: 'TERM_MATCH', Field: 'operatingSystem', Value: 'Linux' },
      { Type: 'TERM_MATCH', Field: 'preInstalledSw', Value: 'NA' }
    ];
    
    const command = new GetProductsCommand({
      ServiceCode: 'AmazonEC2',
      Filters: filters,
      MaxResults: 10
    });
    
    try {
      const response = await this.pricingClient.send(command);
      
      if (!response.PriceList || response.PriceList.length === 0) {
        // Fallback to cached/estimated pricing if API fails
        return this.getEstimatedPrice(instanceType);
      }
      
      // Parse the first product's pricing
      const product = JSON.parse(response.PriceList[0]);
      const onDemand = product.terms?.OnDemand;
      
      if (onDemand) {
        const offerCode = Object.keys(onDemand)[0];
        const priceDimensions = onDemand[offerCode]?.priceDimensions;
        if (priceDimensions) {
          const dimensionKey = Object.keys(priceDimensions)[0];
          const pricePerUnit = parseFloat(priceDimensions[dimensionKey].pricePerUnit.USD);
          return pricePerUnit;
        }
      }
      
      return this.getEstimatedPrice(instanceType);
    } catch (error) {
      console.error('Pricing API error:', error);
      return this.getEstimatedPrice(instanceType);
    }
  }

  private async getUtilizationMetrics(instanceType: string, region: string): Promise<number> {
    // Query CloudWatch for average CPU utilization over last 7 days
    const endTime = new Date();
    const startTime = new Date(endTime.getTime() - 7 * 24 * 60 * 60 * 1000);
    
    const command = new GetMetricStatisticsCommand({
      Namespace: 'AWS/EC2',
      MetricName: 'CPUUtilization',
      Dimensions: [
        { Name: 'InstanceType', Value: instanceType }
      ],
      StartTime: startTime,
      EndTime: endTime,
      Period: 3600,
      Statistics: ['Average']
    });
    
    try {
      const response = await this.cloudWatchClient.send(command);
      if (response.Datapoints && response.Datapoints.length > 0) {
        const avg = response.Datapoints.reduce((sum, dp) => sum + (dp.Average || 0), 0) / response.Datapoints.length;
        return avg / 100; // Convert percentage to decimal
      }
    } catch (error) {
      console.error('CloudWatch metrics error:', error);
    }
    
    return 0;
  }

  private mapRegionToCode(region: string): string {
    const regionMap: Record<string, string> = {
      'us-east-1': 'US East (N. Virginia)',
      'us-east-2': 'US East (Ohio)',
      'us-west-1': 'US West (N. California)',
      'us-west-2': 'US West (Oregon)',
      'eu-west-1': 'EU (Ireland)',
      'eu-central-1': 'EU (Frankfurt)',
      'ap-southeast-1': 'Asia Pacific (Singapore)',
      'ap-northeast-1': 'Asia Pacific (Tokyo)'
    };
    return regionMap[region] || 'US East (N. Virginia)';
  }

  private getEstimatedPrice(instanceType: string): number {
    // Fallback pricing estimates
    const prices: Record<string, number> = {
      't2.micro': 0.0116,
      't2.small': 0.023,
      't2.medium': 0.0464,
      't2.large': 0.0928,
      't3.micro': 0.0104,
      't3.small': 0.0208,
      't3.medium': 0.0416,
      't3.large': 0.0832,
      't3.xlarge': 0.1664,
      't3.2xlarge': 0.3328,
      't4g.micro': 0.0084,
      't4g.small': 0.0168,
      't4g.medium': 0.0336,
      't4g.large': 0.0672,
      't4g.xlarge': 0.1344,
      't4g.2xlarge': 0.2688,
      'm5.large': 0.096,
      'm5.xlarge': 0.192,
      'm5.2xlarge': 0.384,
      'm6g.large': 0.077,
      'm6g.xlarge': 0.154,
      'm6g.2xlarge': 0.308,
      'c5.large': 0.085,
      'c5.xlarge': 0.17,
      'c6g.large': 0.068,
      'c6g.xlarge': 0.136,
      'r5.large': 0.126,
      'r6g.large': 0.1008
    };
    
    return prices[instanceType] || 0.10;
  }

  async generateComparisonReport(instanceTypes: string[], region: string): Promise<CostComparison[]> {
    const results: CostComparison[] = [];
    
    for (const instanceType of instanceTypes) {
      try {
        const comparison = await this.calculate({
          input: instanceType,
          options: { currentInstanceType: instanceType, region }
        });
        results.push(comparison);
      } catch (error) {
        console.error(`Failed to calculate for ${instanceType}:`, error);
      }
    }
    
    return results;
  }
}

export const tcoCalculator = new TcoCalculator();
