import Navbar from '@/components/Navbar'
import PricingCard from '@/components/PricingCard'
import Link from 'next/link'
import { Check, HelpCircle } from 'lucide-react'

const tiers = [
  {
    name: 'Free',
    price: '$0',
    period: '/month',
    description: 'Perfect for individual developers exploring ARM migration',
    ctaText: 'Get Started Free',
    isPopular: false,
    features: [
      { text: '10 compatibility tests/month', included: true },
      { text: 'Single cloud provider (AWS)', included: true },
      { text: 'Basic compatibility reports', included: true },
      { text: '7-day data retention', included: true },
      { text: 'Community support', included: true },
      { text: 'Multi-cloud testing', included: false },
      { text: 'CI/CD integration', included: false },
      { text: 'TCO calculator', included: false },
      { text: 'SSO & SAML', included: false },
    ],
  },
  {
    name: 'Pro',
    price: '$12',
    period: '/month',
    description: 'For growing teams with active migration projects',
    ctaText: 'Start Free Trial',
    isPopular: true,
    features: [
      { text: 'Unlimited compatibility tests', included: true },
      { text: 'Multi-cloud test grid (AWS/Azure/Oracle)', included: true },
      { text: 'Advanced compatibility reports', included: true },
      { text: '90-day data retention', included: true },
      { text: 'Priority email support', included: true },
      { text: 'GitHub Actions & GitLab CI integration', included: true },
      { text: 'Real-time TCO calculator', included: true },
      { text: 'SSO & SAML', included: false },
    ],
  },
  {
    name: 'Business',
    price: '$49',
    period: '/month',
    description: 'Enterprise-grade testing for platform teams',
    ctaText: 'Contact Sales',
    isPopular: false,
    features: [
      { text: 'Everything in Pro', included: true },
      { text: 'Dedicated ARM64 instances', included: true },
      { text: 'Unlimited data retention', included: true },
      { text: '24/7 phone & email support', included: true },
      { text: 'SSO & SAML authentication', included: true },
      { text: 'Custom compliance reports', included: true },
      { text: 'SLA guarantees', included: true },
      { text: 'On-premise deployment option', included: true },
    ],
  },
]

const faqs = [
  {
    question: 'How does the testing work?',
    answer: 'We spin up isolated ARM64 instances in your chosen cloud provider, execute your Docker containers, and analyze runtime behavior, logs, and binary compatibility. All instances are automatically destroyed after testing.',
  },
  {
    question: 'Can I test private container registries?',
    answer: 'Yes. Pro and Business plans support private ECR, GCR, ACR, and self-hosted registries. We use temporary credentials that never leave our encrypted environment.',
  },
  {
    question: 'What clouds do you support?',
    answer: 'We currently support AWS Graviton (Graviton2/3/3E), Azure Cobalt, and Oracle Cloud Ampere A1 instances. GCP Tau T2A support is coming in Q2 2024.',
  },
  {
    question: 'Is there a limit on test duration?',
    answer: 'Free plans have a 30-minute limit per test. Pro and Business plans support tests up to 4 hours, perfect for integration test suites.',
  },
]

export default function PricingPage() {
  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      
      <div className="pt-24 pb-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Header */}
          <div className="text-center max-w-3xl mx-auto mb-16">
            <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">
              Simple, transparent pricing
            </h1>
            <p className="text-lg text-gray-600">
              Start free and scale as your ARM migration grows. No hidden fees, no surprises.
            </p>
          </div>

          {/* Pricing Cards */}
          <div className="grid md:grid-cols-3 gap-8 max-w-6xl mx-auto mb-24">
            {tiers.map((tier) => (
              <PricingCard key={tier.name} tier={tier} />
            ))}
          </div>

          {/* Feature Comparison */}
          <div className="max-w-4xl mx-auto mb-24">
            <h2 className="text-2xl font-bold text-gray-900 mb-8 text-center">Feature Comparison</h2>
            <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
              <div className="grid grid-cols-4 gap-4 p-6 bg-gray-50 border-b border-gray-200 font-semibold text-sm">
                <div className="text-gray-900">Feature</div>
                <div className="text-center text-gray-900">Free</div>
                <div className="text-center text-emerald-600">Pro</div>
                <div className="text-center text-gray-900">Business</div>
              </div>
              {[
                'Compatibility Tests',
                'Cloud Providers',
                'Test Duration',
                'Data Retention',
                'CI/CD Integration',
                'TCO Calculator',
                'API Access',
                'SSO/SAML',
                'Support',
              ].map((feature, index) => (
                <div key={feature} className={`grid grid-cols-4 gap-4 p-4 text-sm ${index % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'}`}>
                  <div className="text-gray-700 font-medium">{feature}</div>
                  <div className="text-center text-gray-600">
                    {index === 0 ? '10/month' : index === 1 ? '1 (AWS)' : index === 2 ? '30 min' : index === 3 ? '7 days' : index === 8 ? 'Community' : <X className="w-4 h-4 mx-auto text-gray-300" />}
                  </div>
                  <div className="text-center text-gray-900">
                    {index === 0 ? 'Unlimited' : index === 1 ? '3 (Multi-cloud)' : index === 2 ? '4 hours' : index === 3 ? '90 days' : index === 8 ? 'Priority' : <Check className="w-4 h-4 mx-auto text-emerald-500" />}
                  </div>
                  <div className="text-center text-gray-900">
                    {index === 0 ? 'Unlimited' : index === 1 ? '3 + Custom' : index === 2 ? 'Unlimited' : index === 3 ? 'Unlimited' : index === 8 ? '24/7 Phone' : <Check className="w-4 h-4 mx-auto text-emerald-500" />}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* FAQs */}
          <div className="max-w-3xl mx-auto">
            <h2 className="text-2xl font-bold text-gray-900 mb-8 text-center">Frequently Asked Questions</h2>
            <div className="space-y-4">
              {faqs.map((faq, index) => (
                <div key={index} className="bg-white rounded-xl border border-gray-200 p-6">
                  <h3 className="font-semibold text-gray-900 mb-2 flex items-center gap-2">
                    <HelpCircle className="w-5 h-5 text-emerald-500 flex-shrink-0" />
                    {faq.question}
                  </h3>
                  <p className="text-gray-600 leading-relaxed">{faq.answer}</p>
                </div>
              ))}
            </div>
          </div>

          {/* CTA */}
          <div className="mt-16 text-center">
            <p className="text-gray-600 mb-4">Still have questions?</p>
            <Link href="/" className="text-emerald-600 font-semibold hover:text-emerald-700">
              Contact our sales team →
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}

function X({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
    </svg>
  )
}
