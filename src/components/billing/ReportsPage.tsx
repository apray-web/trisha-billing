'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  DollarSign,
  TrendingUp,
  Ticket,
  Wifi,
  Calendar,
  BarChart3,
  Receipt,
  Users,
  Activity,
  UserCheck,
  UserX,
  CheckCircle,
  Clock,
  XCircle,
} from 'lucide-react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
  AreaChart,
  Area,
} from 'recharts'
import { formatRupiah, formatDate } from '@/lib/format'

// ─── Types ────────────────────────────────────────────────────────────────────

interface Transaction {
  id: string
  type: string
  amount: number
  status: string
  createdAt: string
  plan?: { id: string; name: string } | null
}

interface Voucher {
  id: string
  status: string
  createdAt: string
  plan?: { id: string; name: string; price: number } | null
}

interface PPPoEUser {
  id: string
  status: string
  createdAt: string
  plan?: { id: string; name: string } | null
}

interface Customer {
  id: string
  name: string
  createdAt: string
  _count?: { pppoeUsers: number; transactions: number }
}

// ─── Chart Colors ──────────────────────────────────────────────────────────────

const COLORS = {
  emerald: '#10b981',
  amber: '#f59e0b',
  rose: '#f43f5e',
  sky: '#0ea5e9',
}

const PIE_COLORS = [COLORS.emerald, COLORS.amber, COLORS.rose, COLORS.sky]

const CHART_STYLES = {
  areaGradientId: 'revenueGradient',
}

// ─── Helper Components ────────────────────────────────────────────────────────

function StatCard({
  icon: Icon,
  label,
  value,
  color,
  subtext,
  loading,
}: {
  icon: React.ElementType
  label: string
  value: string | number
  color: string
  subtext?: string
  loading?: boolean
}) {
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-sm font-medium text-muted-foreground">{label}</p>
            {loading ? (
              <Skeleton className="h-7 w-24" />
            ) : (
              <p className="text-2xl font-bold tabular-nums">{value}</p>
            )}
            {subtext && (
              <p className="text-xs text-muted-foreground">{subtext}</p>
            )}
          </div>
          <div
            className="rounded-xl p-3"
            style={{ backgroundColor: `${color}15` }}
          >
            <Icon className="h-5 w-5" style={{ color }} />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function ChartCard({
  title,
  description,
  children,
  loading,
}: {
  title: string
  description?: string
  children: React.ReactNode
  loading?: boolean
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base font-semibold">{title}</CardTitle>
        {description && (
          <CardDescription>{description}</CardDescription>
        )}
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex h-[300px] items-center justify-center">
            <Skeleton className="h-full w-full rounded-lg" />
          </div>
        ) : (
          children
        )}
      </CardContent>
    </Card>
  )
}

// ─── Group Helpers ────────────────────────────────────────────────────────────

function groupByDate<T extends { createdAt: string }>(items: T[]): { date: string; count: number }[] {
  const grouped: Record<string, number> = {}
  items.forEach((item) => {
    const d = new Date(item.createdAt)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    grouped[key] = (grouped[key] || 0) + 1
  })
  return Object.entries(grouped)
    .map(([date, count]) => ({ date, count }))
    .sort((a, b) => a.date.localeCompare(b.date))
}

function sumByDate<T extends { createdAt: string; amount: number }>(
  items: T[]
): { date: string; total: number }[] {
  const grouped: Record<string, number> = {}
  items.forEach((item) => {
    const d = new Date(item.createdAt)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    grouped[key] = (grouped[key] || 0) + item.amount
  })
  return Object.entries(grouped)
    .map(([date, total]) => ({ date, total }))
    .sort((a, b) => a.date.localeCompare(b.date))
}

function groupByField<T>(items: T[], key: keyof T): { name: string; value: number }[] {
  const grouped: Record<string, number> = {}
  items.forEach((item) => {
    const val = String(item[key] || 'Lainnya')
    grouped[val] = (grouped[val] || 0) + 1
  })
  return Object.entries(grouped).map(([name, value]) => ({ name, value }))
}

function shortenDate(dateStr: string): string {
  const d = new Date(dateStr)
  return `${d.getDate()}/${d.getMonth() + 1}`
}

// ─── Custom Tooltip ────────────────────────────────────────────────────────────

function RevenueTooltip({ active, payload, label }: { active?: boolean; payload?: Array<{ value: number; color: string }>; label?: string }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-lg border bg-background px-3 py-2 text-sm shadow-md">
      <p className="font-medium">{label}</p>
      <p style={{ color: payload[0].color }} className="font-semibold">
        {formatRupiah(payload[0].value)}
      </p>
    </div>
  )
}

function CountTooltip({ active, payload, label }: { active?: boolean; payload?: Array<{ value: number }>; label?: string }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-lg border bg-background px-3 py-2 text-sm shadow-md">
      <p className="font-medium">{label}</p>
      <p className="font-semibold">{payload[0].value}</p>
    </div>
  )
}

// ─── Pendapatan Tab ────────────────────────────────────────────────────────────

function PendapatanTab() {
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function fetch() {
      try {
        const res = await fetch('/api/transactions?limit=1000')
        const json = await res.json()
        setTransactions(json.data || [])
      } catch {
        // silently handle
      } finally {
        setLoading(false)
      }
    }
    fetch()
  }, [])

  const successTx = transactions.filter((t) => t.status === 'SUCCESS')
  const totalRevenue = successTx.reduce((s, t) => s + t.amount, 0)
  const totalTransactions = successTx.length
  const avgTransaction = totalTransactions > 0 ? totalRevenue / totalTransactions : 0

  const revenueByDate = sumByDate(successTx).map((d) => ({
    ...d,
    date: shortenDate(d.date),
  }))

  const voucherRevenue = successTx
    .filter((t) => t.type === 'VOUCHER_PURCHASE')
    .reduce((s, t) => s + t.amount, 0)
  const pppoeRevenue = successTx
    .filter((t) => t.type === 'PPPOE_SUBSCRIPTION')
    .reduce((s, t) => s + t.amount, 0)
  const topupRevenue = successTx
    .filter((t) => t.type === 'TOPUP')
    .reduce((s, t) => s + t.amount, 0)

  const revenueByType = [
    { name: 'Pembelian Voucher', value: voucherRevenue },
    { name: 'Langganan PPPoE', value: pppoeRevenue },
    { name: 'Top Up', value: topupRevenue },
  ].filter((d) => d.value > 0)

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          icon={DollarSign}
          label="Total Pendapatan"
          value={formatRupiah(totalRevenue)}
          color={COLORS.emerald}
          subtext="Dari transaksi sukses"
          loading={loading}
        />
        <StatCard
          icon={Receipt}
          label="Total Transaksi"
          value={totalTransactions}
          color={COLORS.sky}
          subtext="Transaksi berhasil"
          loading={loading}
        />
        <StatCard
          icon={TrendingUp}
          label="Rata-rata per Transaksi"
          value={formatRupiah(avgTransaction)}
          color={COLORS.amber}
          subtext="Nilai rata-rata"
          loading={loading}
        />
      </div>

      {/* Revenue Chart */}
      <ChartCard
        title="Tren Pendapatan"
        description="Pendapatan harian 30 hari terakhir"
        loading={loading}
      >
        <ResponsiveContainer width="100%" height={300}>
          <AreaChart data={revenueByDate}>
            <defs>
              <linearGradient id={CHART_STYLES.areaGradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={COLORS.emerald} stopOpacity={0.3} />
                <stop offset="95%" stopColor={COLORS.emerald} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
            <XAxis
              dataKey="date"
              tick={{ fontSize: 11 }}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              tick={{ fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v: number) => `${(v / 1000).toFixed(0)}k`}
            />
            <Tooltip content={<RevenueTooltip />} />
            <Area
              type="monotone"
              dataKey="total"
              stroke={COLORS.emerald}
              strokeWidth={2}
              fill={`url(#${CHART_STYLES.areaGradientId})`}
              name="Pendapatan"
            />
          </AreaChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* Revenue by Type */}
      <ChartCard
        title="Pendapatan per Tipe"
        description="Distribusi pendapatan berdasarkan jenis transaksi"
        loading={loading}
      >
        {revenueByType.length === 0 ? (
          <div className="flex h-[200px] items-center justify-center text-muted-foreground">
            Belum ada data
          </div>
        ) : (
          <div className="flex flex-col items-center gap-4 lg:flex-row lg:items-start lg:justify-center lg:gap-8">
            <ResponsiveContainer width="100%" height={280} className="max-w-[400px]">
              <PieChart>
                <Pie
                  data={revenueByType}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={4}
                  dataKey="value"
                  nameKey="name"
                >
                  {revenueByType.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value: number) => formatRupiah(value)}
                />
                <Legend
                  verticalAlign="bottom"
                  iconType="circle"
                  iconSize={8}
                  formatter={(value: string) => (
                    <span className="text-xs text-foreground">{value}</span>
                  )}
                />
              </PieChart>
            </ResponsiveContainer>

            <div className="flex flex-col gap-3">
              {revenueByType.map((item, index) => {
                const pct =
                  totalRevenue > 0
                    ? ((item.value / totalRevenue) * 100).toFixed(1)
                    : '0'
                return (
                  <div key={item.name} className="flex items-center gap-3">
                    <div
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: PIE_COLORS[index % PIE_COLORS.length] }}
                    />
                    <div className="space-y-0.5">
                      <p className="text-sm font-medium">{item.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatRupiah(item.value)} ({pct}%)
                      </p>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </ChartCard>
    </div>
  )
}

// ─── Voucher Tab ──────────────────────────────────────────────────────────────

function VoucherTab() {
  const [vouchers, setVouchers] = useState<Voucher[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function fetch() {
      try {
        const res = await fetch('/api/vouchers?limit=1000')
        const json = await res.json()
        setVouchers(json.data || [])
      } catch {
        // silently handle
      } finally {
        setLoading(false)
      }
    }
    fetch()
  }, [])

  const total = vouchers.length
  const available = vouchers.filter((v) => v.status === 'AVAILABLE').length
  const used = vouchers.filter((v) => v.status === 'USED').length
  const expired = vouchers.filter((v) => v.status === 'EXPIRED').length

  const byPlan = groupByField(
    vouchers.map((v) => ({ ...v, planName: v.plan?.name || 'Tanpa Paket' })),
    'planName' as keyof { planName: string }
  )

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          icon={Ticket}
          label="Total Voucher"
          value={total}
          color={COLORS.sky}
          loading={loading}
        />
        <StatCard
          icon={CheckCircle}
          label="Tersedia"
          value={available}
          color={COLORS.emerald}
          subtext={`${total > 0 ? ((available / total) * 100).toFixed(0) : 0}% dari total`}
          loading={loading}
        />
        <StatCard
          icon={UserCheck}
          label="Terpakai"
          value={used}
          color={COLORS.amber}
          subtext={`${total > 0 ? ((used / total) * 100).toFixed(0) : 0}% dari total`}
          loading={loading}
        />
        <StatCard
          icon={XCircle}
          label="Expired"
          value={expired}
          color={COLORS.rose}
          subtext={`${total > 0 ? ((expired / total) * 100).toFixed(0) : 0}% dari total`}
          loading={loading}
        />
      </div>

      {/* Distribution by Plan */}
      <ChartCard
        title="Distribusi Voucher per Paket"
        description="Jumlah voucher berdasarkan paket layanan"
        loading={loading}
      >
        {byPlan.length === 0 ? (
          <div className="flex h-[200px] items-center justify-center text-muted-foreground">
            Belum ada data
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={byPlan} layout="vertical" margin={{ left: 20 }}>
              <CartesianGrid strokeDasharray="3 3" className="opacity-30" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
              <YAxis
                type="category"
                dataKey="name"
                tick={{ fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                width={120}
              />
              <Tooltip content={<CountTooltip />} />
              <Bar
                dataKey="value"
                name="Jumlah Voucher"
                radius={[0, 6, 6, 0]}
              >
                {byPlan.map((_, index) => (
                  <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </ChartCard>
    </div>
  )
}

// ─── PPPoE Tab ────────────────────────────────────────────────────────────────

function PPPoETab() {
  const [users, setUsers] = useState<PPPoEUser[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function fetch() {
      try {
        const res = await fetch('/api/pppoe?limit=1000')
        const json = await res.json()
        setUsers(json.data || [])
      } catch {
        // silently handle
      } finally {
        setLoading(false)
      }
    }
    fetch()
  }, [])

  const total = users.length
  const active = users.filter((u) => u.status === 'ACTIVE').length
  const disabled = users.filter((u) => u.status === 'DISABLED').length
  const expiredUsers = users.filter((u) => u.status === 'EXPIRED').length

  const byPlan = groupByField(
    users.map((u) => ({ ...u, planName: u.plan?.name || 'Tanpa Paket' })),
    'planName' as keyof { planName: string }
  )

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          icon={Users}
          label="Total User"
          value={total}
          color={COLORS.sky}
          loading={loading}
        />
        <StatCard
          icon={Activity}
          label="Aktif"
          value={active}
          color={COLORS.emerald}
          subtext={`${total > 0 ? ((active / total) * 100).toFixed(0) : 0}% dari total`}
          loading={loading}
        />
        <StatCard
          icon={UserX}
          label="Nonaktif"
          value={disabled}
          color={COLORS.rose}
          loading={loading}
        />
        <StatCard
          icon={Clock}
          label="Expired"
          value={expiredUsers}
          color={COLORS.amber}
          loading={loading}
        />
      </div>

      {/* Users by Plan */}
      <ChartCard
        title="User per Paket"
        description="Distribusi pengguna PPPoE berdasarkan paket"
        loading={loading}
      >
        {byPlan.length === 0 ? (
          <div className="flex h-[200px] items-center justify-center text-muted-foreground">
            Belum ada data
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={byPlan} layout="vertical" margin={{ left: 20 }}>
              <CartesianGrid strokeDasharray="3 3" className="opacity-30" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
              <YAxis
                type="category"
                dataKey="name"
                tick={{ fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                width={120}
              />
              <Tooltip content={<CountTooltip />} />
              <Bar dataKey="value" name="Jumlah User" radius={[0, 6, 6, 0]}>
                {byPlan.map((_, index) => (
                  <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </ChartCard>
    </div>
  )
}

// ─── Pelanggan Tab ────────────────────────────────────────────────────────────

function PelangganTab() {
  const [customers, setCustomers] = useState<Customer[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function fetch() {
      try {
        const res = await fetch('/api/customers?limit=1000')
        const json = await res.json()
        setCustomers(json.data || [])
      } catch {
        // silently handle
      } finally {
        setLoading(false)
      }
    }
    fetch()
  }, [])

  const total = customers.length
  const totalPppoe = customers.reduce((s, c) => s + (c._count?.pppoeUsers || 0), 0)
  const totalTx = customers.reduce((s, c) => s + (c._count?.transactions || 0), 0)

  // Recent customers (last 10)
  const recentCustomers = [...customers]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 10)

  // Group by creation month
  const byMonth = groupByDate(customers).map((d) => ({
    ...d,
    date: shortenDate(d.date),
  }))

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          icon={Users}
          label="Total Pelanggan"
          value={total}
          color={COLORS.sky}
          loading={loading}
        />
        <StatCard
          icon={Wifi}
          label="Total PPPoE"
          value={totalPppoe}
          color={COLORS.emerald}
          subtext="Akun PPPoE terdaftar"
          loading={loading}
        />
        <StatCard
          icon={Receipt}
          label="Total Transaksi"
          value={totalTx}
          color={COLORS.amber}
          subtext="Dari semua pelanggan"
          loading={loading}
        />
      </div>

      {/* Customer Growth */}
      <ChartCard
        title="Pertumbuhan Pelanggan"
        description="Jumlah pelanggan baru per hari"
        loading={loading}
      >
        {byMonth.length === 0 ? (
          <div className="flex h-[200px] items-center justify-center text-muted-foreground">
            Belum ada data
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={byMonth}>
              <defs>
                <linearGradient id="customerGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={COLORS.sky} stopOpacity={0.3} />
                  <stop offset="95%" stopColor={COLORS.sky} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 11 }}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                tick={{ fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                allowDecimals={false}
              />
              <Tooltip content={<CountTooltip />} />
              <Area
                type="monotone"
                dataKey="count"
                stroke={COLORS.sky}
                strokeWidth={2}
                fill="url(#customerGradient)"
                name="Pelanggan Baru"
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </ChartCard>

      {/* Recent Customers Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold">Pelanggan Terbaru</CardTitle>
          <CardDescription>10 pelanggan terakhir yang terdaftar</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex items-center gap-4">
                  <Skeleton className="h-8 w-8 rounded-full" />
                  <div className="flex-1 space-y-1">
                    <Skeleton className="h-4 w-[120px]" />
                    <Skeleton className="h-3 w-[80px]" />
                  </div>
                </div>
              ))}
            </div>
          ) : recentCustomers.length === 0 ? (
            <div className="flex h-32 items-center justify-center text-muted-foreground">
              Belum ada pelanggan
            </div>
          ) : (
            <div className="space-y-3">
              {recentCustomers.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center gap-3 rounded-lg border p-3 transition-colors hover:bg-muted/50"
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-sky-100 text-sm font-semibold text-sky-700">
                    {c.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="truncate text-sm font-medium">{c.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {c._count?.pppoeUsers || 0} PPPoE &middot;{' '}
                      {c._count?.transactions || 0} transaksi
                    </p>
                  </div>
                  <p className="text-xs text-muted-foreground">{formatDate(c.createdAt)}</p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

// ─── Main Reports Page ────────────────────────────────────────────────────────

export default function ReportsPage() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="rounded-lg bg-primary/10 p-2.5">
          <BarChart3 className="h-5 w-5 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Laporan</h1>
          <p className="text-sm text-muted-foreground">
            Analisis dan ringkasan data bisnis ISP Anda
          </p>
        </div>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="pendapatan" className="space-y-6">
        <TabsList className="grid w-full grid-cols-4 lg:w-auto lg:inline-grid">
          <TabsTrigger value="pendapatan" className="gap-1.5 text-xs sm:text-sm">
            <DollarSign className="h-4 w-4 hidden sm:inline-block" />
            Pendapatan
          </TabsTrigger>
          <TabsTrigger value="voucher" className="gap-1.5 text-xs sm:text-sm">
            <Ticket className="h-4 w-4 hidden sm:inline-block" />
            Voucher
          </TabsTrigger>
          <TabsTrigger value="pppoe" className="gap-1.5 text-xs sm:text-sm">
            <Wifi className="h-4 w-4 hidden sm:inline-block" />
            PPPoE
          </TabsTrigger>
          <TabsTrigger value="pelanggan" className="gap-1.5 text-xs sm:text-sm">
            <Users className="h-4 w-4 hidden sm:inline-block" />
            Pelanggan
          </TabsTrigger>
        </TabsList>

        <TabsContent value="pendapatan">
          <PendapatanTab />
        </TabsContent>
        <TabsContent value="voucher">
          <VoucherTab />
        </TabsContent>
        <TabsContent value="pppoe">
          <PPPoETab />
        </TabsContent>
        <TabsContent value="pelanggan">
          <PelangganTab />
        </TabsContent>
      </Tabs>
    </div>
  )
}
