'use client'

import { useEffect, useState } from 'react'
import { useAppStore } from '@/store/app'
import { Layout } from '@/components/billing/Layout'
import LoginPage from '@/components/billing/LoginPage'
import DashboardPage from '@/components/billing/DashboardPage'
import PlansPage from '@/components/billing/PlansPage'
import VouchersPage from '@/components/billing/VouchersPage'
import PPPoEPage from '@/components/billing/PPPoEPage'
import CustomersPage from '@/components/billing/CustomersPage'
import TransactionsPage from '@/components/billing/TransactionsPage'
import ReportsPage from '@/components/billing/ReportsPage'
import IsolirPage from '@/components/billing/IsolirPage'
import AdminsPage from '@/components/billing/AdminsPage'
import RadiusPage from '@/components/billing/RadiusPage'
import type { PageType } from '@/store/app'

function PageContent({ page }: { page: PageType }) {
  switch (page) {
    case 'dashboard':
      return <DashboardPage />
    case 'plans':
      return <PlansPage />
    case 'vouchers':
      return <VouchersPage />
    case 'pppoe':
      return <PPPoEPage />
    case 'customers':
      return <CustomersPage />
    case 'transactions':
      return <TransactionsPage />
    case 'reports':
      return <ReportsPage />
    case 'isolir':
      return <IsolirPage />
    case 'admins':
      return <AdminsPage />
    case 'radius':
      return <RadiusPage />
    default:
      return <DashboardPage />
  }
}

export default function Home() {
  const activePage = useAppStore((s) => s.activePage)
  const isAuthenticated = useAppStore((s) => s.isAuthenticated)
  const { setIsAuthenticated, setAdmin } = useAppStore()
  const [checking, setChecking] = useState(true)

  useEffect(() => {
    fetch('/api/auth/session')
      .then((res) => res.json())
      .then((data) => {
        if (data.authenticated && data.admin) {
          setIsAuthenticated(true)
          setAdmin(data.admin)
        }
      })
      .catch(() => {})
      .finally(() => setChecking(false))
  }, [setIsAuthenticated, setAdmin])

  useEffect(() => {
    if (!isAuthenticated) return
    fetch('/api/dashboard')
      .then((res) => res.json())
      .then((data) => {
        if (data.totalPlans === 0) {
          fetch('/api/seed', { method: 'POST' })
            .then(() => window.location.reload())
        }
      })
      .catch(() => {})
  }, [isAuthenticated])

  // Auto-isolir: check every 5 minutes and auto-isolate expired users
  useEffect(() => {
    if (!isAuthenticated) return

    // Run immediately on first load
    fetch('/api/isolir', { method: 'POST' }).catch(() => {})

    // Then every 5 minutes
    const interval = setInterval(() => {
      fetch('/api/isolir', { method: 'POST' }).catch(() => {})
    }, 5 * 60 * 1000)

    return () => clearInterval(interval)
  }, [isAuthenticated])

  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="size-8 animate-spin rounded-full border-4 border-slate-200 border-t-emerald-600" />
          <p className="text-sm text-slate-500">Memeriksa sesi...</p>
        </div>
      </div>
    )
  }

  if (!isAuthenticated) {
    return <LoginPage />
  }

  return (
    <Layout>
      <PageContent page={activePage} />
    </Layout>
  )
}