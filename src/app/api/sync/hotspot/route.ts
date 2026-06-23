import { db } from '@/lib/db'
import { NextResponse } from 'next/server'

export async function POST() {
  try {
    const vouchers = await db.hotspotVoucher.findMany({
      where: { status: 'AVAILABLE' },
      include: { plan: true },
    })

    const syncData = vouchers.map(v => ({
      code: v.code,
      profile: v.plan.name.replace(/\s+/g, '-').toLowerCase(),
      planName: v.plan.name,
      expiresAt: v.expiresAt?.toISOString() || '',
      dataLimit: v.plan.dataLimit,
    }))

    const startTime = Date.now()

    try {
      const res = await fetch('/?XTransformPort=3010/sync/hotspot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vouchers: syncData }),
      })

      const data = await res.json()
      const duration = Date.now() - startTime

      await db.syncLog.create({
        data: {
          type: 'HOTSPOT_SYNC',
          direction: 'TO_MIKROTIK',
          status: data.success ? 'SUCCESS' : 'FAILED',
          totalItems: vouchers.length,
          successItems: data.synced || 0,
          failedItems: data.failed || 0,
          errorMessage: data.error || null,
          duration,
        }
      })

      const config = await db.mikrotikConfig.findFirst()
      if (config) {
        await db.mikrotikConfig.update({
          where: { id: config.id },
          data: { lastSync: new Date(), lastStatus: 'CONNECTED' }
        })
      }

      return NextResponse.json({ ...data, duration })
    } catch {
      await db.syncLog.create({
        data: {
          type: 'HOTSPOT_SYNC',
          direction: 'TO_MIKROTIK',
          status: 'FAILED',
          totalItems: vouchers.length,
          successItems: 0,
          failedItems: vouchers.length,
          errorMessage: 'MikroTik bridge service tidak tersedia',
          duration: Date.now() - startTime,
        }
      })
      return NextResponse.json({ success: false, error: 'Bridge service tidak tersedia' }, { status: 503 })
    }
  } catch {
    return NextResponse.json({ error: 'Gagal sinkronisasi voucher' }, { status: 500 })
  }
}