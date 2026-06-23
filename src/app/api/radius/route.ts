import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'

export async function GET() {
  try {
    const config = await db.radiusConfig.findFirst()
    // Don't return secret to client
    if (config) {
      const { secret: _, ...safeConfig } = config
      return NextResponse.json(safeConfig)
    }
    return NextResponse.json(null)
  } catch {
    return NextResponse.json({ error: 'Failed to fetch config' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { serverName, ipAddress, authPort, acctPort, secret, nasIp, coaPort, isEnabled } = body

    if (!secret) {
      return NextResponse.json({ error: 'Shared Secret wajib diisi' }, { status: 400 })
    }

    const existing = await db.radiusConfig.findFirst()
    let config
    if (existing) {
      config = await db.radiusConfig.update({
        where: { id: existing.id },
        data: {
          serverName: serverName || existing.serverName,
          ipAddress: ipAddress || existing.ipAddress,
          authPort: authPort ? parseInt(authPort) : existing.authPort,
          acctPort: acctPort ? parseInt(acctPort) : existing.acctPort,
          secret,
          nasIp: nasIp !== undefined ? nasIp : existing.nasIp,
          coaPort: coaPort ? parseInt(coaPort) : existing.coaPort,
          isEnabled: isEnabled !== undefined ? isEnabled : existing.isEnabled,
        }
      })
    } else {
      config = await db.radiusConfig.create({
        data: {
          serverName: serverName || 'Trisha Multi Digital RADIUS',
          ipAddress: ipAddress || '0.0.0.0',
          authPort: authPort ? parseInt(authPort) : 1812,
          acctPort: acctPort ? parseInt(acctPort) : 1813,
          secret,
          nasIp: nasIp || null,
          coaPort: coaPort ? parseInt(coaPort) : 3799,
          isEnabled: isEnabled !== undefined ? isEnabled : false,
        }
      })
    }

    // Don't return secret
    const { secret: _, ...safeConfig } = config
    return NextResponse.json(safeConfig)
  } catch {
    return NextResponse.json({ error: 'Failed to save config' }, { status: 500 })
  }
}