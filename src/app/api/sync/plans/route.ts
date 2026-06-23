import { db } from '@/lib/db'
import { NextResponse } from 'next/server'

export async function POST() {
  try {
    const plans = await db.plan.findMany({
      where: { isActive: true },
    })

    const syncData = plans.map(p => ({
      name: p.name.replace(/\s+/g, '-').toLowerCase(),
      displayName: p.name,
      type: p.type,
      rateUp: p.bandwidthUp,
      rateDown: p.bandwidthDown,
      dataLimit: p.dataLimit,
      duration: p.duration,
    }))

    const startTime = Date.now()

    try {
      const res = await fetch('/?XTransformPort=3010/sync/plans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plans: syncData }),
      })

      const data = await res.json()
      const duration = Date.now() - startTime

      await db.syncLog.create({
        data: {
          type: 'PLAN_SYNC',
          direction: 'TO_MIKROTIK',
          status: data.success ? 'SUCCESS' : 'FAILED',
          totalItems: plans.length,
          successItems: data.synced || 0,
          failedItems: data.failed || 0,
          errorMessage: data.error || null,
          duration,
        }
      })

      return NextResponse.json({ ...data, duration })
    } catch {
      await db.syncLog.create({
        data: {
          type: 'PLAN_SYNC',
          direction: 'TO_MIKROTIK',
          status: 'FAILED',
          totalItems: plans.length,
          successItems: 0,
          failedItems: plans.length,
          errorMessage: 'MikroTik bridge service tidak tersedia',
          duration: Date.now() - startTime,
        }
      })
      return NextResponse.json({ success: false, error: 'Bridge service tidak tersedia' }, { status: 503 })
    }
  } catch {
    return NextResponse.json({ error: 'Gagal sinkronisasi paket' }, { status: 500 })
  }
}