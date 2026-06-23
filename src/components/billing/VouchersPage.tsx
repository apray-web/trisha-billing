'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { Plus, Trash2, Search, Ticket, RefreshCw, Printer, Copy, Check } from 'lucide-react'
import { toast } from 'sonner'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@/components/ui/pagination'
import { formatRupiah, formatDate } from '@/lib/format'

// ─── Types ───────────────────────────────────────────────────────────────────

interface Voucher {
  id: string
  code: string
  planId: string
  plan: {
    id: string
    name: string
    price: number
    duration: number
  }
  status: string
  usedBy: string | null
  usedAt: string | null
  createdAt: string
  expiresAt: string | null
}

interface VoucherStats {
  available: number
  used: number
  expired: number
}

interface PlanBasic {
  id: string
  name: string
  type: string
  price: number
  duration: number
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function VouchersPage() {
  // Data state
  const [vouchers, setVouchers] = useState<Voucher[]>([])
  const [plans, setPlans] = useState<PlanBasic[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)

  // Filter state
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const limit = 20

  // Stats
  const [stats, setStats] = useState<VoucherStats>({ available: 0, used: 0, expired: 0 })

  // Generate dialog
  const [genDialogOpen, setGenDialogOpen] = useState(false)
  const [genPlanId, setGenPlanId] = useState('')
  const [genQuantity, setGenQuantity] = useState('1')
  const [generating, setGenerating] = useState(false)

  // Result dialog
  const [resultDialogOpen, setResultDialogOpen] = useState(false)
  const [generatedCodes, setGeneratedCodes] = useState<string[]>([])
  const [generatedPlanName, setGeneratedPlanName] = useState('')

  // Copy feedback
  const [copiedId, setCopiedId] = useState<string | null>(null)

  // Print ref
  const printRef = useRef<HTMLDivElement>(null)

  // ─── Calculate total pages ─────────────────────────────────────────────────

  const totalPages = Math.ceil(total / limit)

  // ─── Fetch Vouchers ───────────────────────────────────────────────────────

  const fetchVouchers = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (statusFilter !== 'ALL') params.set('status', statusFilter)
      params.set('page', String(page))
      params.set('limit', String(limit))
      if (search) params.set('search', search)

      const res = await fetch(`/api/vouchers?${params.toString()}`)
      if (!res.ok) throw new Error('Gagal memuat data')
      const data = await res.json()
      setVouchers(data.data || [])
      setTotal(data.total || 0)
    } catch {
      toast.error('Gagal memuat voucher')
    } finally {
      setLoading(false)
    }
  }, [statusFilter, page, search])

  // ─── Fetch Stats ───────────────────────────────────────────────────────────

  const fetchStats = useCallback(async () => {
    try {
      const [availableRes, usedRes, expiredRes] = await Promise.all([
        fetch('/api/vouchers?status=AVAILABLE&limit=1'),
        fetch('/api/vouchers?status=USED&limit=1'),
        fetch('/api/vouchers?status=EXPIRED&limit=1'),
      ])

      const [availableData, usedData, expiredData] = await Promise.all([
        availableRes.json(),
        usedRes.json(),
        expiredRes.json(),
      ])

      setStats({
        available: availableData.total || 0,
        used: usedData.total || 0,
        expired: expiredData.total || 0,
      })
    } catch {
      // Stats fetch silently fails - non-critical
    }
  }, [])

  // ─── Fetch Plans (hotspot only) ───────────────────────────────────────────

  const fetchPlans = useCallback(async () => {
    try {
      const res = await fetch('/api/plans')
      if (!res.ok) throw new Error('Gagal memuat paket')
      const data = await res.json()
      setPlans(data.filter((p: PlanBasic) => p.id && p.type === 'HOTSPOT').map((p: PlanBasic) => ({ id: p.id, name: p.name, price: p.price, duration: p.duration })))
    } catch {
      // Plans fetch silently fails
    }
  }, [])

  // ─── Effects ─────────────────────────────────────────────────────────────

  useEffect(() => {
    fetchVouchers()
    fetchStats()
  }, [fetchVouchers, fetchStats])

  useEffect(() => {
    fetchPlans()
  }, [fetchPlans])

  // Reset page when filter/search changes
  useEffect(() => {
    setPage(1)
  }, [statusFilter, search])

  // ─── Copy Code ────────────────────────────────────────────────────────────

  const handleCopy = async (code: string, id: string) => {
    try {
      await navigator.clipboard.writeText(code)
      setCopiedId(id)
      toast.success(`Kode "${code}" disalin`)
      setTimeout(() => setCopiedId(null), 2000)
    } catch {
      toast.error('Gagal menyalin kode')
    }
  }

  // ─── Generate Vouchers ────────────────────────────────────────────────────

  const handleGenerate = async () => {
    const qty = parseInt(genQuantity)
    if (!genPlanId || !qty || qty < 1 || qty > 100) {
      toast.error('Harap pilih paket dan jumlah yang valid (1-100)')
      return
    }

    setGenerating(true)
    try {
      const res = await fetch('/api/vouchers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ planId: genPlanId, quantity: genQuantity }),
      })
      if (!res.ok) throw new Error('Gagal generate voucher')

      const data = await res.json()
      const codes = (data.data || []).map((v: Voucher) => v.code)
      const planName = plans.find((p) => p.id === genPlanId)?.name || 'Paket'

      setGeneratedCodes(codes)
      setGeneratedPlanName(planName)
      setGenDialogOpen(false)
      setResultDialogOpen(true)

      toast.success(`${qty} voucher berhasil digenerate`)
      fetchVouchers()
      fetchStats()
    } catch {
      toast.error('Gagal generate voucher')
    } finally {
      setGenerating(false)
    }
  }

  // ─── Delete Voucher ───────────────────────────────────────────────────────

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/vouchers?id=${encodeURIComponent(id)}`, { method: 'DELETE' })
      if (!res.ok) throw new Error('Gagal menghapus voucher')
      toast.success('Voucher berhasil dihapus')
      fetchVouchers()
      fetchStats()
    } catch {
      toast.error('Gagal menghapus voucher')
    }
  }

  // ─── Print Vouchers ────────────────────────────────────────────────────────

  const handlePrint = () => {
    if (!printRef.current) return
    const printContent = printRef.current.innerHTML
    const printWindow = window.open('', '_blank')
    if (!printWindow) {
      toast.error('Tidak dapat membuka jendela cetak')
      return
    }
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Voucher - ${generatedPlanName}</title>
          <style>
            body { font-family: 'Courier New', monospace; padding: 20px; }
            .voucher-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
            .voucher-item { border: 2px dashed #333; padding: 16px; text-align: center; page-break-inside: avoid; }
            .voucher-code { font-size: 20px; font-weight: bold; letter-spacing: 3px; margin: 8px 0; }
            .voucher-plan { font-size: 12px; color: #666; }
            h2 { text-align: center; margin-bottom: 20px; }
          </style>
        </head>
        <body>
          <h2>Voucher Hotspot - ${generatedPlanName}</h2>
          ${printContent}
          <script>window.print(); window.close();</script>
        </body>
      </html>
    `)
    printWindow.document.close()
  }

  // ─── Status Badge Helper ───────────────────────────────────────────────────

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'AVAILABLE':
        return <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200 hover:bg-emerald-100">Tersedia</Badge>
      case 'USED':
        return <Badge className="bg-blue-100 text-blue-700 border-blue-200 hover:bg-blue-100">Terpakai</Badge>
      case 'EXPIRED':
        return <Badge className="bg-red-100 text-red-700 border-red-200 hover:bg-red-100">Expired</Badge>
      default:
        return <Badge variant="outline">{status}</Badge>
    }
  }

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600">
            <Ticket className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Voucher Hotspot</h1>
            <p className="text-sm text-muted-foreground">Kelola voucher layanan hotspot</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => { fetchVouchers(); fetchStats(); }} disabled={loading}>
            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button size="sm" onClick={() => { setGenPlanId(''); setGenQuantity('1'); setGenDialogOpen(true); }} className="bg-emerald-600 hover:bg-emerald-700">
            <Plus className="mr-2 h-4 w-4" />
            Generate Voucher
          </Button>
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-3 gap-4">
        <Card className="border-emerald-200 bg-emerald-50/50">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-emerald-600">Tersedia</p>
                <p className="text-2xl font-bold text-emerald-700">{stats.available}</p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100">
                <Ticket className="h-5 w-5 text-emerald-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-blue-200 bg-blue-50/50">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-blue-600">Terpakai</p>
                <p className="text-2xl font-bold text-blue-700">{stats.used}</p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100">
                <Check className="h-5 w-5 text-blue-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-red-200 bg-red-50/50">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-red-600">Expired</p>
                <p className="text-2xl font-bold text-red-700">{stats.expired}</p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-red-100">
                <RefreshCw className="h-5 w-5 text-red-600" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Cari kode voucher..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-44">
            <SelectValue placeholder="Filter status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Semua Status</SelectItem>
            <SelectItem value="AVAILABLE">Tersedia</SelectItem>
            <SelectItem value="USED">Terpakai</SelectItem>
            <SelectItem value="EXPIRED">Expired</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[160px]">Kode Voucher</TableHead>
                  <TableHead>Paket</TableHead>
                  <TableHead className="w-[120px]">Harga</TableHead>
                  <TableHead className="w-[100px]">Status</TableHead>
                  <TableHead className="w-[150px]">Dibuat</TableHead>
                  <TableHead className="w-[150px]">Expires</TableHead>
                  <TableHead className="w-[140px]">Digunakan Oleh</TableHead>
                  <TableHead className="w-[140px] text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  // Loading skeleton rows
                  Array.from({ length: 6 }).map((_, i) => (
                    <TableRow key={i}>
                      {Array.from({ length: 8 }).map((_, j) => (
                        <TableCell key={j}>
                          <Skeleton className="h-5 w-full rounded" />
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : vouchers.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="h-32 text-center text-muted-foreground">
                      <div className="flex flex-col items-center gap-2">
                        <Ticket className="h-10 w-10 text-muted-foreground/40" />
                        <p>Belum ada voucher</p>
                        <Button variant="outline" size="sm" onClick={() => setGenDialogOpen(true)}>
                          <Plus className="mr-2 h-4 w-4" />
                          Generate Voucher Pertama
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  vouchers.map((voucher) => (
                    <TableRow key={voucher.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <code className="rounded bg-muted px-2 py-1 font-mono text-sm font-bold tracking-wider">
                            {voucher.code}
                          </code>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 shrink-0"
                            onClick={() => handleCopy(voucher.code, voucher.id)}
                          >
                            {copiedId === voucher.id ? (
                              <Check className="h-3.5 w-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </Button>
                        </div>
                      </TableCell>
                      <TableCell className="font-medium">{voucher.plan.name}</TableCell>
                      <TableCell className="font-semibold text-emerald-600">
                        {formatRupiah(voucher.plan.price)}
                      </TableCell>
                      <TableCell>{getStatusBadge(voucher.status)}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {formatDate(voucher.createdAt)}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {voucher.expiresAt ? formatDate(voucher.expiresAt) : '-'}
                      </TableCell>
                      <TableCell className="text-sm">
                        {voucher.usedBy || <span className="text-muted-foreground">-</span>}
                      </TableCell>
                      <TableCell className="text-right">
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive">
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Hapus Voucher?</AlertDialogTitle>
                              <AlertDialogDescription>
                                Apakah Anda yakin ingin menghapus voucher &quot;{voucher.code}&quot;? 
                                Tindakan ini tidak dapat dibatalkan.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Batal</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => handleDelete(voucher.id)}
                                className="bg-destructive hover:bg-destructive/90"
                              >
                                Hapus
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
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
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Menampilkan {((page - 1) * limit) + 1}–{Math.min(page * limit, total)} dari {total} voucher
          </p>
          <Pagination>
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious
                  href="#"
                  onClick={(e) => { e.preventDefault(); setPage((p) => Math.max(1, p - 1)) }}
                  className={page <= 1 ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
                />
              </PaginationItem>
              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1)
                .reduce<(number | 'ellipsis')[]>((acc, p, idx, arr) => {
                  if (idx > 0 && p - (arr[idx - 1] as number) > 1) {
                    acc.push('ellipsis')
                  }
                  acc.push(p)
                  return acc
                }, [])
                .map((item, idx) =>
                  item === 'ellipsis' ? (
                    <PaginationItem key={`ellipsis-${idx}`}>
                      <span className="flex h-9 w-9 items-center justify-center">...</span>
                    </PaginationItem>
                  ) : (
                    <PaginationItem key={item}>
                      <PaginationLink
                        href="#"
                        onClick={(e) => { e.preventDefault(); setPage(item as number) }}
                        isActive={item === page}
                        className="cursor-pointer"
                      >
                        {item}
                      </PaginationLink>
                    </PaginationItem>
                  )
                )}
              <PaginationItem>
                <PaginationNext
                  href="#"
                  onClick={(e) => { e.preventDefault(); setPage((p) => Math.min(totalPages, p + 1)) }}
                  className={page >= totalPages ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
                />
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        </div>
      )}

      {/* Generate Voucher Dialog */}
      <Dialog open={genDialogOpen} onOpenChange={setGenDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Generate Voucher Hotspot</DialogTitle>
          </DialogHeader>

          <div className="grid gap-4 py-2">
            {/* Pilih Paket */}
            <div className="grid gap-2">
              <Label htmlFor="gen-plan">Pilih Paket</Label>
              <Select value={genPlanId} onValueChange={setGenPlanId}>
                <SelectTrigger id="gen-plan">
                  <SelectValue placeholder="Pilih paket..." />
                </SelectTrigger>
                <SelectContent>
                  {plans.map((plan) => (
                    <SelectItem key={plan.id} value={plan.id}>
                      {plan.name} — {formatRupiah(plan.price)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Jumlah Voucher */}
            <div className="grid gap-2">
              <Label htmlFor="gen-qty">Jumlah Voucher</Label>
              <Input
                id="gen-qty"
                type="number"
                min={1}
                max={100}
                value={genQuantity}
                onChange={(e) => setGenQuantity(e.target.value)}
                placeholder="1 - 100"
              />
              <p className="text-xs text-muted-foreground">Minimal 1, maksimal 100 voucher</p>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setGenDialogOpen(false)} disabled={generating}>
              Batal
            </Button>
            <Button
              onClick={handleGenerate}
              disabled={generating}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              {generating ? (
                <>
                  <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Ticket className="mr-2 h-4 w-4" />
                  Generate
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Generated Codes Result Dialog */}
      <Dialog open={resultDialogOpen} onOpenChange={setResultDialogOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Voucher Berhasil Digenerate</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              {generatedCodes.length} voucher untuk paket <strong>{generatedPlanName}</strong> telah digenerate:
            </p>

            {/* Printable area */}
            <div ref={printRef} className="voucher-grid grid grid-cols-2 gap-3">
              {generatedCodes.map((code, index) => (
                <div key={index} className="rounded-lg border-2 border-dashed border-muted-foreground/30 p-4 text-center">
                  <p className="text-xs text-muted-foreground">{generatedPlanName}</p>
                  <p className="my-2 font-mono text-xl font-bold tracking-[0.2em] text-emerald-700">{code}</p>
                  <div className="flex items-center justify-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs"
                      onClick={() => handleCopy(code, `gen-${index}`)}
                    >
                      {copiedId === `gen-${index}` ? (
                        <Check className="mr-1 h-3 w-3 text-emerald-500" />
                      ) : (
                        <Copy className="mr-1 h-3 w-3" />
                      )}
                      Salin
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <DialogFooter className="flex-col gap-2 sm:flex-row">
            <Button variant="outline" onClick={handlePrint} className="gap-2">
              <Printer className="h-4 w-4" />
              Cetak Voucher
            </Button>
            <Button
              onClick={() => setResultDialogOpen(false)}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              Selesai
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
