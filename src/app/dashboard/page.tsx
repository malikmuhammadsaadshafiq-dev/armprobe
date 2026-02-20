'use client'

import { useState, useEffect } from 'react'
import DashboardSidebar from '@/components/DashboardSidebar'
import { 
  Activity, 
  CheckCircle2, 
  XCircle, 
  AlertTriangle, 
  Clock,
  TrendingDown,
  Server,
  Play,
  Plus,
  Download,
  Filter,
  Search,
  Loader2,
  ChevronRight,
  MoreHorizontal
} from 'lucide-react'

interface TestResult {
  id: string
  name: string
  status: 'passed' | 'failed' | 'warning' | 'running'
  cloud: 'AWS' | 'Azure' | 'Oracle'
  instance: string
  duration: string
  compatibility: number
  timestamp: string
}

const mockTests: TestResult[] = [
  { id: '1', name: 'api-gateway:latest', status: 'passed', cloud: 'AWS', instance: 't4g.medium', duration: '2m 34s', compatibility: 98, timestamp: '2 min ago' },
  { id: '2', name: 'legacy-worker:v2.1', status: 'failed', cloud: 'AWS', instance: 't4g.large', duration: '5m 12s', compatibility: 45, timestamp: '15 min ago' },
  { id: '3', name: 'data-processor:arm', status: 'warning', cloud: 'Azure', instance: 'D2ps_v5', duration: '3m 45s', compatibility: 87, timestamp: '1 hour ago' },
  { id: '4', name: 'nginx-alpine:stable', status: 'passed', cloud: 'Oracle', instance: 'VM.Standard.A1.Flex', duration: '1m 20s', compatibility: 100, timestamp: '2 hours ago' },
  { id: '5', name: 'redis:7-alpine', status: 'running', cloud: 'AWS', instance: 't4g.small', duration: '—', compatibility: 0, timestamp: 'Just now' },
]

const severityData = [
  { label: 'Compatible', count: 24, color: 'bg-emerald-500', width: '60%' },
  { label: 'Emulation Possible', count: 8, color: 'bg-amber-500', width: '20%' },
  { label: 'Requires Rebuild', count: 5, color: 'bg-orange-500', width: '12%' },
  { label: 'Incompatible', count: 3, color: 'bg-red-500', width: '8%' },
]

export default function DashboardPage() {
  const [isLoading, setIsLoading] = useState(true)
  const [tests, setTests] = useState<TestResult[]>([])
  const [selectedCloud, setSelectedCloud] = useState('All')
  const [searchQuery, setSearchQuery] = useState('')

  useEffect(() => {
    // Check auth
    const auth = localStorage.getItem('armprobe_auth')
    if (!auth) {
      window.location.href = '/auth'
      return
    }

    // Simulate data loading
    const timer = setTimeout(() => {
      setTests(mockTests)
      setIsLoading(false)
    }, 1000)

    return () => clearTimeout(timer)
  }, [])

  const filteredTests = tests.filter(test => {
    const matchesCloud = selectedCloud === 'All' || test.cloud === selectedCloud
    const matchesSearch = test.name.toLowerCase().includes(searchQuery.toLowerCase())
    return matchesCloud && matchesSearch
  })

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'passed':
        return <CheckCircle2 className="w-5 h-5 text-emerald-500" />
      case 'failed':
        return <XCircle className="w-5 h-5 text-red-500" />
      case 'warning':
        return <AlertTriangle className="w-5 h-5 text-amber-500" />
      case 'running':
        return <Loader2 className="w-5 h-5 text-blue-500 animate-spin" />
      default:
        return null
    }
  }

  const getStatusBadge = (status: string) => {
    const styles = {
      passed: 'bg-emerald-100 text-emerald-800',
      failed: 'bg-red-100 text-red-800',
      warning: 'bg-amber-100 text-amber-800',
      running: 'bg-blue-100 text-blue-800',
    }
    return `inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${styles[status as keyof typeof styles]}`
  }

  if (isLoading) {
    return (
      <div className="flex min-h-screen">
        <DashboardSidebar />
        <div className="flex-1 flex items-center justify-center">
          <div className="flex flex-col items-center gap-4">
            <Loader2 className="w-8 h-8 text-emerald-500 animate-spin" />
            <p className="text-gray-600">Loading dashboard...</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen bg-gray-50">
      <DashboardSidebar />
      
      <main className="flex-1 overflow-y-auto">
        {/* Header */}
        <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
          <div className="px-8 py-4">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Migration Readiness Dashboard</h1>
                <p className="text-gray-600 mt-1">Track your ARM64 compatibility and cost savings</p>
              </div>
              <div className="flex items-center gap-3">
                <button className="btn-secondary">
                  <Download className="w-4 h-4" />
                  Export Report
                </button>
                <button className="btn-primary">
                  <Plus className="w-4 h-4" />
                  New Test
                </button>
              </div>
            </div>
          </div>
        </header>

        <div className="p-8">
          {/* Stats Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            {[
              { 
                label: 'Compatibility Rate', 
                value: '87%', 
                change: '+12%', 
                trend: 'up',
                icon: CheckCircle2,
                color: 'text-emerald-600',
                bg: 'bg-emerald-50'
              },
              { 
                label: 'Monthly Savings', 
                value: '$12,450', 
                change: 'Projected', 
                trend: 'neutral',
                icon: TrendingDown,
                color: 'text-emerald-600',
                bg: 'bg-emerald-50'
              },
              { 
                label: 'Tests Run', 
                value: '40', 
                change: '+8', 
                trend: 'up',
                icon: Activity,
                color: 'text-blue-600',
                bg: 'bg-blue-50'
              },
              { 
                label: 'Blocking Issues', 
                value: '3', 
                change: '-2', 
                trend: 'down',
                icon: AlertTriangle,
                color: 'text-red-600',
                bg: 'bg-red-50'
              },
            ].map((stat) => (
              <div key={stat.label} className="card p-6">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">{stat.label}</p>
                    <p className="text-2xl font-bold text-gray-900 mt-2">{stat.value}</p>
                    <p className={`text-sm mt-1 ${stat.trend === 'up' ? 'text-emerald-600' : stat.trend === 'down' ? 'text-emerald-600' : 'text-gray-500'}`}>
                      {stat.change} {stat.trend === 'up' ? '↑' : stat.trend === 'down' ? '↓' : ''}
                    </p>
                  </div>
                  <div className={`w-10 h-10 rounded-lg ${stat.bg} flex items-center justify-center`}>
                    <stat.icon className={`w-5 h-5 ${stat.color}`} />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="grid lg:grid-cols-3 gap-8">
            {/* Main Content - Test Results */}
            <div className="lg:col-span-2 space-y-6">
              {/* Recent Tests */}
              <div className="card">
                <div className="p-6 border-b border-gray-200">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <h2 className="text-lg font-semibold text-gray-900">Recent Tests</h2>
                    <div className="flex items-center gap-3">
                      <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <input
                          type="text"
                          placeholder="Search tests..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="pl-9 pr-4 py-2 text-sm border border-gray-300 rounded-lg focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none"
                        />
                      </div>
                      <select
                        value={selectedCloud}
                        onChange={(e) => setSelectedCloud(e.target.value)}
                        className="px-3 py-2 text-sm border border-gray-300 rounded-lg focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none"
                      >
                        <option value="All">All Clouds</option>
                        <option value="AWS">AWS</option>
                        <option value="Azure">Azure</option>
                        <option value="Oracle">Oracle</option>
                      </select>
                    </div>
                  </div>
                </div>
                
                <div className="divide-y divide-gray-200">
                  {filteredTests.length === 0 ? (
                    <div className="p-12 text-center">
                      <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                        <Search className="w-8 h-8 text-gray-400" />
                      </div>
                      <h3 className="text-lg font-medium text-gray-900 mb-1">No tests found</h3>
                      <p className="text-gray-500 mb-4">Get started by running your first compatibility test</p>
                      <button className="btn-primary">
                        <Play className="w-4 h-4" />
                        Run Test
                      </button>
                    </div>
                  ) : (
                    filteredTests.map((test) => (
                      <div key={test.id} className="p-4 hover:bg-gray-50 transition-colors flex items-center justify-between group">
                        <div className="flex items-center gap-4">
                          {getStatusIcon(test.status)}
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-gray-900">{test.name}</span>
                              <span className={getStatusBadge(test.status)}>
                                {test.status.charAt(0).toUpperCase() + test.status.slice(1)}
                              </span>
                            </div>
                            <div className="flex items-center gap-3 mt-1 text-sm text-gray-500">
                              <span className="flex items-center gap-1">
                                <Server className="w-3 h-3" />
                                {test.cloud} • {test.instance}
                              </span>
                              <span>•</span>
                              <span className="flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                {test.duration}
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-6">
                          <div className="text-right">
                            <div className="text-sm font-medium text-gray-900">{test.compatibility}%</div>
                            <div className="text-xs text-gray-500">Compatible</div>
                          </div>
                          <button className="p-2 hover:bg-gray-100 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity">
                            <ChevronRight className="w-4 h-4 text-gray-400" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
                
                {filteredTests.length > 0 && (
                  <div className="p-4 border-t border-gray-200">
                    <button className="text-sm text-emerald-600 hover:text-emerald-700 font-medium">
                      View all tests →
                    </button>
                  </div>
                )}
              </div>

              {/* Compatibility Matrix */}
              <div className="card p-6">
                <h2 className="text-lg font-semibold text-gray-900 mb-6">Compatibility Severity Matrix</h2>
                <div className="space-y-4">
                  {severityData.map((item) => (
                    <div key={item.label}>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-medium text-gray-700">{item.label}</span>
                        <span className="text-sm text-gray-900 font-semibold">{item.count} services</span>
                      </div>
                      <div className="w-full bg-gray-100 rounded-full h-2">
                        <div 
                          className={`${item.color} h-2 rounded-full transition-all duration-500`}
                          style={{ width: item.width }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-6 p-4 bg-gray-50 rounded-lg">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
                    <div>
                      <h4 className="text-sm font-medium text-gray-900">Migration Recommendation</h4>
                      <p className="text-sm text-gray-600 mt-1">
                        3 services require attention before migration. Focus on the legacy-worker compatibility issues first.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Sidebar Widgets */}
            <div className="space-y-6">
              {/* TCO Calculator Mini */}
              <div className="card p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Cost Comparison</h3>
                <div className="space-y-4">
                  <div className="p-4 bg-red-50 rounded-lg border border-red-100">
                    <div className="text-sm text-red-600 font-medium mb-1">Current x86 Costs</div>
                    <div className="text-2xl font-bold text-red-700">$24,800/mo</div>
                    <div className="text-xs text-red-600 mt-1">m5.large instances</div>
                  </div>
                  <div className="flex justify-center">
                    <TrendingDown className="w-6 h-6 text-emerald-500" />
                  </div>
                  <div className="p-4 bg-emerald-50 rounded-lg border border-emerald-100">
                    <div className="text-sm text-emerald-600 font-medium mb-1">Projected ARM64 Costs</div>
                    <div className="text-2xl font-bold text-emerald-700">$12,350/mo</div>
                    <div className="text-xs text-emerald-600 mt-1">t4g.large instances</div>
                  </div>
                  <div className="pt-4 border-t border-gray-200">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-600">Annual Savings</span>
                      <span className="text-lg font-bold text-emerald-600">$149,400</span>
                    </div>
                    <div className="text-xs text-gray-500 mt-1">50.2% cost reduction</div>
                  </div>
                </div>
                <button className="w-full mt-4 py-2 text-sm font-medium text-emerald-600 hover:text-emerald-700 border border-emerald-200 rounded-lg hover:bg-emerald-50 transition-colors">
                  Open Full Calculator
                </button>
              </div>

              {/* CI/CD Status */}
              <div className="card p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">CI/CD Integration</h3>
                <div className="space-y-3">
                  {[
                    { name: 'GitHub Actions', status: 'connected', icon: 'GH' },
                    { name: 'GitLab CI', status: 'disconnected', icon: 'GL' },
                    { name: 'CircleCI', status: 'connected', icon: 'CC' },
                  ].map((integration) => (
                    <div key={integration.name} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-gray-200 rounded-lg flex items-center justify-center text-xs font-bold text-gray-600">
                          {integration.icon}
                        </div>
                        <span className="text-sm font-medium text-gray-900">{integration.name}</span>
                      </div>
                      <span className={`text-xs px-2 py-1 rounded-full ${integration.status === 'connected' ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-200 text-gray-600'}`}>
                        {integration.status}
                      </span>
                    </div>
                  ))}
                </div>
                <button className="w-full mt-4 py-2 text-sm font-medium text-gray-700 hover:text-gray-900 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors">
                  Manage Integrations
                </button>
              </div>

              {/* Quick Actions */}
              <div className="card p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h3>
                <div className="space-y-2">
                  <button className="w-full flex items-center gap-3 p-3 text-left hover:bg-gray-50 rounded-lg transition-colors group">
                    <div className="w-8 h-8 bg-emerald-100 rounded-lg flex items-center justify-center group-hover:bg-emerald-200 transition-colors">
                      <Play className="w-4 h-4 text-emerald-600" />
                    </div>
                    <div>
                      <div className="text-sm font-medium text-gray-900">Run New Test</div>
                      <div className="text-xs text-gray-500">Test a container image</div>
                    </div>
                  </button>
                  <button className="w-full flex items-center gap-3 p-3 text-left hover:bg-gray-50 rounded-lg transition-colors group">
                    <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center group-hover:bg-blue-200 transition-colors">
                      <Server className="w-4 h-4 text-blue-600" />
                    </div>
                    <div>
                      <div className="text-sm font-medium text-gray-900">Manage Instances</div>
                      <div className="text-xs text-gray-500">Configure test runners</div>
                    </div>
                  </button>
                  <button className="w-full flex items-center gap-3 p-3 text-left hover:bg-gray-50 rounded-lg transition-colors group">
                    <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center group-hover:bg-purple-200 transition-colors">
                      <Download className="w-4 h-4 text-purple-600" />
                    </div>
                    <div>
                      <div className="text-sm font-medium text-gray-900">Export Report</div>
                      <div className="text-xs text-gray-500">Download PDF/CSV</div>
                    </div>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
