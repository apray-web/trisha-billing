'use client'

import { useState, useEffect, useCallback } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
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
import { Search, Receipt, Filter, Download, Calendar, ChevronLeft, ChevronRight } from 'lucide-react'
import { formatRupiah, formatDate } from '@/lib/format'

interface Transaction {
  id: string
  type: string
  amount: number
  status: string
  notes: string | null
  createdAt: string
  customer?: { id: string; name: string } | null
  plan?: { id: string; name: string } | null
  voucher?: { id: string; code: string } | null
  pppoeUser?: { id: string; username: string } | null
}

interface TransactionResponse {
  data: Transaction[]
  total: number
  page: number
  limit: number
  totalRevenue: number
}

const TYPE_LABELS: Record<string, string> = {
  VOUCHER_PURCHASE: 'Pembelian Voucher',
  PPPOE_SUBSCRIPTION: 'Langganan PPPoE',
  TOPUP: 'Top Up',
}

const STATUS_VARIANTS: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  SUCCESS: 'default',
  FAILED: 'destructive',
  REFUNDED: 'secondary',
}

const STATUS_COLORS: Record<string, string> = {
  SUCCESS: 'bg-emerald-100 text-emerald-800 hover:bg-emerald-100',
  FAILED: 'bg-red-100 text-red-800 hover:bg-red-100',
  REFUNDED: 'bg-amber-100 text-amber-800 hover:bg-amber-100',
}

export default function TransactionsPage() {
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [total, setTotal] = useState(0)
  const [totalRevenue, setTotalRevenue] = useState(0)
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const limit = 20

  // Filters
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')

  const totalPages = Math.ceil(total / limit)

  const fetchTransactions = useCallback(async (currentPage: number) => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      params.set('page', String(currentPage))
      params.set('limit', String(limit))
      if (typeFilter) params.set('type', typeFilter)
      if (statusFilter) params.set('status', statusFilter)
      if (startDate) params.set('startDate', startDate)
      if (endDate) params.set('endDate', endDate)

      const res = await fetch(`/api/transactions?${params.toString()}`)
      const json: TransactionResponse = await res.json()
      setTransactions(json.data)
      setTotal(json.total)
      setTotalRevenue(json.totalRevenue)
    } catch {
      // silently handle
    } finally {
      setLoading(false)
    }
  }, [typeFilter, statusFilter, startDate, endDate])

  useEffect(() => {
    fetchTransactions(page)
  }, [page, fetchTransactions])

  const handleFilter = () => {
    setPage(1)
    fetchTransactions(1)
  }

  const handleReset = () => {
    setSearch('')
    setTypeFilter('')
    setStatusFilter('')
    setStartDate('')
    setEndDate('')
    setPage(1)
  }

  const filteredTransactions = transactions.filter((t) => {
    if (!search) return true
    const q = search.toLowerCase()
    return (
      t.id.toLowerCase().includes(q) ||
      t.customer?.name.toLowerCase().includes(q) ||
      t.notes?.toLowerCase().includes(q) ||
      t.voucher?.code.toLowerCase().includes(q) ||
      t.pppoeUser?.username.toLowerCase().includes(q)
    )
  })

  const formatType = (type: string): string => {
    return TYPE_LABELS[type] || type
  }

  const truncateId = (id: string): string => {
    return id.length > 10 ? `${id.slice(0, 5)}...${id.slice(-5)}` : id
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-primary/10 p-2.5">
            <Receipt className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Riwayat Transaksi</h1>
            <p className="text-sm text-muted-foreground">
              Total Pendapatan:{' '}
              <span className="font-semibold text-emerald-600">
                {formatRupiah(totalRevenue)}
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <Card>
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-6">
            {/* Search */}
            <div className="space-y-1.5 lg:col-span-2">
              <Label className="text-xs font-medium text-muted-foreground">
                <Search className="mr-1 inline h-3 w-3" />
                Cari
              </Label>
              <Input
                placeholder="ID, pelanggan, catatan..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            {/* Type Filter */}
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-muted-foreground">Tipe</Label>
              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="Semua" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">Semua</SelectItem>
                  <SelectItem value="VOUCHER_PURCHASE">Pembelian Voucher</SelectItem>
                  <SelectItem value="PPPOE_SUBSCRIPTION">Langganan PPPoE</SelectItem>
                  <SelectItem value="TOPUP">Top Up</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Status Filter */}
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-muted-foreground">Status</Label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="Semua" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">Semua</SelectItem>
                  <SelectItem value="SUCCESS">Sukses</SelectItem>
                  <SelectItem value="FAILED">Gagal</SelectItem>
                  <SelectItem value="REFUNDED">Refund</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Date Range */}
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-muted-foreground">
                <Calendar className="mr-1 inline h-3 w-3" />
                Mulai Tanggal
              </Label>
              <Input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-muted-foreground">
                Sampai Tanggal
              </Label>
              <Input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </div>

          <div className="mt-4 flex gap-2">
            <Button onClick={handleFilter} size="sm">
              <Filter className="mr-1.5 h-4 w-4" />
              Filter
            </Button>
            <Button onClick={handleReset} variant="outline" size="sm">
              Reset
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardContent className="pt-6">
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[100px]">ID</TableHead>
                  <TableHead className="w-[140px]">Tanggal</TableHead>
                  <TableHead>Tipe</TableHead>
                  <TableHead className="text-right">Jumlah</TableHead>
                  <TableHead>Pelanggan</TableHead>
                  <TableHead className="w-[100px]">Status</TableHead>
                  <TableHead className="hidden md:table-cell">Catatan</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  // Skeleton loading
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell>
                        <Skeleton className="h-4 w-[80px]" />
                      </TableCell>
                      <TableCell>
                        <Skeleton className="h-4 w-[120px]" />
                      </TableCell>
                      <TableCell>
                        <Skeleton className="h-4 w-[130px]" />
                      </TableCell>
                      <TableCell>
                        <Skeleton className="ml-auto h-4 w-[80px]" />
                      </TableCell>
                      <TableCell>
                        <Skeleton className="h-4 w-[100px]" />
                      </TableCell>
                      <TableCell>
                        <Skeleton className="h-5 w-[60px]" />
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        <Skeleton className="h-4 w-[150px]" />
                      </TableCell>
                    </TableRow>
                  ))
                ) : filteredTransactions.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="h-32 text-center">
                      <div className="flex flex-col items-center gap-2 text-muted-foreground">
                        <Receipt className="h-8 w-8 opacity-40" />
                        <p>Tidak ada transaksi ditemukan</p>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredTransactions.map((tx) => (
                    <TableRow key={tx.id} className="group">
                      <TableCell className="font-mono text-xs">
                        <span title={tx.id}>{truncateId(tx.id)}</span>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {formatDate(tx.createdAt)}
                      </TableCell>
                      <TableCell>
                        <span className="text-sm font-medium">{formatType(tx.type)}</span>
                      </TableCell>
                      <TableCell className="text-right font-mono text-sm font-semibold tabular-nums">
                        {formatRupiah(tx.amount)}
                      </TableCell>
                      <TableCell className="text-sm">
                        {tx.customer?.name || tx.pppoeUser?.username || '-'}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={STATUS_VARIANTS[tx.status] || 'outline'}
                          className={`${STATUS_COLORS[tx.status] || ''} border-0`}
                        >
                          {tx.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="hidden max-w-[200px] truncate text-sm text-muted-foreground md:table-cell">
                        {tx.notes || '-'}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {/* Pagination */}
          <div className="mt-4 flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Menampilkan{' '}
              <span className="font-medium">
                {(page - 1) * limit + 1}
              </span>
              {' '}-{' '}
              <span className="font-medium">
                {Math.min(page * limit, total)}
              </span>
              {' '}dari{' '}
              <span className="font-medium">{total}</span>{' '}
              transaksi
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="h-4 w-4" />
                <span className="sr-only">Halaman sebelumnya</span>
              </Button>
              <span className="text-sm font-medium">
                {page} / {totalPages || 1}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                <ChevronRight className="h-4 w-4" />
                <span className="sr-only">Halaman berikutnya</span>
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
