import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'

export async function GET() {
  try {
    const config = await db.mikrotikConfig.findFirst()
    return NextResponse.json(config || null)
  } catch {
    return NextResponse.json({ error: 'Failed to fetch config' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { name, host, port, username, password } = body

    if (!host || !username || !password) {
      return NextResponse.json({ error: 'Host, username, dan password wajib diisi' }, { status: 400 })
    }

    const existing = await db.mikrotikConfig.findFirst()
    let config
    if (existing) {
      config = await db.mikrotikConfig.update({
        where: { id: existing.id },
        data: {
          name: name || existing.name,
          host,
          port: port ? parseInt(port) : existing.port,
          username,
          password,
          apiPort: port ? parseInt(port) : existing.apiPort,
        }
      })
    } else {
      config = await db.mikrotikConfig.create({
        data: {
          name: name || 'MikroTik Utama',
          host,
          port: port ? parseInt(port) : 8728,
          apiPort: port ? parseInt(port) : 8728,
          username,
          password,
        }
      })
    }

    // Don't return password to client
    const { password: _, ...safeConfig } = config
    return NextResponse.json(safeConfig)
  } catch {
    return NextResponse.json({ error: 'Failed to save config' }, { status: 500 })
  }
}