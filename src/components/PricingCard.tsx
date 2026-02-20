'use client'

import { Check, X } from 'lucide-react'
import Link from 'next/link'

interface PricingTier {
  name: string
  price: string
  period: string
  description: string
  features: Array<{
    text: string
    included: boolean
  }>
  ctaText: string
  isPopular?: boolean
}

interface PricingCardProps {
  tier: PricingTier
}

export default function PricingCard({ tier }: PricingCardProps) {
  return (
    <div className={`relative rounded-2xl border ${tier.isPopular ? 'border-emerald-500 shadow-lg shadow-emerald-500/10' : 'border-gray-200 shadow-sm'} bg-white p-8 flex flex-col`}>
      {tier.isPopular && (
        <div className="absolute -top-4 left-1/2 -translate-x-1/2">
          <span className="bg-emerald-500 text-white text-sm font-semibold px-4 py-1 rounded-full">
            Most Popular
          </span>
        </div>
      )}
      
      <div className="mb-6">
        <h3 className="text-lg font-semibold text-gray-900">{tier.name}</h3>
        <p className="text-gray-500 text-sm mt-1">{tier.description}</p>
      </div>
      
      <div className="mb-6">
        <span className="text-4xl font-bold text-gray-900">{tier.price}</span>
        <span className="text-gray-500">{tier.period}</span>
      </div>
      
      <ul className="space-y-4 mb-8 flex-1">
        {tier.features.map((feature, index) => (
          <li key={index} className="flex items-start gap-3">
            {feature.included ? (
              <Check className="w-5 h-5 text-emerald-500 flex-shrink-0 mt-0.5" />
            ) : (
              <X className="w-5 h-5 text-gray-300 flex-shrink-0 mt-0.5" />
            )}
            <span className={feature.included ? 'text-gray-700' : 'text-gray-400'}>
              {feature.text}
            </span>
          </li>
        ))}
      </ul>
      
      <Link
        href="/auth?signup=true"
        className={`w-full text-center py-3 px-4 rounded-lg font-semibold transition-colors duration-200 ${
          tier.isPopular
            ? 'bg-emerald-500 hover:bg-emerald-600 text-white'
            : 'bg-gray-100 hover:bg-gray-200 text-gray-900'
        }`}
      >
        {tier.ctaText}
      </Link>
    </div>
  )
}
