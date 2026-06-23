export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount)
}

export function formatDate(date: string | Date): string {
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(date))
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} Menit`
  if (minutes < 1440) return `${Math.floor(minutes / 60)} Jam`
  if (minutes < 43200) return `${Math.floor(minutes / 1440)} Hari`
  return `${Math.floor(minutes / 43200)} Bulan`
}

export function getDurationLabel(minutes: number): string {
  if (minutes < 60) return `${minutes}m`
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h`
  if (minutes < 43200) return `${Math.floor(minutes / 1440)}d`
  return `${Math.floor(minutes / 43200)}mo`
}