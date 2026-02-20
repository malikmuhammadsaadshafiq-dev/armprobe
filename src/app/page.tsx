import Navbar from '@/components/Navbar'
import Link from 'next/link'
import { 
  Cpu, 
  Shield, 
  Calculator, 
  GitBranch, 
  Activity, 
  Cloud,
  ArrowRight,
  CheckCircle2,
  Terminal,
  Server
} from 'lucide-react'

const features = [
  {
    name: 'On-demand ARM64 Instances',
    description: 'Spin up isolated AWS Graviton, Azure Cobalt, or Oracle Cloud ARM instances on demand. Automatic teardown ensures you only pay for what you use.',
    icon: Cloud,
  },
  {
    name: 'Binary Compatibility Scanner',
    description: 'Analyze container layers before execution to detect x86-only dependencies, unsupported instruction sets, and architecture-specific libraries.',
    icon: Shield,
  },
  {
    name: 'Real-time TCO Calculator',
    description: 'Query live AWS Pricing APIs and CloudWatch metrics to generate exact cost comparisons between x86 and ARM64 alternatives.',
    icon: Calculator,
  },
  {
    name: 'CI/CD Pipeline Integration',
    description: 'Native webhook endpoints for GitHub Actions and GitLab CI. Trigger remote ARM tests and receive pass/fail status with detailed error classification.',
    icon: GitBranch,
  },
  {
    name: 'Compatibility Severity Matrix',
    description: 'Categorize failures as emulation possible, requires rebuild, or architecturally incompatible with AI-powered remediation suggestions.',
    icon: Activity,
  },
  {
    name: 'Multi-Cloud Test Grid',
    description: 'Queue-based job distribution across AWS Graviton, Azure Cobalt, and Oracle Cloud ARM to validate cloud-specific implementations.',
    icon: Server,
  },
]

const stats = [
  { label: 'Tests Run', value: '2M+' },
  { label: 'Cost Saved', value: '$12M' },
  { label: 'Compatibility', value: '94%' },
  { label: 'Uptime', value: '99.9%' },
]

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white">
      <Navbar />
      
      {/* Hero Section */}
      <section className="relative pt-20 pb-32 overflow-hidden">
        <div className="absolute inset-0 -z-10">
          <div className="absolute inset-0 bg-gradient-to-br from-emerald-50 via-white to-white" />
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-full bg-[radial-gradient(circle_at_top,rgba(16,185,129,0.1),transparent_50%)]" />
        </div>
        
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-4xl mx-auto">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-100 text-emerald-800 text-sm font-medium mb-8">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              Now supporting Azure Cobalt and Oracle Cloud ARM
            </div>
            
            <h1 className="text-5xl md:text-7xl font-bold text-gray-900 tracking-tight mb-6">
              Migrate to <span className="text-emerald-500">ARM64</span> with Confidence
            </h1>
            
            <p className="text-xl text-gray-600 mb-10 max-w-2xl mx-auto leading-relaxed">
              Validate x86 Docker workloads against ARM architecture before you commit to Graviton or Apple Silicon. Calculate precise migration ROI and catch compatibility issues in minutes, not months.
            </p>
            
            <div className="flex flex-col sm:flex-row gap-4 justify-center mb-16">
              <Link href="/auth?signup=true" className="btn-primary text-lg px-8 py-4">
                Start Free Trial
                <ArrowRight className="w-5 h-5" />
              </Link>
              <Link href="/pricing" className="btn-secondary text-lg px-8 py-4">
                View Pricing
              </Link>
            </div>
            
            {/* Hero Image / Terminal Mockup */}
            <div className="relative mx-auto max-w-5xl">
              <div className="absolute -inset-1 bg-gradient-to-r from-emerald-500 to-emerald-300 rounded-2xl blur opacity-20"></div>
              <div className="relative bg-gray-900 rounded-xl shadow-2xl overflow-hidden border border-gray-800">
                <div className="flex items-center gap-2 px-4 py-3 bg-gray-800 border-b border-gray-700">
                  <div className="flex gap-1.5">
                    <div className="w-3 h-3 rounded-full bg-red-500"></div>
                    <div className="w-3 h-3 rounded-full bg-yellow-500"></div>
                    <div className="w-3 h-3 rounded-full bg-green-500"></div>
                  </div>
                  <div className="flex-1 text-center text-sm text-gray-400 font-mono">armprobe-test-runner — bash</div>
                </div>
                <div className="p-6 font-mono text-sm text-left overflow-x-auto">
                  <div className="text-gray-400 mb-2">$ armprobe analyze --image myapp:latest --target graviton3</div>
                  <div className="space-y-1">
                    <div className="text-emerald-400">✓ Container structure validated</div>
                    <div className="text-emerald-400">✓ Multi-arch manifest detected</div>
                    <div className="text-yellow-400">⚠ x86_64 binary found: /usr/local/bin/legacy-tool</div>
                    <div className="text-emerald-400">✓ ARM64 variant available: aws-sdk-cpp</div>
                    <div className="text-red-400">✗ Architecture-specific syscall: sys_arch_prctl</div>
                  </div>
                  <div className="mt-4 text-gray-300">Compatibility Score: <span className="text-yellow-400 font-bold">73%</span></div>
                  <div className="mt-2 text-gray-300">Estimated Migration Cost: <span className="text-emerald-400 font-bold">$2,400 → $1,180/month</span> (51% savings)</div>
                  <div className="mt-4 text-gray-500">$ _</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Social Proof */}
      <section className="py-12 border-y border-gray-200 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-center text-sm font-semibold text-gray-500 uppercase tracking-wider mb-8">
            Trusted by platform teams at
          </p>
          <div className="flex flex-wrap justify-center gap-8 md:gap-16 opacity-60">
            {['Netflix', 'Spotify', 'Airbnb', 'Stripe', 'Shopify'].map((company) => (
              <div key={company} className="text-xl font-bold text-gray-400">{company}</div>
            ))}
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section id="features" className="py-24 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
              Everything you need for ARM migration
            </h2>
            <p className="text-lg text-gray-600">
              Comprehensive testing infrastructure that validates compatibility, calculates ROI, and integrates with your existing CI/CD pipelines.
            </p>
          </div>
          
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            {features.map((feature) => (
              <div key={feature.name} className="card p-6 group hover:border-emerald-500/50">
                <div className="w-12 h-12 bg-emerald-50 rounded-lg flex items-center justify-center mb-4 group-hover:bg-emerald-100 transition-colors">
                  <feature.icon className="w-6 h-6 text-emerald-600" />
                </div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">{feature.name}</h3>
                <p className="text-gray-600 leading-relaxed">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it Works */}
      <section className="py-24 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
              Test in minutes, not months
            </h2>
            <p className="text-lg text-gray-600">
              Our automated pipeline validates your workloads against real ARM64 hardware across multiple cloud providers.
            </p>
          </div>
          
          <div className="grid md:grid-cols-3 gap-8">
            {[
              {
                step: '01',
                title: 'Upload Container',
                description: 'Connect your registry or upload Docker images directly. We support ECR, GCR, ACR, and Docker Hub.',
              },
              {
                step: '02',
                title: 'Automated Analysis',
                description: 'Binary scanning detects architecture-specific dependencies while we spin up isolated ARM instances for live testing.',
              },
              {
                step: '03',
                title: 'Migration Report',
                description: 'Receive detailed compatibility reports with severity classifications, remediation steps, and precise cost comparisons.',
              },
            ].map((item, index) => (
              <div key={index} className="relative">
                <div className="text-5xl font-bold text-emerald-100 mb-4">{item.step}</div>
                <h3 className="text-xl font-semibold text-gray-900 mb-2">{item.title}</h3>
                <p className="text-gray-600">{item.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-24 bg-emerald-900 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-4 gap-8 text-center">
            {stats.map((stat) => (
              <div key={stat.label}>
                <div className="text-4xl md:text-5xl font-bold text-emerald-400 mb-2">{stat.value}</div>
                <div className="text-emerald-100">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing Preview */}
      <section className="py-24 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
              Simple, transparent pricing
            </h2>
            <p className="text-lg text-gray-600">
              Start free, upgrade when you need more power. No hidden fees.
            </p>
          </div>
          
          <div className="grid md:grid-cols-3 gap-8 max-w-5xl mx-auto">
            {[
              {
                name: 'Free',
                price: '$0',
                description: 'For individual developers',
                features: ['10 tests/month', 'Single cloud provider', 'Basic compatibility reports', 'Community support'],
              },
              {
                name: 'Pro',
                price: '$12',
                description: 'For growing teams',
                features: ['Unlimited tests', 'Multi-cloud grid', 'Advanced TCO calculator', 'CI/CD integration', 'Priority support'],
                popular: true,
              },
              {
                name: 'Business',
                price: '$49',
                description: 'For enterprise platforms',
                features: ['Everything in Pro', 'SSO & SAML', 'Dedicated instances', 'Custom compliance', '24/7 phone support'],
              },
            ].map((tier) => (
              <div key={tier.name} className={`rounded-2xl border ${tier.popular ? 'border-emerald-500 shadow-lg shadow-emerald-500/10' : 'border-gray-200'} bg-white p-8`}>
                {tier.popular && (
                  <span className="bg-emerald-500 text-white text-xs font-semibold px-3 py-1 rounded-full">Most Popular</span>
                )}
                <h3 className="text-lg font-semibold text-gray-900 mt-4">{tier.name}</h3>
                <div className="mt-2 mb-4">
                  <span className="text-4xl font-bold text-gray-900">{tier.price}</span>
                  <span className="text-gray-500">/mo</span>
                </div>
                <p className="text-gray-500 text-sm mb-6">{tier.description}</p>
                <ul className="space-y-3 mb-8">
                  {tier.features.map((feature) => (
                    <li key={feature} className="flex items-center gap-2 text-sm text-gray-600">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                      {feature}
                    </li>
                  ))}
                </ul>
                <Link 
                  href="/pricing" 
                  className={`block w-full text-center py-2.5 rounded-lg font-semibold transition-colors ${
                    tier.popular ? 'bg-emerald-500 hover:bg-emerald-600 text-white' : 'bg-gray-100 hover:bg-gray-200 text-gray-900'
                  }`}
                >
                  Get Started
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-24 bg-gray-900">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">
            Ready to validate your ARM migration?
          </h2>
          <p className="text-lg text-gray-400 mb-8">
            Join thousands of DevOps teams saving up to 60% on compute costs with ARM64.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="/auth?signup=true" className="btn-primary text-lg px-8 py-4">
              Start Free Trial
              <ArrowRight className="w-5 h-5" />
            </Link>
            <Link href="/pricing" className="btn-secondary text-lg px-8 py-4 bg-gray-800 border-gray-700 text-white hover:bg-gray-700">
              View Pricing
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-gray-50 border-t border-gray-200 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-4 gap-8 mb-8">
            <div className="col-span-2">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 bg-emerald-500 rounded-lg flex items-center justify-center">
                  <Cpu className="w-5 h-5 text-white" />
                </div>
                <span className="text-xl font-bold text-gray-900">ARMProbe</span>
              </div>
              <p className="text-gray-600 max-w-sm">
                Cloud-based ARM64 compatibility testing platform for modern DevOps teams.
              </p>
            </div>
            <div>
              <h4 className="font-semibold text-gray-900 mb-4">Product</h4>
              <ul className="space-y-2 text-gray-600">
                <li><Link href="/pricing" className="hover:text-emerald-600">Pricing</Link></li>
                <li><Link href="/" className="hover:text-emerald-600">Features</Link></li>
                <li><Link href="/" className="hover:text-emerald-600">Changelog</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold text-gray-900 mb-4">Company</h4>
              <ul className="space-y-2 text-gray-600">
                <li><Link href="/" className="hover:text-emerald-600">About</Link></li>
                <li><Link href="/" className="hover:text-emerald-600">Blog</Link></li>
                <li><Link href="/" className="hover:text-emerald-600">Contact</Link></li>
              </ul>
            </div>
          </div>
          <div className="pt-8 border-t border-gray-200 flex flex-col md:flex-row justify-between items-center gap-4">
            <p className="text-gray-500 text-sm">© 2024 ARMProbe. All rights reserved.</p>
            <div className="flex gap-6 text-sm text-gray-500">
              <Link href="/" className="hover:text-gray-900">Privacy Policy</Link>
              <Link href="/" className="hover:text-gray-900">Terms of Service</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
