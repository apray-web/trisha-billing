'use client'

import { useState, useEffect, useCallback } from 'react'
import {
  ShieldAlert,
  Ban,
  Play,
  RefreshCw,
  Unlock,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Search,
  UserCheck,
  Users,
  History,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog'
import { formatDate, formatRupiah } from '@/lib/format'
import { useAppStore } from '@/store/app'

// ── Types ──────────────────────────────────────────────────────────────────

interface IsolatedUser {
  id: string
  username: string
  password: string
  status: string
  isIsolated: boolean
  isolatedAt: string | null
  isolatedReason: string | null
  expiresAt: string | null
  createdAt: string
  plan: { id: string; name: string; type: string; price: number; duration: number }
  customer: { id: string; name: string } | null
  isolirLogs: IsolirLog[]
}

interface IsolirLog {
  id: string
  action: string
  reason: string | null
  triggeredBy: string
  createdAt: string
}

interface IsolirLogFull {
  id: string
  action: string
  reason: string | null
  triggeredBy: string
  createdAt: string
  pppoeUser: {
    id: string
    username: string
    plan: { name: string; price: number }
    customer: { name: string } | null
  }
}

interface IsolirStats {
  isolatedCount: number
  pendingIsolirCount: number
  totalActive: number
}

// ── Component ──────────────────────────────────────────────────────────────

export default function IsolirPage() {
  // Data state
  const [users, setUsers] = useState<IsolatedUser[]>([])
  const [logs, setLogs] = useState<IsolirLogFull[]>([])
  const [stats, setStats] = useState<IsolirStats | null>(null)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)

  // Filter state
  const [search, setSearch] = useState('')

  // Pagination
  const [page, setPage] = useState(1)
  const limit = 20

  // Auto-isolir state
  const [runningAuto, setRunningAuto] = useState(false)
  const [autoResult, setAutoResult] = useState<{ message: string; isolatedCount: number } | null>(null)

  // Un-isolir dialog
  const [unisolirTarget, setUnisolirTarget] = useState<IsolatedUser | null>(null)
  const [unisolirLoading, setUnisolirLoading] = useState(false)

  // Manual isolir dialog
  const [isolirTarget, setIsolirTarget] = useState<IsolatedUser | null>(null)
  const [isolirReason, setIsolirReason] = useState('')
  const [isolirLoading, setIsolirLoading] = useState(false)

  // Active tab
  const [activeTab, setActiveTab] = useState<'isolated' | 'pending' | 'logs'>('isolated')

  const { setActivePage } = useAppStore()

  // ── Fetch data ──────────────────────────────────────────────────────────

  const fetchData = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/isolir?page=${page}&limit=${limit}${search ? `&search=${search}` : ''}`)
      const json = await res.json()
      if (json.data) {
        setUsers(json.data)
        setTotal(json.total ?? 0)
      }
      if (json.stats) setStats(json.stats)
      if (json.recentLogs) setLogs(json.recentLogs)
    } catch {
      // silently fail
    } finally {
      setLoading(false)
    }
  }, [page, search])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  // ── Auto-isolir handler ─────────────────────────────────────────────────

  const handleAutoIsolir = async () => {
    setRunningAuto(true)
    setAutoResult(null)
    try {
      const res = await fetch('/api/isolir', { method: 'POST' })
      const json = await res.json()
      if (json.error) {
        setAutoResult({ message: json.error, isolatedCount: 0 })
      } else {
        setAutoResult(json)
        fetchData()
      }
    } catch {
      setAutoResult({ message: 'Gagal menjalankan auto isolir', isolatedCount: 0 })
    } finally {
      setRunningAuto(false)
    }
  }

  // ── Manual un-isolir handler ────────────────────────────────────────────

  const handleUnisolir = async () => {
    if (!unisolirTarget) return
    setUnisolirLoading(true)
    try {
      const res = await fetch('/api/isolir', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: unisolirTarget.id,
          action: 'UNISOLATE',
          reason: `Perpanjangan otomatis setelah un-isolir - paket ${unisolirTarget.plan.name}`,
        }),
      })
      if (res.ok) {
        setUnisolirTarget(null)
        fetchData()
      }
    } catch {
      // silently fail
    } finally {
      setUnisolirLoading(false)
    }
  }

  // ── Manual isolir handler ───────────────────────────────────────────────

  const handleManualIsolir = async () => {
    if (!isolirTarget) return
    setIsolirLoading(true)
    try {
      const res = await fetch('/api/isolir', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: isolirTarget.id,
          action: 'ISOLATE',
          reason: isolirReason || 'Diisolir manual oleh admin',
        }),
      })
      if (res.ok) {
        setIsolirTarget(null)
        setIsolirReason('')
        fetchData()
      }
    } catch {
      // silently fail
    } finally {
      setIsolirLoading(false)
    }
  }

  // ── Triggered by badge ──────────────────────────────────────────────────

  const triggeredBadge = (triggeredBy: string) => {
    if (triggeredBy === 'AUTO') {
      return <Badge className="bg-blue-100 text-blue-700 border-blue-200 hover:bg-blue-100 text-xs">Otomatis</Badge>
    }
    return <Badge className="bg-purple-100 text-purple-700 border-purple-200 hover:bg-purple-100 text-xs">Manual</Badge>
  }

  const actionBadge = (action: string) => {
    if (action === 'ISOLATE') {
      return <Badge className="bg-red-100 text-red-700 border-red-200 hover:bg-red-100 text-xs"><Ban className="w-3 h-3 mr-1" />Isolir</Badge>
    }
    return <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200 hover:bg-emerald-100 text-xs"><Unlock className="w-3 h-3 mr-1" />Aktifkan</Badge>
  }

  // ── Render ──────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-red-100">
            <ShieldAlert className="w-5 h-5 text-red-600" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Auto Isolir</h1>
            <p className="text-sm text-muted-foreground">
              Kelola pengguna yang masa berlakunya habis
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={fetchData}
            disabled={loading}
          >
            <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button
            onClick={handleAutoIsolir}
            disabled={runningAuto}
            className="bg-red-600 hover:bg-red-700"
          >
            {runningAuto ? (
              <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Play className="w-4 h-4 mr-2" />
            )}
            {runningAuto ? 'Memproses...' : 'Jalankan Auto Isolir'}
          </Button>
        </div>
      </div>

      {/* Auto-isolir result toast */}
      {autoResult && (
        <div
          className={`flex items-center gap-3 rounded-lg border px-4 py-3 ${
            autoResult.isolatedCount > 0
              ? 'border-amber-200 bg-amber-50 text-amber-800'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
        >
          {autoResult.isolatedCount > 0 ? (
            <AlertTriangle className="w-5 h-5 shrink-0" />
          ) : (
            <CheckCircle2 className="w-5 h-5 shrink-0" />
          )}
          <p className="text-sm font-medium">{autoResult.message}</p>
          <button
            onClick={() => setAutoResult(null)}
            className="ml-auto text-current opacity-60 hover:opacity-100"
          >
            &times;
          </button>
        </div>
      )}

      {/* Stats cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card
          className="cursor-pointer hover:shadow-md transition-shadow"
          onClick={() => setActiveTab('pending')}
        >
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Pending Isolir</p>
                <p className="text-2xl font-bold text-red-600">
                  {loading ? <Skeleton className="h-8 w-12" /> : (stats?.pendingIsolirCount ?? 0)}
                </p>
                <p className="text-xs text-muted-foreground mt-1">User expired belum isolir</p>
              </div>
              <div className="flex items-center justify-center w-10 h-10 rounded-full bg-red-50">
                <AlertTriangle className="w-5 h-5 text-red-500" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card
          className="cursor-pointer hover:shadow-md transition-shadow"
          onClick={() => setActiveTab('isolated')}
        >
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Sedang Diisolir</p>
                <p className="text-2xl font-bold text-amber-600">
                  {loading ? <Skeleton className="h-8 w-12" /> : (stats?.isolatedCount ?? 0)}
                </p>
                <p className="text-xs text-muted-foreground mt-1">User dalam status isolir</p>
              </div>
              <div className="flex items-center justify-center w-10 h-10 rounded-full bg-amber-50">
                <Ban className="w-5 h-5 text-amber-500" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">User Aktif</p>
                <p className="text-2xl font-bold text-emerald-600">
                  {loading ? <Skeleton className="h-8 w-12" /> : (stats?.totalActive ?? 0)}
                </p>
                <p className="text-xs text-muted-foreground mt-1">Total user aktif saat ini</p>
              </div>
              <div className="flex items-center justify-center w-10 h-10 rounded-full bg-emerald-50">
                <UserCheck className="w-5 h-5 text-emerald-500" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-border">
        <button
          onClick={() => setActiveTab('isolated')}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'isolated'
              ? 'border-red-500 text-red-600'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <Ban className="w-4 h-4 inline mr-1.5" />
          User Diisolir
          {stats && stats.isolatedCount > 0 && (
            <span className="ml-1.5 text-xs bg-red-100 text-red-700 px-1.5 py-0.5 rounded-full">
              {stats.isolatedCount}
            </span>
          )}
        </button>
        <button
          onClick={() => setActiveTab('pending')}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'pending'
              ? 'border-amber-500 text-amber-600'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <Clock className="w-4 h-4 inline mr-1.5" />
          Pending Isolir
          {stats && stats.pendingIsolirCount > 0 && (
            <span className="ml-1.5 text-xs bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full">
              {stats.pendingIsolirCount}
            </span>
          )}
        </button>
        <button
          onClick={() => setActiveTab('logs')}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'logs'
              ? 'border-blue-500 text-blue-600'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <History className="w-4 h-4 inline mr-1.5" />
          Log Isolir
        </button>
      </div>

      {/* Tab: Isolated Users */}
      {activeTab === 'isolated' && (
        <div className="space-y-4">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Cari username atau pelanggan..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1) }}
              className="pl-9"
            />
          </div>

          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>Username</TableHead>
                      <TableHead>Paket</TableHead>
                      <TableHead>Pelanggan</TableHead>
                      <TableHead>Masa Berlaku</TableHead>
                      <TableHead>Diisolir Pada</TableHead>
                      <TableHead>Alasan</TableHead>
                      <TableHead className="text-right">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading ? (
                      Array.from({ length: 5 }).map((_, i) => (
                        <TableRow key={i}>
                          <TableCell><Skeleton className="h-4 w-28" /></TableCell>
                          <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                          <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                          <TableCell><Skeleton className="h-4 w-28" /></TableCell>
                          <TableCell><Skeleton className="h-4 w-28" /></TableCell>
                          <TableCell><Skeleton className="h-4 w-40" /></TableCell>
                          <TableCell><Skeleton className="h-8 w-24 ml-auto" /></TableCell>
                        </TableRow>
                      ))
                    ) : users.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center py-12">
                          <div className="flex flex-col items-center gap-2 text-muted-foreground">
                            <CheckCircle2 className="w-8 h-8 text-emerald-400" />
                            <p className="text-sm">Tidak ada user yang diisolir</p>
                            <p className="text-xs">Semua user dalam kondisi normal</p>
                          </div>
                        </TableCell>
                      </TableRow>
                    ) : (
                      users.map((user) => (
                        <TableRow key={user.id} className="bg-red-50/30">
                          <TableCell className="font-mono text-sm font-medium">{user.username}</TableCell>
                          <TableCell className="text-sm">{user.plan.name}</TableCell>
                          <TableCell className="text-sm">{user.customer?.name || '-'}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {user.expiresAt ? formatDate(user.expiresAt) : '-'}
                          </TableCell>
                          <TableCell className="text-sm text-red-600 font-medium">
                            {user.isolatedAt ? formatDate(user.isolatedAt) : '-'}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground max-w-[200px] truncate">
                            {user.isolatedReason || '-'}
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              size="sm"
                              onClick={() => setUnisolirTarget(user)}
                              className="bg-emerald-600 hover:bg-emerald-700 text-xs h-8"
                            >
                              <Unlock className="w-3.5 h-3.5 mr-1" />
                              Aktifkan
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>

          {/* Pagination */}
          {!loading && total > limit && (
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                Menampilkan {Math.min((page - 1) * limit + 1, total)} - {Math.min(page * limit, total)} dari {total}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page === 1}
                  onClick={() => setPage(page - 1)}
                >
                  Sebelumnya
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page * limit >= total}
                  onClick={() => setPage(page + 1)}
                >
                  Selanjutnya
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab: Pending Isolir */}
      {activeTab === 'pending' && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Clock className="w-5 h-5 text-amber-500" />
              User yang Perlu Diisolir
            </CardTitle>
            <CardDescription>
              Daftar user yang sudah expired namun belum diisolir. Klik &quot;Jalankan Auto Isolir&quot; untuk mengisolir semua sekaligus.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {stats && stats.pendingIsolirCount === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                <CheckCircle2 className="w-10 h-10 text-emerald-400 mb-2" />
                <p className="text-sm font-medium">Semua user sudah diperbarui</p>
                <p className="text-xs mt-1">Tidak ada user yang perlu diisolir saat ini</p>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 gap-4">
                <AlertTriangle className="w-12 h-12 text-amber-500" />
                <div className="text-center">
                  <p className="text-lg font-semibold text-amber-700">
                    {stats?.pendingIsolirCount ?? 0} user menunggu isolir
                  </p>
                  <p className="text-sm text-muted-foreground mt-1">
                    User ini sudah melewati masa berlaku namun status masih aktif
                  </p>
                </div>
                <Button
                  onClick={handleAutoIsolir}
                  disabled={runningAuto}
                  className="bg-red-600 hover:bg-red-700 mt-2"
                  size="lg"
                >
                  {runningAuto ? (
                    <>
                      <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                      Memproses...
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4 mr-2" />
                      Jalankan Auto Isolir Sekarang
                    </>
                  )}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Tab: Isolir Logs */}
      {activeTab === 'logs' && (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto max-h-[32rem] overflow-y-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Waktu</TableHead>
                    <TableHead>Aksi</TableHead>
                    <TableHead>Username</TableHead>
                    <TableHead>Paket</TableHead>
                    <TableHead>Pelanggan</TableHead>
                    <TableHead>Trigger</TableHead>
                    <TableHead>Alasan</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logs.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-12 text-muted-foreground">
                        <History className="w-8 h-8 mx-auto mb-2 text-muted-foreground/50" />
                        <p className="text-sm">Belum ada log isolir</p>
                      </TableCell>
                    </TableRow>
                  ) : (
                    logs.map((log) => (
                      <TableRow key={log.id}>
                        <TableCell className="text-xs whitespace-nowrap text-muted-foreground">
                          {formatDate(log.createdAt)}
                        </TableCell>
                        <TableCell>{actionBadge(log.action)}</TableCell>
                        <TableCell className="font-mono text-sm font-medium">
                          {log.pppoeUser.username}
                        </TableCell>
                        <TableCell className="text-sm">{log.pppoeUser.plan.name}</TableCell>
                        <TableCell className="text-sm">
                          {log.pppoeUser.customer?.name || '-'}
                        </TableCell>
                        <TableCell>{triggeredBadge(log.triggeredBy)}</TableCell>
                        <TableCell className="text-xs text-muted-foreground max-w-[240px] truncate">
                          {log.reason || '-'}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* How it works info */}
      <Card className="border-blue-200 bg-blue-50/50">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-blue-600" />
            Cara Kerja Auto Isolir
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm text-muted-foreground">
            <div className="flex gap-3">
              <div className="flex items-center justify-center w-8 h-8 rounded-full bg-blue-100 text-blue-700 font-bold text-xs shrink-0">1</div>
              <div>
                <p className="font-medium text-foreground">Deteksi Expired</p>
                <p className="mt-0.5">Sistem mendeteksi PPPoE user yang statusnya masih ACTIVE tetapi masa berlakunya (expiresAt) sudah lewat.</p>
              </div>
            </div>
            <div className="flex gap-3">
              <div className="flex items-center justify-center w-8 h-8 rounded-full bg-blue-100 text-blue-700 font-bold text-xs shrink-0">2</div>
              <div>
                <p className="font-medium text-foreground">Isolasi Otomatis</p>
                <p className="mt-0.5">User diubah statusnya menjadi ISOLATED dan dicatat di log isolir beserta alasan dan waktu isolasi.</p>
              </div>
            </div>
            <div className="flex gap-3">
              <div className="flex items-center justify-center w-8 h-8 rounded-full bg-blue-100 text-blue-700 font-bold text-xs shrink-0">3</div>
              <div>
                <p className="font-medium text-foreground">Aktifkan Kembali</p>
                <p className="mt-0.5">Admin dapat mengaktifkan kembali user yang diisolir. Masa berlaku akan diperpanjang otomatis sesuai paket.</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Un-Isolir Dialog */}
      <Dialog open={!!unisolirTarget} onOpenChange={(open) => !open && setUnisolirTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Unlock className="w-5 h-5 text-emerald-600" />
              Aktifkan Kembali User
            </DialogTitle>
            <DialogDescription>
              User akan diaktifkan kembali dan masa berlaku diperpanjang otomatis sesuai paket. Transaksi baru akan dibuat.
            </DialogDescription>
          </DialogHeader>

          {unisolirTarget && (
            <div className="space-y-3 py-2">
              <div className="rounded-lg bg-slate-50 p-3 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Username</span>
                  <span className="font-mono font-medium">{unisolirTarget.username}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Paket</span>
                  <span>{unisolirTarget.plan.name}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Pelanggan</span>
                  <span>{unisolirTarget.customer?.name || '-'}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Harga Paket</span>
                  <span className="font-semibold text-emerald-600">{formatRupiah(unisolirTarget.plan.price)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Durasi Paket</span>
                  <span>{unisolirTarget.plan.duration >= 43200
                    ? `${Math.floor(unisolirTarget.plan.duration / 43200)} bulan`
                    : unisolirTarget.plan.duration >= 1440
                    ? `${Math.floor(unisolirTarget.plan.duration / 1440)} hari`
                    : `${unisolirTarget.plan.duration} jam`
                  }</span>
                </div>
              </div>
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                <p className="font-medium">Catatan:</p>
                <ul className="mt-1 space-y-1 text-xs list-disc list-inside">
                  <li>Status user akan diubah menjadi ACTIVE</li>
                  <li>Masa berlaku diperpanjang dari sekarang</li>
                  <li>Transaksi pembayaran baru akan otomatis dibuat</li>
                  <li>Flag isolir pada pelanggan akan dihapus (jika ada)</li>
                </ul>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setUnisolirTarget(null)}
              disabled={unisolirLoading}
            >
              Batal
            </Button>
            <Button
              onClick={handleUnisolir}
              disabled={unisolirLoading}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              {unisolirLoading ? 'Memproses...' : 'Aktifkan Kembali'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}