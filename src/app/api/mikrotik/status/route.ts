import { db } from '@/lib/db'
import { NextResponse } from 'next/server'

export async function GET() {
  try {
    const config = await db.mikrotikConfig.findFirst({
      select: { id: true, name: true, host: true, port: true, apiPort: true, username: true, isActive: true, lastSync: true, lastStatus: true }
    })

    let system = null
    if (config) {
      try {
        const res = await fetch('/?XTransformPort=3010/system/resource')
        if (res.ok) system = await res.json()
      } catch {
        // Bridge service not available
      }
    }

    return NextResponse.json({ config, system })
  } catch {
    return NextResponse.json({ error: 'Failed to fetch status' }, { status: 500 })
  }
}