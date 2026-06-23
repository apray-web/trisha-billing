'use client'

import { useState, useEffect, useCallback } from 'react'
import {
  Shield,
  Plus,
  Pencil,
  Trash2,
  Users,
  UserCheck,
  UserX,
  Loader2,
} from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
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

interface Admin {
  id: string
  username: string
  fullName: string
  role: 'admin' | 'operator' | 'viewer'
  isActive: boolean
  lastLogin?: string
  createdAt: string
}

// ── Helpers ────────────────────────────────────────────────────────────────

const roleConfig: Record<string, { label: string; color: string; desc: string }> = {
  admin: {
    label: 'Admin',
    color: 'bg-purple-100 text-purple-700 border-purple-200',
    desc: 'Akses penuh',
  },
  operator: {
    label: 'Operator',
    color: 'bg-amber-100 text-amber-700 border-amber-200',
    desc: 'Kelola transaksi & user',
  },
  viewer: {
    label: 'Viewer',
    color: 'bg-slate-100 text-slate-600 border-slate-200',
    desc: 'Hanya lihat',
  },
}

// ── Component ──────────────────────────────────────────────────────────────

export default function AdminsPage() {
  // Data state
  const [admins, setAdmins] = useState<Admin[]>([])
  const [loading, setLoading] = useState(true)

  // Dialog state
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingAdmin, setEditingAdmin] = useState<Admin | null>(null)
  const [saving, setSaving] = useState(false)

  // Form state
  const [formUsername, setFormUsername] = useState('')
  const [formFullName, setFormFullName] = useState('')
  const [formPassword, setFormPassword] = useState('')
  const [formRole, setFormRole] = useState<'admin' | 'operator' | 'viewer'>('viewer')
  const [formIsActive, setFormIsActive] = useState(true)

  // Delete dialog
  const [deleteTarget, setDeleteTarget] = useState<Admin | null>(null)
  const [deleting, setDeleting] = useState(false)

  // ── Fetch admins ─────────────────────────────────────────────────────────

  const fetchAdmins = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/admin')
      const json = await res.json()
      if (Array.isArray(json)) {
        setAdmins(json)
      } else if (Array.isArray(json.data)) {
        setAdmins(json.data)
      }
    } catch {
      // silently fail
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchAdmins()
  }, [fetchAdmins])

  // ── Stats ────────────────────────────────────────────────────────────────

  const totalAdmins = admins.length
  const activeAdmins = admins.filter((a) => a.isActive).length
  const inactiveAdmins = admins.filter((a) => !a.isActive).length

  // ── Handlers ─────────────────────────────────────────────────────────────

  const resetForm = () => {
    setFormUsername('')
    setFormFullName('')
    setFormPassword('')
    setFormRole('viewer')
    setFormIsActive(true)
  }

  const openAddDialog = () => {
    setEditingAdmin(null)
    resetForm()
    setDialogOpen(true)
  }

  const openEditDialog = (admin: Admin) => {
    setEditingAdmin(admin)
    setFormUsername(admin.username)
    setFormFullName(admin.fullName)
    setFormPassword('')
    setFormRole(admin.role)
    setFormIsActive(admin.isActive)
    setDialogOpen(true)
  }

  const handleSave = async () => {
    if (!formUsername.trim() || !formFullName.trim()) return
    if (!editingAdmin && !formPassword.trim()) return

    setSaving(true)
    try {
      if (editingAdmin) {
        const body: Record<string, unknown> = {
          id: editingAdmin.id,
          fullName: formFullName.trim(),
          role: formRole,
          isActive: formIsActive,
        }
        if (formPassword.trim()) {
          body.password = formPassword.trim()
        }
        await fetch('/api/admin', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        })
      } else {
        await fetch('/api/admin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: formUsername.trim(),
            password: formPassword.trim(),
            fullName: formFullName.trim(),
            role: formRole,
          }),
        })
      }
      setDialogOpen(false)
      fetchAdmins()
    } catch {
      // silently fail
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await fetch(`/api/admin?id=${deleteTarget.id}`, { method: 'DELETE' })
      setDeleteTarget(null)
      fetchAdmins()
    } catch {
      // silently fail
    } finally {
      setDeleting(false)
    }
  }

  // ── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-emerald-100">
            <Shield className="w-5 h-5 text-emerald-600" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Manajemen Admin</h1>
            <p className="text-sm text-muted-foreground">
              Kelola akun admin dan hak akses
            </p>
          </div>
        </div>
        <Button onClick={openAddDialog} className="bg-emerald-600 hover:bg-emerald-700">
          <Plus className="w-4 h-4 mr-2" />
          Tambah Admin
        </Button>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center gap-4">
            <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-emerald-50">
              <Users className="w-5 h-5 text-emerald-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Total Admin</p>
              <p className="text-2xl font-bold">{totalAdmins}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-4">
            <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-green-50">
              <UserCheck className="w-5 h-5 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Aktif</p>
              <p className="text-2xl font-bold text-green-600">{activeAdmins}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-4">
            <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-red-50">
              <UserX className="w-5 h-5 text-red-500" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Nonaktif</p>
              <p className="text-2xl font-bold text-red-500">{inactiveAdmins}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto max-h-[32rem] overflow-y-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="min-w-[140px]">Username</TableHead>
                  <TableHead className="min-w-[180px]">Nama Lengkap</TableHead>
                  <TableHead className="min-w-[160px]">Role</TableHead>
                  <TableHead className="min-w-[100px]">Status</TableHead>
                  <TableHead className="min-w-[160px]">Terakhir Login</TableHead>
                  <TableHead className="text-right min-w-[100px]">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-36" /></TableCell>
                      <TableCell><Skeleton className="h-5 w-20" /></TableCell>
                      <TableCell><Skeleton className="h-5 w-16" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                      <TableCell><Skeleton className="h-8 w-20 ml-auto" /></TableCell>
                    </TableRow>
                  ))
                ) : admins.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-12 text-muted-foreground">
                      Tidak ada data admin
                    </TableCell>
                  </TableRow>
                ) : (
                  admins.map((admin) => {
                    const rc = roleConfig[admin.role] || roleConfig.viewer
                    return (
                      <TableRow key={admin.id}>
                        <TableCell>
                          <code className="font-mono text-sm bg-muted px-2 py-0.5 rounded">
                            {admin.username}
                          </code>
                        </TableCell>
                        <TableCell className="font-medium">{admin.fullName}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className={rc.color}>
                            {rc.label}
                          </Badge>
                          <span className="ml-2 text-xs text-muted-foreground hidden sm:inline">
                            {rc.desc}
                          </span>
                        </TableCell>
                        <TableCell>
                          {admin.isActive ? (
                            <Badge className="bg-green-100 text-green-700 border-green-200 hover:bg-green-100">
                              Aktif
                            </Badge>
                          ) : (
                            <Badge className="bg-red-100 text-red-600 border-red-200 hover:bg-red-100">
                              Nonaktif
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {admin.lastLogin ? formatDate(admin.lastLogin) : '-'}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-muted-foreground hover:text-blue-600"
                              onClick={() => openEditDialog(admin)}
                              title="Edit"
                            >
                              <Pencil className="w-4 h-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-muted-foreground hover:text-red-600"
                              onClick={() => setDeleteTarget(admin)}
                              title="Hapus"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })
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
            <DialogTitle>
              {editingAdmin ? 'Edit Admin' : 'Tambah Admin'}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {/* Username */}
            <div className="space-y-2">
              <Label htmlFor="admin-username">
                Username <span className="text-red-500">*</span>
              </Label>
              <Input
                id="admin-username"
                placeholder="Masukkan username"
                value={formUsername}
                onChange={(e) => setFormUsername(e.target.value)}
                disabled={!!editingAdmin}
                className={editingAdmin ? 'bg-muted' : ''}
              />
              {editingAdmin && (
                <p className="text-xs text-muted-foreground">Username tidak dapat diubah</p>
              )}
            </div>

            {/* Full Name */}
            <div className="space-y-2">
              <Label htmlFor="admin-fullname">
                Nama Lengkap <span className="text-red-500">*</span>
              </Label>
              <Input
                id="admin-fullname"
                placeholder="Masukkan nama lengkap"
                value={formFullName}
                onChange={(e) => setFormFullName(e.target.value)}
              />
            </div>

            {/* Password */}
            <div className="space-y-2">
              <Label htmlFor="admin-password">
                Password {editingAdmin ? '' : <span className="text-red-500">*</span>}
              </Label>
              <Input
                id="admin-password"
                type="password"
                placeholder={editingAdmin ? 'Kosongkan = tidak diubah' : 'Masukkan password'}
                value={formPassword}
                onChange={(e) => setFormPassword(e.target.value)}
              />
              {editingAdmin && (
                <p className="text-xs text-muted-foreground">
                  Kosongkan jika tidak ingin mengubah password
                </p>
              )}
            </div>

            {/* Role */}
            <div className="space-y-2">
              <Label>Role</Label>
              <Select value={formRole} onValueChange={(v) => setFormRole(v as 'admin' | 'operator' | 'viewer')}>
                <SelectTrigger>
                  <SelectValue placeholder="Pilih role" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="admin">
                    <div className="flex flex-col">
                      <span>Admin</span>
                      <span className="text-xs text-muted-foreground">Akses penuh</span>
                    </div>
                  </SelectItem>
                  <SelectItem value="operator">
                    <div className="flex flex-col">
                      <span>Operator</span>
                      <span className="text-xs text-muted-foreground">Kelola transaksi & user</span>
                    </div>
                  </SelectItem>
                  <SelectItem value="viewer">
                    <div className="flex flex-col">
                      <span>Viewer</span>
                      <span className="text-xs text-muted-foreground">Hanya lihat</span>
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Status Active */}
            <div className="flex items-center justify-between rounded-lg border p-3">
              <div className="space-y-0.5">
                <Label htmlFor="admin-active">Status Aktif</Label>
                <p className="text-xs text-muted-foreground">
                  Nonaktifkan untuk menonaktifkan akses login
                </p>
              </div>
              <Switch
                id="admin-active"
                checked={formIsActive}
                onCheckedChange={setFormIsActive}
              />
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
              disabled={
                saving ||
                !formUsername.trim() ||
                !formFullName.trim() ||
                (!editingAdmin && !formPassword.trim())
              }
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {saving ? 'Menyimpan...' : 'Simpan'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Admin</AlertDialogTitle>
            <AlertDialogDescription>
              Apakah Anda yakin ingin menghapus admin{' '}
              <span className="font-semibold">{deleteTarget?.username}</span> ({deleteTarget?.fullName})?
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