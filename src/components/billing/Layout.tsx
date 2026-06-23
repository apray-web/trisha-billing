'use client'

import { useCallback } from 'react'
import type { ReactNode } from 'react'
import { Menu, LogOut } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useAppStore } from '@/store/app'
import { Sidebar } from './Sidebar'

interface LayoutProps {
  children: ReactNode
}

export function Layout({ children }: LayoutProps) {
  const { setSidebarOpen, activePage, admin, setIsAuthenticated, setAdmin } = useAppStore()

  const pageTitle: Record<string, string> = {
    dashboard: 'Dashboard',
    plans: 'Paket / Plans',
    vouchers: 'Voucher Hotspot',
    pppoe: 'PPPoE User',
    customers: 'Pelanggan / Customers',
    transactions: 'Transaksi',
    reports: 'Laporan / Reports',
    admins: 'Manajemen Admin',
    radius: 'RADIUS Config',
    mikrotik: 'MikroTik Config',
  }

  const handleLogout = useCallback(async () => {
    try {
      await fetch('/api/auth', { method: 'DELETE' })
    } catch {
      // Ignore network errors — clear local state regardless
    }
    setIsAuthenticated(false)
    setAdmin(null)
  }, [setIsAuthenticated, setAdmin])

  return (
    <div className="min-h-screen bg-slate-50">
      <Sidebar />

      {/* Main content area — offset for desktop sidebar */}
      <div className="lg:pl-64">
        {/* Top bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-white px-4 lg:px-6">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open sidebar"
            >
              <Menu className="size-5" />
            </Button>

            <h2 className="text-base font-semibold text-slate-800">
              {pageTitle[activePage] ?? 'Dashboard'}
            </h2>
          </div>
          <div className="flex items-center gap-3">
            {/* MikroTik status indicator */}
            <div className="hidden items-center gap-2 text-xs text-slate-500 sm:flex">
              <span className="size-2 rounded-full bg-emerald-500" />
              <span>MikroTik</span>
            </div>
            {/* Admin info */}
            <div className="hidden items-center gap-2 text-sm sm:flex">
              <span className="text-slate-500">{admin?.fullName || 'Admin'}</span>
              <Badge variant="secondary" className="text-[10px]">
                {admin?.role || 'admin'}
              </Badge>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={handleLogout}
              title="Keluar"
              aria-label="Keluar"
            >
              <LogOut className="size-4" />
            </Button>
          </div>
        </header>

        {/* Page content */}
        <main className="p-4 lg:p-6">{children}</main>
      </div>
    </div>
  )
}