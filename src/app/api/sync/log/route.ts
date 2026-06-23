import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')

    const [logs, total] = await Promise.all([
      db.syncLog.findMany({
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      db.syncLog.count()
    ])

    return NextResponse.json({ data: logs, total, page, limit })
  } catch {
    return NextResponse.json({ error: 'Failed to fetch sync logs' }, { status: 500 })
  }
}