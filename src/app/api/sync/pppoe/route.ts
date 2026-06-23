import { db } from '@/lib/db'
import { NextResponse } from 'next/server'

export async function POST() {
  try {
    const users = await db.pPPoEUser.findMany({
      where: { status: 'ACTIVE' },
      include: { plan: true },
    })

    const syncData = users.map(u => ({
      username: u.username,
      password: u.password,
      profile: u.plan.name.replace(/\s+/g, '-').toLowerCase(),
      planName: u.plan.name,
      expiresAt: u.expiresAt?.toISOString() || '',
    }))

    const startTime = Date.now()

    try {
      const res = await fetch('/?XTransformPort=3010/sync/pppoe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ users: syncData }),
      })

      const data = await res.json()
      const duration = Date.now() - startTime

      // Update synced flag
      if (data.success) {
        await db.pPPoEUser.updateMany({
          where: { status: 'ACTIVE' },
          data: { syncedToMikrotik: true },
        })
      }

      // Log the sync
      await db.syncLog.create({
        data: {
          type: 'PPPOE_SYNC',
          direction: 'TO_MIKROTIK',
          status: data.success ? 'SUCCESS' : 'FAILED',
          totalItems: users.length,
          successItems: data.synced || 0,
          failedItems: data.failed || 0,
          errorMessage: data.error || null,
          duration,
        }
      })

      // Update MikroTik lastSync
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
          type: 'PPPOE_SYNC',
          direction: 'TO_MIKROTIK',
          status: 'FAILED',
          totalItems: users.length,
          successItems: 0,
          failedItems: users.length,
          errorMessage: 'MikroTik bridge service tidak tersedia',
          duration: Date.now() - startTime,
        }
      })
      return NextResponse.json({ success: false, error: 'Bridge service tidak tersedia' }, { status: 503 })
    }
  } catch {
    return NextResponse.json({ error: 'Gagal sinkronisasi PPPoE' }, { status: 500 })
  }
}