'use client'

import { useState, useEffect, useCallback } from 'react'
import { Plus, Pencil, Trash2, Search, Package, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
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
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { formatRupiah, formatDuration } from '@/lib/format'

// ─── Types ───────────────────────────────────────────────────────────────────

interface Plan {
  id: string
  name: string
  type: string
  price: number
  duration: number
  bandwidthUp: string
  bandwidthDown: string
  dataLimit: number | null
  isActive: boolean
  createdAt: string
  updatedAt: string
  _count?: {
    vouchers: number
    pppoeUsers: number
    transactions: number
  }
}

interface PlanFormData {
  name: string
  type: string
  price: string
  duration: string
  bandwidthUp: string
  bandwidthDown: string
  dataLimit: string
  isActive: boolean
}

const emptyForm: PlanFormData = {
  name: '',
  type: 'HOTSPOT',
  price: '',
  duration: '',
  bandwidthUp: '',
  bandwidthDown: '',
  dataLimit: '',
  isActive: true,
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function PlansPage() {
  const [plans, setPlans] = useState<Plan[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('ALL')

  // Dialog state
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingPlan, setEditingPlan] = useState<Plan | null>(null)
  const [form, setForm] = useState<PlanFormData>(emptyForm)
  const [submitting, setSubmitting] = useState(false)

  // Search
  const [search, setSearch] = useState('')

  // ─── Fetch Plans ──────────────────────────────────────────────────────────

  const fetchPlans = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/plans')
      if (!res.ok) throw new Error('Gagal memuat data')
      const data = await res.json()
      setPlans(data)
    } catch {
      toast.error('Gagal memuat paket layanan')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchPlans()
  }, [fetchPlans])

  // ─── Filtered Plans ────────────────────────────────────────────────────────

  const filteredPlans = plans.filter((p) => {
    const matchesFilter = filter === 'ALL' || p.type === filter
    const matchesSearch =
      !search ||
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.type.toLowerCase().includes(search.toLowerCase())
    return matchesFilter && matchesSearch
  })

  // ─── Open Add Dialog ──────────────────────────────────────────────────────

  const openAddDialog = () => {
    setEditingPlan(null)
    setForm(emptyForm)
    setDialogOpen(true)
  }

  // ─── Open Edit Dialog ─────────────────────────────────────────────────────

  const openEditDialog = (plan: Plan) => {
    setEditingPlan(plan)
    setForm({
      name: plan.name,
      type: plan.type,
      price: String(plan.price),
      duration: String(plan.duration),
      bandwidthUp: plan.bandwidthUp,
      bandwidthDown: plan.bandwidthDown,
      dataLimit: plan.dataLimit ? String(plan.dataLimit) : '',
      isActive: plan.isActive,
    })
    setDialogOpen(true)
  }

  // ─── Submit Form ──────────────────────────────────────────────────────────

  const handleSubmit = async () => {
    if (!form.name.trim() || !form.price || !form.duration || !form.bandwidthUp || !form.bandwidthDown) {
      toast.error('Harap isi semua field yang wajib')
      return
    }

    setSubmitting(true)
    try {
      const body: Record<string, unknown> = {
        name: form.name.trim(),
        type: form.type,
        price: form.price,
        duration: form.duration,
        bandwidthUp: form.bandwidthUp,
        bandwidthDown: form.bandwidthDown,
        dataLimit: form.dataLimit ? form.dataLimit : undefined,
      }

      if (editingPlan) {
        body.id = editingPlan.id
        body.isActive = form.isActive
        const res = await fetch('/api/plans', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
        if (!res.ok) throw new Error('Gagal mengupdate paket')
        toast.success('Paket berhasil diperbarui')
      } else {
        body.isActive = form.isActive
        const res = await fetch('/api/plans', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
        if (!res.ok) throw new Error('Gagal menambah paket')
        toast.success('Paket berhasil ditambahkan')
      }

      setDialogOpen(false)
      fetchPlans()
    } catch {
      toast.error(editingPlan ? 'Gagal memperbarui paket' : 'Gagal menambahkan paket')
    } finally {
      setSubmitting(false)
    }
  }

  // ─── Delete Plan ──────────────────────────────────────────────────────────

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/plans?id=${encodeURIComponent(id)}`, { method: 'DELETE' })
      if (!res.ok) throw new Error('Gagal menghapus paket')
      toast.success('Paket berhasil dihapus')
      fetchPlans()
    } catch {
      toast.error('Gagal menghapus paket')
    }
  }

  // ─── Toggle Status ────────────────────────────────────────────────────────

  const handleToggleStatus = async (plan: Plan) => {
    try {
      const res = await fetch('/api/plans', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: plan.id, isActive: !plan.isActive }),
      })
      if (!res.ok) throw new Error('Gagal mengubah status')
      toast.success(`Paket "${plan.name}" ${!plan.isActive ? 'diaktifkan' : 'dinonaktifkan'}`)
      fetchPlans()
    } catch {
      toast.error('Gagal mengubah status paket')
    }
  }

  // ─── Helpers ───────────────────────────────────────────────────────────────

  const updateForm = (field: keyof PlanFormData, value: string | boolean) => {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  // ─── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600">
            <Package className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Paket Layanan</h1>
            <p className="text-sm text-muted-foreground">Kelola paket hotspot dan PPPoE</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={fetchPlans} disabled={loading}>
            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button size="sm" onClick={openAddDialog} className="bg-emerald-600 hover:bg-emerald-700">
            <Plus className="mr-2 h-4 w-4" />
            Tambah Paket
          </Button>
        </div>
      </div>

      {/* Filter & Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={filter} onValueChange={setFilter}>
          <TabsList>
            <TabsTrigger value="ALL">Semua</TabsTrigger>
            <TabsTrigger value="HOTSPOT">Hotspot</TabsTrigger>
            <TabsTrigger value="PPPOE">PPPoE</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Cari paket..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[180px]">Nama</TableHead>
                  <TableHead className="w-[100px]">Tipe</TableHead>
                  <TableHead className="w-[130px]">Harga</TableHead>
                  <TableHead className="w-[100px]">Durasi</TableHead>
                  <TableHead className="w-[110px]">Bandwidth</TableHead>
                  <TableHead className="w-[110px]">Data Limit</TableHead>
                  <TableHead className="w-[90px]">Status</TableHead>
                  <TableHead className="w-[120px] text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  // Loading skeleton rows
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>
                      {Array.from({ length: 8 }).map((_, j) => (
                        <TableCell key={j}>
                          <Skeleton className="h-5 w-full rounded" />
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : filteredPlans.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="h-32 text-center text-muted-foreground">
                      <div className="flex flex-col items-center gap-2">
                        <Package className="h-10 w-10 text-muted-foreground/40" />
                        <p>Belum ada paket layanan</p>
                        <Button variant="outline" size="sm" onClick={openAddDialog}>
                          <Plus className="mr-2 h-4 w-4" />
                          Tambah Paket Pertama
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredPlans.map((plan) => (
                    <TableRow key={plan.id} className={!plan.isActive ? 'opacity-60' : ''}>
                      <TableCell className="font-medium">{plan.name}</TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={
                            plan.type === 'HOTSPOT'
                              ? 'border-amber-300 bg-amber-50 text-amber-700'
                              : 'border-emerald-300 bg-emerald-50 text-emerald-700'
                          }
                        >
                          {plan.type}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-semibold text-emerald-600">
                        {formatRupiah(plan.price)}
                      </TableCell>
                      <TableCell>{formatDuration(plan.duration)}</TableCell>
                      <TableCell>
                        <span className="font-mono text-sm">
                          {plan.bandwidthUp} / {plan.bandwidthDown}
                        </span>
                      </TableCell>
                      <TableCell>
                        {plan.dataLimit ? (
                          <span>{plan.dataLimit.toLocaleString('id-ID')} MB</span>
                        ) : (
                          <span className="text-muted-foreground italic">Unlimited</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Switch
                          checked={plan.isActive}
                          onCheckedChange={() => handleToggleStatus(plan)}
                          aria-label="Toggle status aktif"
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => openEditDialog(plan)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive">
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Hapus Paket?</AlertDialogTitle>
                                <AlertDialogDescription>
                                  Apakah Anda yakin ingin menghapus paket &quot;{plan.name}&quot;? 
                                  Tindakan ini tidak dapat dibatalkan dan akan mempengaruhi voucher serta pengguna PPPoE yang terkait.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Batal</AlertDialogCancel>
                                <AlertDialogAction
                                  onClick={() => handleDelete(plan.id)}
                                  className="bg-destructive hover:bg-destructive/90"
                                >
                                  Hapus
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Add/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingPlan ? 'Edit Paket Layanan' : 'Tambah Paket Baru'}</DialogTitle>
          </DialogHeader>

          <div className="grid gap-4 py-2">
            {/* Nama Paket */}
            <div className="grid gap-2">
              <Label htmlFor="plan-name">Nama Paket</Label>
              <Input
                id="plan-name"
                placeholder="Contoh: Paket Hemat 3 Jam"
                value={form.name}
                onChange={(e) => updateForm('name', e.target.value)}
              />
            </div>

            {/* Tipe & Harga */}
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="plan-type">Tipe</Label>
                <Select value={form.type} onValueChange={(val) => updateForm('type', val)}>
                  <SelectTrigger id="plan-type">
                    <SelectValue placeholder="Pilih tipe" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="HOTSPOT">Hotspot</SelectItem>
                    <SelectItem value="PPPOE">PPPoE</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="plan-price">Harga</Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                    Rp
                  </span>
                  <Input
                    id="plan-price"
                    type="number"
                    placeholder="5000"
                    value={form.price}
                    onChange={(e) => updateForm('price', e.target.value)}
                    className="pl-10"
                  />
                </div>
                {form.price && (
                  <p className="text-xs text-muted-foreground">{formatRupiah(Number(form.price))}</p>
                )}
              </div>
            </div>

            {/* Durasi */}
            <div className="grid gap-2">
              <Label htmlFor="plan-duration">Durasi (menit)</Label>
              <Input
                id="plan-duration"
                type="number"
                placeholder="60"
                value={form.duration}
                onChange={(e) => updateForm('duration', e.target.value)}
              />
              {form.duration && (
                <p className="text-xs text-muted-foreground">
                  {formatDuration(Number(form.duration))} ({Number(form.duration)} menit)
                </p>
              )}
            </div>

            {/* Bandwidth */}
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="plan-bw-up">Bandwidth Upload</Label>
                <Input
                  id="plan-bw-up"
                  placeholder="2M"
                  value={form.bandwidthUp}
                  onChange={(e) => updateForm('bandwidthUp', e.target.value)}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="plan-bw-down">Bandwidth Download</Label>
                <Input
                  id="plan-bw-down"
                  placeholder="5M"
                  value={form.bandwidthDown}
                  onChange={(e) => updateForm('bandwidthDown', e.target.value)}
                />
              </div>
            </div>

            {/* Data Limit & Status */}
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="plan-datalimit">Data Limit (MB)</Label>
                <Input
                  id="plan-datalimit"
                  type="number"
                  placeholder="Kosongkan = Unlimited"
                  value={form.dataLimit}
                  onChange={(e) => updateForm('dataLimit', e.target.value)}
                />
              </div>
              <div className="flex items-center gap-3 pt-7">
                <Switch
                  id="plan-active"
                  checked={form.isActive}
                  onCheckedChange={(val) => updateForm('isActive', val)}
                />
                <Label htmlFor="plan-active">Status Aktif</Label>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={submitting}>
              Batal
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={submitting}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              {submitting ? (
                <>
                  <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                  Menyimpan...
                </>
              ) : editingPlan ? (
                'Simpan Perubahan'
              ) : (
                'Tambah Paket'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
