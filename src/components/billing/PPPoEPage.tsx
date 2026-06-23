'use client'

import { useState, useEffect, useCallback } from 'react'
import { Plus, Pencil, Trash2, Search, Wifi, Eye, EyeOff, Users, Ban } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { formatDate } from '@/lib/format'

// ── Types ──────────────────────────────────────────────────────────────────

interface PPPoEUser {
  id: string
  username: string
  password: string
  status: 'ACTIVE' | 'DISABLED' | 'EXPIRED' | 'ISOLATED'
  planId: string
  planName?: string
  customerId?: string
  customerName?: string
  lastOnline?: string
  expiresAt?: string
  createdAt: string
}

interface Plan {
  id: string
  name: string
  type: string
  price: number
}

interface Customer {
  id: string
  name: string
}

// ── Component ──────────────────────────────────────────────────────────────

export default function PPPoEPage() {
  // Data state
  const [users, setUsers] = useState<PPPoEUser[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)

  // Filter state
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')

  // Pagination
  const [page, setPage] = useState(1)
  const limit = 20

  // Dialog state
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingUser, setEditingUser] = useState<PPPoEUser | null>(null)
  const [saving, setSaving] = useState(false)

  // Form state
  const [formUsername, setFormUsername] = useState('')
  const [formPassword, setFormPassword] = useState('')
  const [formPlanId, setFormPlanId] = useState('')
  const [formCustomerId, setFormCustomerId] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [formShowPassword, setFormShowPassword] = useState(false)

  // Delete dialog
  const [deleteTarget, setDeleteTarget] = useState<PPPoEUser | null>(null)
  const [deleting, setDeleting] = useState(false)

  // Reference data
  const [plans, setPlans] = useState<Plan[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])

  // Visible passwords in table
  const [visiblePasswords, setVisiblePasswords] = useState<Set<string>>(new Set())

  // ── Fetch users ──────────────────────────────────────────────────────────

  const fetchUsers = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(limit) })
      if (statusFilter !== 'ALL') params.set('status', statusFilter)
      if (search.trim()) params.set('search', search.trim())

      const res = await fetch(`/api/pppoe?${params}`)
      const json = await res.json()
      if (json.data) {
        setUsers(json.data)
        setTotal(json.total ?? 0)
      }
    } catch {
      // silently fail
    } finally {
      setLoading(false)
    }
  }, [page, statusFilter, search])

  useEffect(() => {
    fetchUsers()
  }, [fetchUsers])

  // ── Fetch plans & customers for dropdowns ────────────────────────────────

  useEffect(() => {
    fetch('/api/plans')
      .then((r) => r.json())
      .then((json) => {
        if (Array.isArray(json.data)) {
          setPlans(json.data.filter((p: Plan) => p.type === 'PPPOE'))
        } else if (Array.isArray(json)) {
          setPlans(json.filter((p: Plan) => p.type === 'PPPOE'))
        }
      })
      .catch(() => {})

    fetch('/api/customers?limit=999')
      .then((r) => r.json())
      .then((json) => {
        if (json.data) setCustomers(json.data)
        else if (Array.isArray(json)) setCustomers(json)
      })
      .catch(() => {})
  }, [])

  // ── Stats ────────────────────────────────────────────────────────────────

  const activeCount = users.length
    ? users.filter((u) => u.status === 'ACTIVE').length
    : 0
  const disabledCount = users.length
    ? users.filter((u) => u.status === 'DISABLED').length
    : 0

  // Since the API only returns the current page, we derive stats from `total`
  // if available, otherwise count from the page data.
  const stats = { total, active: 0, disabled: 0 }
  // We'll just use the fetched data for stats display
  const allActive = users.filter((u) => u.status === 'ACTIVE').length
  const allDisabled = users.filter((u) => u.status === 'DISABLED').length

  // ── Handlers ─────────────────────────────────────────────────────────────

  const openAddDialog = () => {
    setEditingUser(null)
    setFormUsername('')
    setFormPassword('')
    setFormPlanId('')
    setFormCustomerId('')
    setFormShowPassword(false)
    setDialogOpen(true)
  }

  const openEditDialog = (user: PPPoEUser) => {
    setEditingUser(user)
    setFormUsername(user.username)
    setFormPassword('')
    setFormPlanId(user.planId || '')
    setFormCustomerId(user.customerId || '')
    setFormShowPassword(false)
    setDialogOpen(true)
  }

  const handleSave = async () => {
    if (!formUsername.trim() || !formPlanId) return
    setSaving(true)
    try {
      if (editingUser) {
        // Update
        const body: Record<string, unknown> = { id: editingUser.id }
        if (formPassword) body.password = formPassword
        if (formPlanId) body.planId = formPlanId
        if (formCustomerId) body.customerId = formCustomerId
        else body.customerId = null

        await fetch('/api/pppoe', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        })
      } else {
        // Create
        if (!formPassword) {
          setSaving(false)
          return
        }
        await fetch('/api/pppoe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: formUsername.trim(),
            password: formPassword,
            planId: formPlanId,
            customerId: formCustomerId || undefined,
          }),
        })
      }
      setDialogOpen(false)
      fetchUsers()
    } catch {
      // silently fail
    } finally {
      setSaving(false)
    }
  }

  const togglePasswordVisibility = (username: string) => {
    setVisiblePasswords((prev) => {
      const next = new Set(prev)
      if (next.has(username)) next.delete(username)
      else next.add(username)
      return next
    })
  }

  const handleToggleStatus = async (user: PPPoEUser) => {
    try {
      const newStatus = user.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE'
      await fetch('/api/pppoe', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: user.id, status: newStatus }),
      })
      fetchUsers()
    } catch {
      // silently fail
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await fetch(`/api/pppoe?id=${deleteTarget.id}`, { method: 'DELETE' })
      setDeleteTarget(null)
      fetchUsers()
    } catch {
      // silently fail
    } finally {
      setDeleting(false)
    }
  }

  // ── Status badge ─────────────────────────────────────────────────────────

  const statusBadge = (status: string) => {
    switch (status) {
      case 'ACTIVE':
        return (
          <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200 hover:bg-emerald-100">
            Aktif
          </Badge>
        )
      case 'DISABLED':
        return (
          <Badge className="bg-red-100 text-red-700 border-red-200 hover:bg-red-100">
            Nonaktif
          </Badge>
        )
      case 'EXPIRED':
        return (
          <Badge className="bg-amber-100 text-amber-700 border-amber-200 hover:bg-amber-100">
            Expired
          </Badge>
        )
      case 'ISOLATED':
        return (
          <Badge className="bg-red-100 text-red-700 border-red-200 hover:bg-red-100">
            <Ban className="w-3 h-3 mr-1" />
            Isolir
          </Badge>
        )
      default:
        return <Badge variant="outline">{status}</Badge>
    }
  }

  // ── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-emerald-100">
            <Wifi className="w-5 h-5 text-emerald-600" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">PPPoE User</h1>
            <p className="text-sm text-muted-foreground">
              Kelola pengguna PPPoE Anda
            </p>
          </div>
        </div>
        <Button onClick={openAddDialog} className="bg-emerald-600 hover:bg-emerald-700">
          <Plus className="w-4 h-4 mr-2" />
          Tambah User
        </Button>
      </div>

      {/* Filter bar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Cari username..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            className="pl-9"
          />
        </div>
        <Select
          value={statusFilter}
          onValueChange={(v) => {
            setStatusFilter(v)
            setPage(1)
          }}
        >
          <SelectTrigger className="w-full sm:w-44">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Semua</SelectItem>
            <SelectItem value="ACTIVE">Aktif</SelectItem>
            <SelectItem value="DISABLED">Nonaktif</SelectItem>
            <SelectItem value="EXPIRED">Expired</SelectItem>
            <SelectItem value="ISOLATED">Isolir</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total User</p>
                <p className="text-2xl font-bold">{loading ? <Skeleton className="h-8 w-16" /> : total}</p>
              </div>
              <div className="flex items-center justify-center w-10 h-10 rounded-full bg-emerald-50">
                <Users className="w-5 h-5 text-emerald-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Aktif</p>
                <p className="text-2xl font-bold text-emerald-600">
                  {loading ? <Skeleton className="h-8 w-16" /> : allActive}
                </p>
              </div>
              <div className="flex items-center justify-center w-10 h-10 rounded-full bg-emerald-50">
                <div className="w-3 h-3 rounded-full bg-emerald-500" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Nonaktif</p>
                <p className="text-2xl font-bold text-red-600">
                  {loading ? <Skeleton className="h-8 w-16" /> : allDisabled}
                </p>
              </div>
              <div className="flex items-center justify-center w-10 h-10 rounded-full bg-red-50">
                <div className="w-3 h-3 rounded-full bg-red-500" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto max-h-[28rem] overflow-y-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-44">Username</TableHead>
                  <TableHead className="w-36">Password</TableHead>
                  <TableHead>Paket</TableHead>
                  <TableHead>Pelanggan</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Terakhir Online</TableHead>
                  <TableHead>Expires</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell><Skeleton className="h-4 w-28" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                      <TableCell><Skeleton className="h-5 w-16 rounded-full" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-28" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-28" /></TableCell>
                      <TableCell><Skeleton className="h-8 w-24 ml-auto" /></TableCell>
                    </TableRow>
                  ))
                ) : users.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-12 text-muted-foreground">
                      Tidak ada data pengguna PPPoE
                    </TableCell>
                  </TableRow>
                ) : (
                  users.map((user) => (
                    <TableRow key={user.id}>
                      <TableCell className="font-mono text-sm font-medium">
                        {user.username}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <span className="font-mono text-sm">
                            {visiblePasswords.has(user.username)
                              ? user.password
                              : '••••••••'}
                          </span>
                          <button
                            onClick={() => togglePasswordVisibility(user.username)}
                            className="text-muted-foreground hover:text-foreground transition-colors"
                          >
                            {visiblePasswords.has(user.username) ? (
                              <EyeOff className="w-3.5 h-3.5" />
                            ) : (
                              <Eye className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </TableCell>
                      <TableCell className="text-sm">{user.planName || '-'}</TableCell>
                      <TableCell className="text-sm">{user.customerName || '-'}</TableCell>
                      <TableCell>{statusBadge(user.status)}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {user.lastOnline ? formatDate(user.lastOnline) : '-'}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {user.expiresAt ? formatDate(user.expiresAt) : '-'}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-emerald-600"
                            onClick={() => handleToggleStatus(user)}
                            title={user.status === 'ACTIVE' ? 'Nonaktifkan' : 'Aktifkan'}
                          >
                            <Wifi className={`w-4 h-4 ${user.status === 'ACTIVE' ? 'text-emerald-500' : ''}`} />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-blue-600"
                            onClick={() => openEditDialog(user)}
                            title="Edit"
                          >
                            <Pencil className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-red-600"
                            onClick={() => setDeleteTarget(user)}
                            title="Hapus"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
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
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingUser ? 'Edit PPPoE User' : 'Tambah PPPoE User'}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="pppoe-username">Username</Label>
              <Input
                id="pppoe-username"
                placeholder="Masukkan username"
                value={formUsername}
                onChange={(e) => setFormUsername(e.target.value)}
                disabled={!!editingUser}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="pppoe-password">
                Password {editingUser && '(kosongkan jika tidak diubah)'}
              </Label>
              <div className="relative">
                <Input
                  id="pppoe-password"
                  type={formShowPassword ? 'text' : 'password'}
                  placeholder={editingUser ? 'Kosongkan jika tidak diubah' : 'Masukkan password'}
                  value={formPassword}
                  onChange={(e) => setFormPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setFormShowPassword(!formShowPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  {formShowPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Pilih Paket</Label>
              <Select value={formPlanId} onValueChange={setFormPlanId}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Pilih paket PPPoE" />
                </SelectTrigger>
                <SelectContent>
                  {plans.map((plan) => (
                    <SelectItem key={plan.id} value={plan.id}>
                      {plan.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Pelanggan</Label>
              <Select value={formCustomerId} onValueChange={setFormCustomerId}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Pilih pelanggan (opsional)" />
                </SelectTrigger>
                <SelectContent>
                  {customers.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDialogOpen(false)}
              disabled={saving}
            >
              Batal
            </Button>
            <Button
              onClick={handleSave}
              disabled={saving || !formUsername.trim() || (!editingUser && !formPassword) || !formPlanId}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              {saving ? 'Menyimpan...' : 'Simpan'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Pengguna PPPoE</AlertDialogTitle>
            <AlertDialogDescription>
              Apakah Anda yakin ingin menghapus pengguna{' '}
              <span className="font-semibold">{deleteTarget?.username}</span>?
              Tindakan ini tidak dapat dibatalkan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={deleting}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              {deleting ? 'Menghapus...' : 'Hapus'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}