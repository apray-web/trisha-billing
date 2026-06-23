'use client'

import { useState, useEffect, useCallback } from 'react'
import {
  Wifi,
  Server,
  RefreshCw,
  Save,
  Loader2,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ArrowRightLeft,
  Activity,
  Play,
  Info,
  Copy,
  Check,
  Cpu,
  HardDrive,
  Clock,
  CpuIcon,
  MemoryStick,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@/components/ui/pagination'
import { formatDate } from '@/lib/format'

// ── Types ──────────────────────────────────────────────────────────────────

interface MikrotikConfig {
  id?: string
  name: string
  host: string
  port: number
  username: string
  password?: string
}

interface MikrotikSystem {
  identity: string
  version: string
  board: string
  architecture: string
  uptime: string
  cpuLoad: number
  memoryUsed: number
  memoryTotal: number
  hddUsed: number
  hddTotal: number
}

interface RadiusConfig {
  id?: string
  serverName: string
  ipAddress: string
  authPort: number
  acctPort: number
  secret: string
  nasIp?: string
  coaPort: number
  isEnabled: boolean
}

interface SyncLog {
  id: string
  type: string
  direction: string
  status: string
  totalItems: number
  successCount: number
  failCount: number
  duration: number
  errorMessage?: string
  createdAt: string
}

interface SyncResult {
  success: boolean
  message?: string
  synced?: number
  failed?: number
  error?: string
}

// ── Helpers ────────────────────────────────────────────────────────────────

const syncTypeBadge: Record<string, string> = {
  PPPOE_SYNC: 'bg-blue-100 text-blue-700 border-blue-200',
  HOTSPOT_SYNC: 'bg-amber-100 text-amber-700 border-amber-200',
  PLAN_SYNC: 'bg-emerald-100 text-emerald-700 border-emerald-200',
}

const syncStatusLabel: Record<string, { label: string; color: string }> = {
  SUCCESS: { label: 'Berhasil', color: 'bg-green-100 text-green-700 border-green-200' },
  FAILED: { label: 'Gagal', color: 'bg-red-100 text-red-600 border-red-200' },
  PARTIAL: { label: 'Sebagian', color: 'bg-amber-100 text-amber-700 border-amber-200' },
}

function formatBytes(mb: number): string {
  if (mb >= 1024) return `${(mb / 1024).toFixed(1)} GB`
  return `${mb} MB`
}

function formatMs(ms: number): string {
  if (ms < 1000) return `${ms}ms`
  return `${(ms / 1000).toFixed(1)}s`
}

// ── Component ──────────────────────────────────────────────────────────────

export default function RadiusPage() {
  // ── MikroTik Tab State ──────────────────────────────────────────────────
  const [mkConfig, setMkConfig] = useState<MikrotikConfig>({
    name: '',
    host: '',
    port: 8728,
    username: '',
    password: '',
  })
  const [mkLoading, setMkLoading] = useState(true)
  const [mkSaving, setMkSaving] = useState(false)
  const [mkTesting, setMkTesting] = useState(false)
  const [mkTestResult, setMkTestResult] = useState<{
    success: boolean
    message: string
  } | null>(null)

  // System info
  const [sysInfo, setSysInfo] = useState<MikrotikSystem | null>(null)
  const [sysLoading, setSysLoading] = useState(false)
  const [mkConnected, setMkConnected] = useState(false)

  // ── RADIUS Tab State ────────────────────────────────────────────────────
  const [radConfig, setRadConfig] = useState<RadiusConfig>({
    serverName: '',
    ipAddress: '0.0.0.0',
    authPort: 1812,
    acctPort: 1813,
    secret: '',
    nasIp: '',
    coaPort: 3799,
    isEnabled: false,
  })
  const [radLoading, setRadLoading] = useState(true)
  const [radSaving, setRadSaving] = useState(false)
  const [radCopied, setRadCopied] = useState(false)

  // ── Sync Tab State ──────────────────────────────────────────────────────
  const [syncPlanLoading, setSyncPlanLoading] = useState(false)
  const [syncPppoeLoading, setSyncPppoeLoading] = useState(false)
  const [syncHotspotLoading, setSyncHotspotLoading] = useState(false)
  const [syncAllLoading, setSyncAllLoading] = useState(false)

  // ── Sync Log Tab State ──────────────────────────────────────────────────
  const [syncLogs, setSyncLogs] = useState<SyncLog[]>([])
  const [syncLogLoading, setSyncLogLoading] = useState(true)
  const [syncLogTotal, setSyncLogTotal] = useState(0)
  const [syncLogPage, setSyncLogPage] = useState(1)
  const syncLogLimit = 20

  // ── MikroTik Handlers ───────────────────────────────────────────────────

  const fetchMikrotik = useCallback(async () => {
    setMkLoading(true)
    try {
      const res = await fetch('/api/mikrotik')
      const json = await res.json()
      if (json.host !== undefined) {
        setMkConfig((prev) => ({
          ...prev,
          name: json.name || '',
          host: json.host || '',
          port: json.port || 8728,
          username: json.username || '',
          // password intentionally not set for security
        }))
      }
    } catch {
      // silently fail
    } finally {
      setMkLoading(false)
    }
  }, [])

  const fetchMikrotikStatus = useCallback(async () => {
    setSysLoading(true)
    try {
      const res = await fetch('/api/mikrotik/status')
      const json = await res.json()
      if (json.system) {
        setSysInfo(json.system)
        setMkConnected(true)
      } else {
        setMkConnected(false)
        setSysInfo(null)
      }
    } catch {
      setMkConnected(false)
      setSysInfo(null)
    } finally {
      setSysLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchMikrotik()
    fetchMikrotikStatus()
  }, [fetchMikrotik, fetchMikrotikStatus])

  const handleMkSave = async () => {
    setMkSaving(true)
    try {
      const res = await fetch('/api/mikrotik', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(mkConfig),
      })
      const json = await res.json()
      if (res.ok) {
        toast.success('Konfigurasi MikroTik berhasil disimpan')
      } else {
        toast.error(json.error || 'Gagal menyimpan konfigurasi')
      }
    } catch {
      toast.error('Gagal menyimpan konfigurasi')
    } finally {
      setMkSaving(false)
    }
  }

  const handleMkTest = async () => {
    setMkTesting(true)
    setMkTestResult(null)
    try {
      const res = await fetch('/api/mikrotik/test', { method: 'POST' })
      const json = await res.json()
      if (json.success) {
        setMkTestResult({
          success: true,
          message: `Terhubung ke ${json.system?.identity || 'MikroTik'} (v${json.system?.version || '-'})`,
        })
        setMkConnected(true)
        if (json.system) setSysInfo(json.system)
        toast.success('Koneksi ke MikroTik berhasil')
      } else {
        setMkTestResult({
          success: false,
          message: json.error || 'Gagal terhubung ke MikroTik',
        })
        setMkConnected(false)
        toast.error('Koneksi ke MikroTik gagal')
      }
    } catch {
      setMkTestResult({
        success: false,
        message: 'Gagal terhubung ke MikroTik',
      })
      setMkConnected(false)
      toast.error('Koneksi ke MikroTik gagal')
    } finally {
      setMkTesting(false)
    }
  }

  // ── RADIUS Handlers ─────────────────────────────────────────────────────

  const fetchRadius = useCallback(async () => {
    setRadLoading(true)
    try {
      const res = await fetch('/api/radius')
      const json = await res.json()
      if (json.ipAddress !== undefined) {
        setRadConfig({
          serverName: json.serverName || '',
          ipAddress: json.ipAddress || '0.0.0.0',
          authPort: json.authPort || 1812,
          acctPort: json.acctPort || 1813,
          secret: json.secret || '',
          nasIp: json.nasIp || '',
          coaPort: json.coaPort || 3799,
          isEnabled: json.isEnabled ?? false,
        })
      }
    } catch {
      // silently fail
    } finally {
      setRadLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchRadius()
  }, [fetchRadius])

  const handleRadSave = async () => {
    setRadSaving(true)
    try {
      const res = await fetch('/api/radius', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(radConfig),
      })
      const json = await res.json()
      if (res.ok) {
        toast.success('Konfigurasi RADIUS berhasil disimpan')
      } else {
        toast.error(json.error || 'Gagal menyimpan konfigurasi')
      }
    } catch {
      toast.error('Gagal menyimpan konfigurasi')
    } finally {
      setRadSaving(false)
    }
  }

  const mikrotikCommands = `/radius add address=<IP_SERVER_ANDA> secret=${radConfig.secret} service=hotspot,pppoe
/radius set use-radius=yes`

  const handleCopyCommands = () => {
    navigator.clipboard.writeText(mikrotikCommands)
    setRadCopied(true)
    toast.success('Perintah berhasil disalin')
    setTimeout(() => setRadCopied(false), 2000)
  }

  // ── Sync Handlers ───────────────────────────────────────────────────────

  const runSync = async (
    endpoint: string,
    setLoading: (v: boolean) => void,
    label: string
  ): Promise<boolean> => {
    setLoading(true)
    try {
      const res = await fetch(`/api/sync/${endpoint}`, { method: 'POST' })
      const json: SyncResult = await res.json()
      if (json.success) {
        toast.success(`${label} berhasil: ${json.synced ?? 0} item disinkronkan`)
        return true
      } else {
        toast.error(`${label} gagal: ${json.error || json.message || 'Unknown error'}`)
        return false
      }
    } catch {
      toast.error(`${label} gagal: Koneksi error`)
      return false
    } finally {
      setLoading(false)
    }
  }

  const handleSyncPlans = () => runSync('plans', setSyncPlanLoading, 'Sync Paket/Profile')
  const handleSyncPppoe = () => runSync('pppoe', setSyncPppoeLoading, 'Sync PPPoE User')
  const handleSyncHotspot = () => runSync('hotspot', setSyncHotspotLoading, 'Sync Voucher Hotspot')

  const handleSyncAll = async () => {
    setSyncAllLoading(true)
    await runSync('plans', () => {}, 'Sync Paket/Profile')
    await runSync('pppoe', () => {}, 'Sync PPPoE User')
    await runSync('hotspot', () => {}, 'Sync Voucher Hotspot')
    setSyncAllLoading(false)
    toast.success('Semua sinkronisasi selesai')
  }

  // ── Sync Log Handlers ───────────────────────────────────────────────────

  const fetchSyncLogs = useCallback(async () => {
    setSyncLogLoading(true)
    try {
      const params = new URLSearchParams({
        page: String(syncLogPage),
        limit: String(syncLogLimit),
      })
      const res = await fetch(`/api/sync/log?${params}`)
      const json = await res.json()
      if (json.data) {
        setSyncLogs(json.data)
        setSyncLogTotal(json.total ?? 0)
      }
    } catch {
      // silently fail
    } finally {
      setSyncLogLoading(false)
    }
  }, [syncLogPage])

  useEffect(() => {
    fetchSyncLogs()
  }, [fetchSyncLogs])

  const syncLogTotalPages = Math.ceil(syncLogTotal / syncLogLimit)

  // ── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-emerald-100">
          <Wifi className="w-5 h-5 text-emerald-600" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">RADIUS & MikroTik</h1>
          <p className="text-sm text-muted-foreground">
            Konfigurasi RADIUS server dan integrasi MikroTik
          </p>
        </div>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="mikrotik" className="space-y-6">
        <TabsList className="bg-muted">
          <TabsTrigger value="mikrotik" className="data-[state=active]:bg-emerald-600 data-[state=active]:text-white">
            <Server className="w-4 h-4 mr-1.5" />
            MikroTik
          </TabsTrigger>
          <TabsTrigger value="radius" className="data-[state=active]:bg-emerald-600 data-[state=active]:text-white">
            <Wifi className="w-4 h-4 mr-1.5" />
            RADIUS Server
          </TabsTrigger>
          <TabsTrigger value="sync" className="data-[state=active]:bg-emerald-600 data-[state=active]:text-white">
            <ArrowRightLeft className="w-4 h-4 mr-1.5" />
            Sinkronisasi
          </TabsTrigger>
          <TabsTrigger value="logs" className="data-[state=active]:bg-emerald-600 data-[state=active]:text-white">
            <Activity className="w-4 h-4 mr-1.5" />
            Log Sinkronisasi
          </TabsTrigger>
        </TabsList>

        {/* ─── TAB 1: MikroTik ──────────────────────────────────────────────── */}
        <TabsContent value="mikrotik" className="space-y-6">
          {/* Connection Config */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Server className="w-5 h-5 text-emerald-600" />
                    Koneksi MikroTik RouterOS
                  </CardTitle>
                  <CardDescription className="mt-1">
                    Konfigurasi koneksi API ke perangkat MikroTik
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  {mkConnected ? (
                    <Badge className="bg-green-100 text-green-700 border-green-200 hover:bg-green-100">
                      <span className="w-2 h-2 rounded-full bg-green-500 mr-1.5 inline-block" />
                      Terhubung
                    </Badge>
                  ) : (
                    <Badge className="bg-red-100 text-red-600 border-red-200 hover:bg-red-100">
                      <span className="w-2 h-2 rounded-full bg-red-500 mr-1.5 inline-block" />
                      Tidak Terhubung
                    </Badge>
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {mkLoading ? (
                <div className="space-y-4">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Skeleton key={i} className="h-10 w-full" />
                  ))}
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="mk-name">Nama Device</Label>
                      <Input
                        id="mk-name"
                        placeholder="Contoh: Router-UTAMA"
                        value={mkConfig.name}
                        onChange={(e) => setMkConfig({ ...mkConfig, name: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="mk-host">
                        Host/IP <span className="text-red-500">*</span>
                      </Label>
                      <Input
                        id="mk-host"
                        placeholder="192.168.1.1"
                        value={mkConfig.host}
                        onChange={(e) => setMkConfig({ ...mkConfig, host: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="mk-port">Port API</Label>
                      <Input
                        id="mk-port"
                        type="number"
                        value={mkConfig.port}
                        onChange={(e) =>
                          setMkConfig({ ...mkConfig, port: parseInt(e.target.value) || 8728 })
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="mk-user">Username</Label>
                      <Input
                        id="mk-user"
                        placeholder="admin"
                        value={mkConfig.username}
                        onChange={(e) => setMkConfig({ ...mkConfig, username: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="mk-pass">Password</Label>
                      <Input
                        id="mk-pass"
                        type="password"
                        placeholder="••••••••"
                        value={mkConfig.password || ''}
                        onChange={(e) => setMkConfig({ ...mkConfig, password: e.target.value })}
                      />
                    </div>
                  </div>

                  {/* Test Result */}
                  {mkTestResult && (
                    <div
                      className={`flex items-center gap-2 p-3 rounded-lg text-sm ${
                        mkTestResult.success
                          ? 'bg-green-50 text-green-700 border border-green-200'
                          : 'bg-red-50 text-red-600 border border-red-200'
                      }`}
                    >
                      {mkTestResult.success ? (
                        <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                      ) : (
                        <XCircle className="w-4 h-4 flex-shrink-0" />
                      )}
                      {mkTestResult.message}
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row gap-3">
                    <Button
                      onClick={handleMkSave}
                      disabled={mkSaving}
                      className="bg-emerald-600 hover:bg-emerald-700"
                    >
                      {mkSaving ? (
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      ) : (
                        <Save className="w-4 h-4 mr-2" />
                      )}
                      Simpan Konfigurasi
                    </Button>
                    <Button
                      variant="outline"
                      onClick={handleMkTest}
                      disabled={mkTesting || !mkConfig.host}
                    >
                      {mkTesting ? (
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      ) : (
                        <Wifi className="w-4 h-4 mr-2" />
                      )}
                      Test Koneksi
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* System Info */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Cpu className="w-5 h-5 text-emerald-600" />
                    Informasi Sistem MikroTik
                  </CardTitle>
                  <CardDescription className="mt-1">
                    Informasi perangkat MikroTik yang terhubung
                  </CardDescription>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={fetchMikrotikStatus}
                  disabled={sysLoading}
                >
                  {sysLoading ? (
                    <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                  ) : (
                    <RefreshCw className="w-4 h-4 mr-1.5" />
                  )}
                  Refresh
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {sysLoading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <Skeleton key={i} className="h-20 w-full" />
                  ))}
                </div>
              ) : !sysInfo ? (
                <div className="text-center py-12 text-muted-foreground">
                  <Server className="w-12 h-12 mx-auto mb-3 opacity-30" />
                  <p>Tidak ada data sistem. Pastikan MikroTik terhubung.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <InfoItem icon={<Server className="w-4 h-4" />} label="Identity" value={sysInfo.identity} />
                  <InfoItem icon={<Cpu className="w-4 h-4" />} label="Version" value={`RouterOS ${sysInfo.version}`} />
                  <InfoItem icon={<HardDrive className="w-4 h-4" />} label="Board" value={sysInfo.board} />
                  <InfoItem icon={<CpuIcon className="w-4 h-4" />} label="Architecture" value={sysInfo.architecture} />
                  <InfoItem icon={<Clock className="w-4 h-4" />} label="Uptime" value={sysInfo.uptime} />
                  <InfoItem icon={<Activity className="w-4 h-4" />} label="CPU Load" value={`${sysInfo.cpuLoad}%`} />
                  <InfoItem
                    icon={<MemoryStick className="w-4 h-4" />}
                    label="Memory"
                    value={`${formatBytes(sysInfo.memoryUsed)} / ${formatBytes(sysInfo.memoryTotal)}`}
                    sub={`${Math.round((sysInfo.memoryUsed / sysInfo.memoryTotal) * 100)}% terpakai`}
                  />
                  <InfoItem
                    icon={<HardDrive className="w-4 h-4" />}
                    label="Storage"
                    value={`${formatBytes(sysInfo.hddUsed)} / ${formatBytes(sysInfo.hddTotal)}`}
                    sub={`${Math.round((sysInfo.hddUsed / sysInfo.hddTotal) * 100)}% terpakai`}
                  />
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ─── TAB 2: RADIUS Server ────────────────────────────────────────── */}
        <TabsContent value="radius" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Wifi className="w-5 h-5 text-emerald-600" />
                Konfigurasi RADIUS Server
              </CardTitle>
              <CardDescription>
                Pengaturan RADIUS server untuk autentikasi voucher hotspot dan user PPPoE
              </CardDescription>
            </CardHeader>
            <CardContent>
              {radLoading ? (
                <div className="space-y-4">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <Skeleton key={i} className="h-10 w-full" />
                  ))}
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="rad-name">Nama Server</Label>
                      <Input
                        id="rad-name"
                        placeholder="Trisha Multi Digital RADIUS"
                        value={radConfig.serverName}
                        onChange={(e) => setRadConfig({ ...radConfig, serverName: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="rad-ip">IP Address</Label>
                      <Input
                        id="rad-ip"
                        placeholder="0.0.0.0"
                        value={radConfig.ipAddress}
                        onChange={(e) => setRadConfig({ ...radConfig, ipAddress: e.target.value })}
                      />
                      <p className="text-xs text-muted-foreground">
                        0.0.0.0 = semua interface
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="rad-auth-port">Auth Port</Label>
                      <Input
                        id="rad-auth-port"
                        type="number"
                        value={radConfig.authPort}
                        onChange={(e) =>
                          setRadConfig({ ...radConfig, authPort: parseInt(e.target.value) || 1812 })
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="rad-acct-port">Acct Port</Label>
                      <Input
                        id="rad-acct-port"
                        type="number"
                        value={radConfig.acctPort}
                        onChange={(e) =>
                          setRadConfig({ ...radConfig, acctPort: parseInt(e.target.value) || 1813 })
                        }
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="rad-secret">Shared Secret</Label>
                      <Input
                        id="rad-secret"
                        type="password"
                        placeholder="••••••••"
                        value={radConfig.secret}
                        onChange={(e) => setRadConfig({ ...radConfig, secret: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="rad-nas-ip">NAS IP (opsional)</Label>
                      <Input
                        id="rad-nas-ip"
                        placeholder="192.168.1.1"
                        value={radConfig.nasIp || ''}
                        onChange={(e) => setRadConfig({ ...radConfig, nasIp: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="rad-coa-port">CoA Port</Label>
                      <Input
                        id="rad-coa-port"
                        type="number"
                        value={radConfig.coaPort}
                        onChange={(e) =>
                          setRadConfig({ ...radConfig, coaPort: parseInt(e.target.value) || 3799 })
                        }
                      />
                    </div>
                  </div>

                  {/* Enable/Disable Toggle */}
                  <div className="flex items-center justify-between rounded-lg border p-3">
                    <div className="space-y-0.5">
                      <Label>RADIUS Server</Label>
                      <p className="text-xs text-muted-foreground">
                        Aktifkan atau nonaktifkan RADIUS server
                      </p>
                    </div>
                    <Switch
                      checked={radConfig.isEnabled}
                      onCheckedChange={(checked) =>
                        setRadConfig({ ...radConfig, isEnabled: checked })
                      }
                    />
                  </div>

                  <Button
                    onClick={handleRadSave}
                    disabled={radSaving}
                    className="bg-emerald-600 hover:bg-emerald-700"
                  >
                    {radSaving ? (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4 mr-2" />
                    )}
                    Simpan
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Info Box */}
          <div className="flex gap-3 p-4 rounded-lg border border-blue-200 bg-blue-50 text-sm text-blue-800">
            <Info className="w-5 h-5 flex-shrink-0 mt-0.5" />
            <p>
              RADIUS server digunakan oleh MikroTik untuk autentikasi voucher hotspot dan user
              PPPoE. Pastikan MikroTik dikonfigurasi untuk menggunakan RADIUS server ini.
            </p>
          </div>

          {/* MikroTik Config Commands */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Server className="w-4 h-4 text-emerald-600" />
                Konfigurasi MikroTik
              </CardTitle>
              <CardDescription>
                Jalankan perintah berikut di terminal MikroTik untuk menghubungkan ke RADIUS server
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="relative">
                <pre className="bg-slate-950 text-slate-100 rounded-lg p-4 text-sm font-mono overflow-x-auto whitespace-pre-wrap">
                  {mikrotikCommands}
                </pre>
                <Button
                  variant="ghost"
                  size="icon"
                  className="absolute top-2 right-2 text-slate-400 hover:text-white hover:bg-slate-800"
                  onClick={handleCopyCommands}
                >
                  {radCopied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ─── TAB 3: Sinkronisasi ─────────────────────────────────────────── */}
        <TabsContent value="sync" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ArrowRightLeft className="w-5 h-5 text-emerald-600" />
                Sinkronisasi ke MikroTik
              </CardTitle>
              <CardDescription>
                Kirim data dari Trisha Multi Digital ke perangkat MikroTik
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Sync Plans */}
                <SyncCard
                  title="Sync Paket/Profile"
                  description="Sinkronkan paket layanan sebagai rate-limit profile di MikroTik"
                  loading={syncPlanLoading}
                  onClick={handleSyncPlans}
                  icon={<ArrowRightLeft className="w-5 h-5 text-emerald-600" />}
                />

                {/* Sync PPPoE */}
                <SyncCard
                  title="Sync PPPoE User"
                  description="Sinkronkan user PPPoE ke secret list MikroTik"
                  loading={syncPppoeLoading}
                  onClick={handleSyncPppoe}
                  icon={<Play className="w-5 h-5 text-emerald-600" />}
                />

                {/* Sync Hotspot */}
                <SyncCard
                  title="Sync Voucher Hotspot"
                  description="Sinkronkan voucher hotspot yang tersedia ke MikroTik"
                  loading={syncHotspotLoading}
                  onClick={handleSyncHotspot}
                  icon={<Play className="w-5 h-5 text-emerald-600" />}
                />
              </div>

              <Separator className="my-6" />

              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                  Sinkronkan semua data sekaligus ke MikroTik
                </p>
                <Button
                  onClick={handleSyncAll}
                  disabled={syncAllLoading}
                  className="bg-emerald-600 hover:bg-emerald-700"
                >
                  {syncAllLoading ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <RefreshCw className="w-4 h-4 mr-2" />
                  )}
                  Sync Semua
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ─── TAB 4: Log Sinkronisasi ─────────────────────────────────────── */}
        <TabsContent value="logs" className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Activity className="w-5 h-5 text-emerald-600" />
                    Log Sinkronisasi
                  </CardTitle>
                  <CardDescription className="mt-1">
                    Riwayat sinkronisasi data ke/dari MikroTik
                  </CardDescription>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={fetchSyncLogs}
                  disabled={syncLogLoading}
                >
                  {syncLogLoading ? (
                    <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                  ) : (
                    <RefreshCw className="w-4 h-4 mr-1.5" />
                  )}
                  Refresh
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto max-h-[32rem] overflow-y-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="min-w-[140px]">Tanggal</TableHead>
                      <TableHead className="min-w-[130px]">Tipe</TableHead>
                      <TableHead className="min-w-[120px]">Arah</TableHead>
                      <TableHead className="min-w-[100px]">Status</TableHead>
                      <TableHead className="text-center">Total</TableHead>
                      <TableHead className="text-center">Berhasil</TableHead>
                      <TableHead className="text-center">Gagal</TableHead>
                      <TableHead className="min-w-[80px]">Durasi</TableHead>
                      <TableHead className="min-w-[200px]">Pesan Error</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {syncLogLoading ? (
                      Array.from({ length: 6 }).map((_, i) => (
                        <TableRow key={i}>
                          <TableCell><Skeleton className="h-4 w-28" /></TableCell>
                          <TableCell><Skeleton className="h-5 w-24" /></TableCell>
                          <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                          <TableCell><Skeleton className="h-5 w-20" /></TableCell>
                          <TableCell><Skeleton className="h-4 w-8 mx-auto" /></TableCell>
                          <TableCell><Skeleton className="h-4 w-8 mx-auto" /></TableCell>
                          <TableCell><Skeleton className="h-4 w-8 mx-auto" /></TableCell>
                          <TableCell><Skeleton className="h-4 w-12" /></TableCell>
                          <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                        </TableRow>
                      ))
                    ) : syncLogs.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={9} className="text-center py-12 text-muted-foreground">
                          Tidak ada log sinkronisasi
                        </TableCell>
                      </TableRow>
                    ) : (
                      syncLogs.map((log) => {
                        const statusInfo = syncStatusLabel[log.status] || syncStatusLabel.FAILED
                        const directionLabel =
                          log.direction === 'TO_MIKROTIK'
                            ? 'Ke MikroTik'
                            : log.direction === 'FROM_MIKROTIK'
                              ? 'Dari MikroTik'
                              : log.direction

                        return (
                          <TableRow key={log.id}>
                            <TableCell className="text-sm text-muted-foreground">
                              {formatDate(log.createdAt)}
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant="outline"
                                className={syncTypeBadge[log.type] || 'bg-slate-100 text-slate-600'}
                              >
                                {log.type}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-sm">{directionLabel}</TableCell>
                            <TableCell>
                              <Badge variant="outline" className={statusInfo.color}>
                                {statusInfo.label}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-center">{log.totalItems}</TableCell>
                            <TableCell className="text-center text-green-600 font-medium">
                              {log.successCount}
                            </TableCell>
                            <TableCell className="text-center text-red-500 font-medium">
                              {log.failCount}
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground">
                              {formatMs(log.duration)}
                            </TableCell>
                            <TableCell className="text-sm text-red-500 max-w-[200px] truncate">
                              {log.errorMessage || '-'}
                            </TableCell>
                          </TableRow>
                        )
                      })
                    )}
                  </TableBody>
                </Table>
              </div>

              {/* Pagination */}
              {syncLogTotalPages > 1 && (
                <div className="p-4 border-t">
                  <Pagination>
                    <PaginationContent>
                      <PaginationItem>
                        <PaginationPrevious
                          onClick={() => setSyncLogPage((p) => Math.max(1, p - 1))}
                          className={syncLogPage <= 1 ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
                        />
                      </PaginationItem>
                      {Array.from({ length: syncLogTotalPages }, (_, i) => i + 1)
                        .filter((p) => {
                          if (syncLogTotalPages <= 5) return true
                          if (p === 1 || p === syncLogTotalPages) return true
                          if (Math.abs(p - syncLogPage) <= 1) return true
                          return false
                        })
                        .map((p, idx, arr) => {
                          const prev = arr[idx - 1]
                          const showEllipsis = prev !== undefined && p - prev > 1
                          return (
                            <PaginationItem key={p}>
                              {showEllipsis && (
                                <span className="px-2 text-muted-foreground">...</span>
                              )}
                              <PaginationLink
                                isActive={p === syncLogPage}
                                onClick={() => setSyncLogPage(p)}
                                className="cursor-pointer"
                              >
                                {p}
                              </PaginationLink>
                            </PaginationItem>
                          )
                        })}
                      <PaginationItem>
                        <PaginationNext
                          onClick={() => setSyncLogPage((p) => Math.min(syncLogTotalPages, p + 1))}
                          className={
                            syncLogPage >= syncLogTotalPages
                              ? 'pointer-events-none opacity-50'
                              : 'cursor-pointer'
                          }
                        />
                      </PaginationItem>
                    </PaginationContent>
                  </Pagination>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}

// ── Sub-components ──────────────────────────────────────────────────────────

function InfoItem({
  icon,
  label,
  value,
  sub,
}: {
  icon: React.ReactNode
  label: string
  value: string
  sub?: string
}) {
  return (
    <div className="flex items-start gap-3 rounded-lg border p-3">
      <div className="mt-0.5 text-emerald-600">{icon}</div>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-sm font-medium truncate">{value}</p>
        {sub && <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>}
      </div>
    </div>
  )
}

function SyncCard({
  title,
  description,
  loading,
  onClick,
  icon,
}: {
  title: string
  description: string
  loading: boolean
  onClick: () => void
  icon: React.ReactNode
}) {
  return (
    <div className="flex flex-col justify-between rounded-lg border p-4 gap-4">
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          {icon}
          <h3 className="font-semibold text-sm">{title}</h3>
        </div>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      <Button
        variant="outline"
        className="w-full border-emerald-200 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-700"
        onClick={onClick}
        disabled={loading}
      >
        {loading ? (
          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
        ) : (
          <RefreshCw className="w-4 h-4 mr-2" />
        )}
        {loading ? 'Sinkronisasi...' : title}
      </Button>
    </div>
  )
}