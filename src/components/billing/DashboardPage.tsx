'use client'

import { useEffect, useState } from 'react'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { formatRupiah, formatDate } from '@/lib/format'
import { useAppStore } from '@/store/app'
import { DollarSign, Users, Ticket, Wifi, TrendingUp, Activity, ShieldAlert, Ban } from 'lucide-react'
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
} from 'recharts'

// ─── Types ───────────────────────────────────────────────────────────────────

interface Transaction {
  id: string
  type: string
  amount: number
  status: string
  notes: string | null
  createdAt: string
  plan?: { name: string } | null
  customer?: { name: string } | null
}

interface PlanCount {
  id: string
  name: string
  type: string
  price: number
  _count: { vouchers: number; pppoeUsers: number }
}

interface ChartPoint {
  date: string
  revenue: number
}

interface TypeBreakdown {
  type: string
  _count: { id: number }
  _sum: { amount: number }
}

interface DashboardData {
  totalPlans: number
  totalVouchers: number
  availableVouchers: number
  usedVouchers: number
  totalPPPoEUsers: number
  activePPPoEUsers: number
  totalCustomers: number
  totalTransactions: number
  totalRevenue: number
  recentTransactions: Transaction[]
  vouchersByPlan: PlanCount[]
  chartData: ChartPoint[]
  typeBreakdown: TypeBreakdown[]
  isolatedCount: number
  pendingIsolirCount: number
  isolatedCustomers: number
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function statusBadge(status: string) {
  switch (status) {
    case 'SUCCESS':
      return <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100 border-emerald-200">Berhasil</Badge>
    case 'FAILED':
      return <Badge className="bg-red-100 text-red-700 hover:bg-red-100 border-red-200">Gagal</Badge>
    case 'REFUNDED':
      return <Badge className="bg-amber-100 text-amber-700 hover:bg-amber-100 border-amber-200">Refund</Badge>
    default:
      return <Badge variant="secondary">{status}</Badge>
  }
}

function typeLabel(type: string) {
  const map: Record<string, string> = {
    VOUCHER_PURCHASE: 'Voucher',
    PPPOE_SUBSCRIPTION: 'PPPoE',
    TOPUP: 'Top Up',
  }
  return map[type] ?? type
}

// ─── Custom Tooltip ──────────────────────────────────────────────────────────

function RevenueTooltip({ active, payload, label }: { active?: boolean; payload?: Array<{ value: number }>; label?: string }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-lg border border-border bg-background px-3 py-2 shadow-md text-sm">
      <p className="text-muted-foreground mb-1">{label}</p>
      <p className="font-semibold text-emerald-600">{formatRupiah(payload[0].value)}</p>
    </div>
  )
}

// ─── Skeleton Loaders ────────────────────────────────────────────────────────

function StatCardSkeleton() {
  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-8 w-32" />
            <Skeleton className="h-3 w-20" />
          </div>
          <Skeleton className="h-12 w-12 rounded-lg" />
        </div>
      </CardContent>
    </Card>
  )
}

function ChartSkeleton() {
  return (
    <Card>
      <CardHeader>
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-4 w-56" />
      </CardHeader>
      <CardContent>
        <Skeleton className="h-[300px] w-full rounded-lg" />
      </CardContent>
    </Card>
  )
}

function TableSkeleton() {
  return (
    <Card>
      <CardHeader>
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-4 w-36" />
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-5 w-16 rounded-full" />
              <Skeleton className="h-4 flex-1" />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function fetchDashboard() {
      try {
        setLoading(true)
        setError(null)
        const res = await fetch('/api/dashboard')
        if (!res.ok) throw new Error('Gagal memuat data dashboard')
        const json = await res.json()
        setData(json)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Terjadi kesalahan')
      } finally {
        setLoading(false)
      }
    }
    fetchDashboard()
  }, [])

  // ── Error State ──────────────────────────────────────────────────────────

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 text-center px-4">
        <div className="rounded-full bg-red-100 p-4">
          <Activity className="h-8 w-8 text-red-500" />
        </div>
        <h2 className="text-lg font-semibold text-foreground">Gagal Memuat Dashboard</h2>
        <p className="text-sm text-muted-foreground max-w-md">{error}</p>
        <button
          onClick={() => window.location.reload()}
          className="mt-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 transition-colors"
        >
          Coba Lagi
        </button>
      </div>
    )
  }

  // ── Loading State ────────────────────────────────────────────────────────

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCardSkeleton />
          <StatCardSkeleton />
          <StatCardSkeleton />
          <StatCardSkeleton />
        </div>
        <ChartSkeleton />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <TableSkeleton />
          <ChartSkeleton />
        </div>
      </div>
    )
  }

  // ── Prepare plan distribution data ───────────────────────────────────────

  const planDistribution = data.vouchersByPlan.map((p) => ({
    name: p.name,
    Voucher: p._count.vouchers,
    'Pengguna PPPoE': p._count.pppoeUsers,
  }))

  const shortChartData = data.chartData.map((d) => ({
    ...d,
    date: d.date.slice(5), // "2025-01-15" → "01-15"
  }))

  const recentFive = data.recentTransactions.slice(0, 5)

  // ── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      {/* ── Page Header ──────────────────────────────────────────────────── */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Dashboard</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Ringkasan data sistem billing ISP Anda
        </p>
      </div>

      {/* ── Isolir Warning Banner ──────────────────────────────────────── */}
      {(data.pendingIsolirCount > 0 || data.isolatedCount > 0) && (
        <div
          className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-5 py-4 cursor-pointer hover:bg-red-100/60 transition-colors"
          onClick={() => useAppStore.getState().setActivePage('isolir')}
        >
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-red-100 shrink-0">
              <ShieldAlert className="h-5 w-5 text-red-600" />
            </div>
            <div>
              <p className="text-sm font-semibold text-red-800">
                {data.pendingIsolirCount > 0
                  ? `${data.pendingIsolirCount} user PPPoE sudah expired dan perlu di-isolir!`
                  : `${data.isolatedCount} user sedang dalam status isolir`
                }
              </p>
              <p className="text-xs text-red-600 mt-0.5">
                {data.pendingIsolirCount > 0
                  ? 'Klik untuk menjalankan auto isolir atau kelola manual'
                  : `${data.isolatedCustomers} pelanggan terdampak isolir`
                }
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {data.pendingIsolirCount > 0 && (
              <Badge className="bg-red-600 text-white hover:bg-red-600 border-red-600">
                {data.pendingIsolirCount} Pending
              </Badge>
            )}
            {data.isolatedCount > 0 && (
              <Badge className="bg-amber-600 text-white hover:bg-amber-600 border-amber-600">
                {data.isolatedCount} Isolated
              </Badge>
            )}
          </div>
        </div>
      )}

      {/* ── Stats Cards ──────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Pendapatan */}
        <Card className="border-l-4 border-l-emerald-500">
          <CardContent className="p-4 sm:p-6">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <p className="text-xs sm:text-sm font-medium text-muted-foreground">
                  Total Pendapatan
                </p>
                <p className="text-xl sm:text-2xl font-bold text-emerald-600">
                  {formatRupiah(data.totalRevenue)}
                </p>
                <p className="text-xs text-muted-foreground flex items-center gap-1">
                  <TrendingUp className="h-3 w-3 text-emerald-500" />
                  {data.totalTransactions} transaksi berhasil
                </p>
              </div>
              <div className="rounded-lg bg-emerald-100 p-2.5 sm:p-3">
                <DollarSign className="h-5 w-5 sm:h-6 sm:w-6 text-emerald-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Total Pelanggan */}
        <Card className="border-l-4 border-l-emerald-500">
          <CardContent className="p-4 sm:p-6">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <p className="text-xs sm:text-sm font-medium text-muted-foreground">
                  Total Pelanggan
                </p>
                <p className="text-xl sm:text-2xl font-bold text-foreground">
                  {data.totalCustomers}
                </p>
                <p className="text-xs text-muted-foreground">
                  {data.totalPlans} paket aktif
                </p>
              </div>
              <div className="rounded-lg bg-emerald-100 p-2.5 sm:p-3">
                <Users className="h-5 w-5 sm:h-6 sm:w-6 text-emerald-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Voucher Tersedia */}
        <Card className="border-l-4 border-l-amber-500">
          <CardContent className="p-4 sm:p-6">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <p className="text-xs sm:text-sm font-medium text-muted-foreground">
                  Voucher Tersedia
                </p>
                <p className="text-xl sm:text-2xl font-bold text-foreground">
                  {data.availableVouchers}
                  <span className="text-sm font-normal text-muted-foreground"> / {data.totalVouchers}</span>
                </p>
                <p className="text-xs text-muted-foreground">
                  {data.totalVouchers > 0
                    ? `${Math.round((data.availableVouchers / data.totalVouchers) * 100)}% tersedia`
                    : 'Belum ada voucher'}
                </p>
              </div>
              <div className="rounded-lg bg-amber-100 p-2.5 sm:p-3">
                <Ticket className="h-5 w-5 sm:h-6 sm:w-6 text-amber-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Pengguna Aktif */}
        <Card className="border-l-4 border-l-blue-500">
          <CardContent className="p-4 sm:p-6">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <p className="text-xs sm:text-sm font-medium text-muted-foreground">
                  Pengguna Aktif
                </p>
                <p className="text-xl sm:text-2xl font-bold text-foreground">
                  {data.activePPPoEUsers}
                  <span className="text-sm font-normal text-muted-foreground"> / {data.totalPPPoEUsers}</span>
                </p>
                <p className="text-xs text-muted-foreground">
                  {data.totalPPPoEUsers > 0
                    ? `${Math.round((data.activePPPoEUsers / data.totalPPPoEUsers) * 100)}% online`
                    : 'Belum ada pengguna PPPoE'}
                </p>
              </div>
              <div className="rounded-lg bg-blue-100 p-2.5 sm:p-3">
                <Wifi className="h-5 w-5 sm:h-6 sm:w-6 text-blue-600" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ── Revenue Chart ────────────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg font-semibold flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-emerald-500" />
            Pendapatan
          </CardTitle>
          <CardDescription>Pendapatan 30 hari terakhir</CardDescription>
        </CardHeader>
        <CardContent>
          {shortChartData.length === 0 ? (
            <div className="flex items-center justify-center h-[300px] text-muted-foreground text-sm">
              Belum ada data pendapatan
            </div>
          ) : (
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={shortChartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
                    axisLine={{ stroke: 'hsl(var(--border))' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(value: number) => {
                      if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}jt`
                      if (value >= 1_000) return `${(value / 1_000).toFixed(0)}rb`
                      return String(value)
                    }}
                  />
                  <Tooltip content={<RevenueTooltip />} />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="#10b981"
                    strokeWidth={2}
                    fill="url(#revenueGradient)"
                    dot={false}
                    activeDot={{ r: 5, fill: '#10b981', stroke: '#fff', strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── Bottom Row: Transactions + Plan Distribution ─────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Transactions */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg font-semibold flex items-center gap-2">
              <Activity className="h-5 w-5 text-emerald-500" />
              Transaksi Terbaru
            </CardTitle>
            <CardDescription>5 transaksi terakhir</CardDescription>
          </CardHeader>
          <CardContent className="px-2 sm:px-6">
            {recentFive.length === 0 ? (
              <div className="flex items-center justify-center h-40 text-muted-foreground text-sm">
                Belum ada transaksi
              </div>
            ) : (
              <div className="max-h-96 overflow-y-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs">Tanggal</TableHead>
                      <TableHead className="text-xs">Tipe</TableHead>
                      <TableHead className="text-xs text-right">Jumlah</TableHead>
                      <TableHead className="text-xs text-center">Status</TableHead>
                      <TableHead className="text-xs">Catatan</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recentFive.map((tx) => (
                      <TableRow key={tx.id}>
                        <TableCell className="text-xs whitespace-nowrap py-3">
                          {formatDate(tx.createdAt)}
                        </TableCell>
                        <TableCell className="text-xs whitespace-nowrap py-3">
                          <Badge variant="outline" className="font-normal text-xs">
                            {typeLabel(tx.type)}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-right whitespace-nowrap font-medium py-3">
                          {formatRupiah(tx.amount)}
                        </TableCell>
                        <TableCell className="text-xs text-center py-3">
                          {statusBadge(tx.status)}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground max-w-[140px] truncate py-3">
                          {tx.notes || tx.customer?.name || tx.plan?.name || '-'}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Plan Distribution */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg font-semibold flex items-center gap-2">
              <Users className="h-5 w-5 text-emerald-500" />
              Distribusi Paket
            </CardTitle>
            <CardDescription>Voucher & pengguna PPPoE per paket</CardDescription>
          </CardHeader>
          <CardContent>
            {planDistribution.length === 0 ? (
              <div className="flex items-center justify-center h-[300px] text-muted-foreground text-sm">
                Belum ada data paket
              </div>
            ) : (
              <div className="h-[300px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={planDistribution} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
                      axisLine={{ stroke: 'hsl(var(--border))' }}
                      tickLine={false}
                      interval={0}
                      angle={-20}
                      textAnchor="end"
                      height={60}
                    />
                    <YAxis
                      tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
                      axisLine={false}
                      tickLine={false}
                      allowDecimals={false}
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '0.5rem',
                        border: '1px solid hsl(var(--border))',
                        backgroundColor: 'hsl(var(--background))',
                        fontSize: '0.875rem',
                      }}
                    />
                    <Bar
                      dataKey="Voucher"
                      fill="#f59e0b"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={40}
                    />
                    <Bar
                      dataKey="Pengguna PPPoE"
                      fill="#10b981"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={40}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}