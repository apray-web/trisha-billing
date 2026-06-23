'use client'

import {
  LayoutDashboard,
  Package,
  Ticket,
  Wifi,
  Users,
  Receipt,
  BarChart3,
  Shield,
  Radio,
  ShieldAlert,
} from 'lucide-react'
import { useAppStore, type PageType } from '@/store/app'
import { cn } from '@/lib/utils'

interface NavItem {
  key: PageType
  label: string
  icon: React.ElementType
  section?: string
}

const mainNavItems: NavItem[] = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'plans', label: 'Paket/Plans', icon: Package },
  { key: 'vouchers', label: 'Voucher Hotspot', icon: Ticket },
  { key: 'pppoe', label: 'PPPoE User', icon: Wifi },
  { key: 'customers', label: 'Pelanggan', icon: Users },
  { key: 'transactions', label: 'Transaksi', icon: Receipt },
  { key: 'reports', label: 'Laporan', icon: BarChart3 },
  { key: 'isolir', label: 'Auto Isolir', icon: ShieldAlert },
]

const systemNavItems: NavItem[] = [
  { key: 'radius', label: 'RADIUS & MikroTik', icon: Radio, section: 'Sistem' },
  { key: 'admins', label: 'Manajemen Admin', icon: Shield },
]

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { activePage, setActivePage } = useAppStore()

  const handleNavClick = (page: PageType) => {
    setActivePage(page)
    onNavigate?.()
  }

  return (
    <div className="flex h-full flex-col bg-slate-900 text-slate-100">
      {/* Header */}
      <div className="flex items-center gap-3 border-b border-slate-700/60 px-5 py-5">
        <div className="flex size-9 items-center justify-center rounded-lg bg-emerald-500/15">
          <Wifi className="size-5 text-emerald-400" />
        </div>
        <div>
          <h1 className="text-lg font-bold tracking-tight text-white">
            Trisha Multi Digital
          </h1>
          <p className="text-xs text-slate-400">ISP Billing System</p>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4">
        <ul className="flex flex-col gap-1">
          {mainNavItems.map((item) => {
            const isActive = activePage === item.key
            const Icon = item.icon
            return (
              <li key={item.key}>
                <button
                  onClick={() => handleNavClick(item.key)}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                    'hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50',
                    isActive
                      ? 'bg-emerald-600/20 text-emerald-400'
                      : 'text-slate-300 hover:text-white'
                  )}
                >
                  <Icon
                    className={cn(
                      'size-[18px] shrink-0',
                      isActive ? 'text-emerald-400' : 'text-slate-400'
                    )}
                  />
                  <span>{item.label}</span>
                  {isActive && (
                    <span className="ml-auto size-1.5 rounded-full bg-emerald-400" />
                  )}
                </button>
              </li>
            )
          })}
        </ul>

        {/* System section separator */}
        <div className="mt-4 mb-2 flex items-center gap-2 px-3">
          <div className="h-px flex-1 bg-slate-700/60" />
          <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-500">Sistem</span>
          <div className="h-px flex-1 bg-slate-700/60" />
        </div>

        <ul className="flex flex-col gap-1">
          {systemNavItems.map((item) => {
            const isActive = activePage === item.key
            const Icon = item.icon
            return (
              <li key={item.key}>
                <button
                  onClick={() => handleNavClick(item.key)}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                    'hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50',
                    isActive
                      ? 'bg-emerald-600/20 text-emerald-400'
                      : 'text-slate-300 hover:text-white'
                  )}
                >
                  <Icon
                    className={cn(
                      'size-[18px] shrink-0',
                      isActive ? 'text-emerald-400' : 'text-slate-400'
                    )}
                  />
                  <span>{item.label}</span>
                  {isActive && (
                    <span className="ml-auto size-1.5 rounded-full bg-emerald-400" />
                  )}
                </button>
              </li>
            )
          })}
        </ul>
      </nav>

      {/* Footer */}
      <div className="border-t border-slate-700/60 px-5 py-4">
        <p className="text-xs text-slate-500">Trisha Multi Digital v2.0.0</p>
      </div>
    </div>
  )
}

// Desktop sidebar (fixed)
function DesktopSidebar() {
  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 lg:block">
      <SidebarContent />
    </aside>
  )
}

// Mobile sidebar (sheet)
function MobileSidebar() {
  const { sidebarOpen, setSidebarOpen } = useAppStore()

  return (
    <div className="lg:hidden">
      <button
        className="hidden"
        onClick={() => setSidebarOpen(true)}
        aria-label="Open menu"
      />

      {sidebarOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <div
        className={cn(
          'fixed inset-y-0 left-0 z-50 w-72 transition-transform duration-300 ease-in-out lg:hidden',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <SidebarContent onNavigate={() => setSidebarOpen(false)} />
      </div>
    </div>
  )
}

export function Sidebar() {
  return (
    <>
      <DesktopSidebar />
      <MobileSidebar />
    </>
  )
}