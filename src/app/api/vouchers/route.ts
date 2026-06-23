import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'

function generateVoucherCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let code = ''
  for (let i = 0; i < 8; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length))
  }
  return code
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status')
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')
    const search = searchParams.get('search')

    const where: Record<string, unknown> = {}
    if (status) where.status = status
    if (search) where.code = { contains: search, mode: 'insensitive' as const }

    const [vouchers, total] = await Promise.all([
      db.hotspotVoucher.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: { plan: true }
      }),
      db.hotspotVoucher.count({ where })
    ])

    return NextResponse.json({ data: vouchers, total, page, limit })
  } catch {
    return NextResponse.json({ error: 'Failed to fetch vouchers' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { planId, quantity } = body

    if (!planId || !quantity) {
      return NextResponse.json({ error: 'planId and quantity are required' }, { status: 400 })
    }

    const plan = await db.plan.findUnique({ where: { id: planId } })
    if (!plan) {
      return NextResponse.json({ error: 'Plan not found' }, { status: 404 })
    }

    const qty = parseInt(quantity)
    const vouchers = []
    const now = new Date()
    const expiresAt = new Date(now.getTime() + plan.duration * 60 * 1000)

    for (let i = 0; i < qty; i++) {
      let code = generateVoucherCode()
      let exists = await db.hotspotVoucher.findUnique({ where: { code } })
      while (exists) {
        code = generateVoucherCode()
        exists = await db.hotspotVoucher.findUnique({ where: { code } })
      }

      const voucher = await db.hotspotVoucher.create({
        data: {
          code,
          planId,
          expiresAt,
          status: 'AVAILABLE',
        },
        include: { plan: true }
      })
      vouchers.push(voucher)
    }

    return NextResponse.json({ data: vouchers, count: qty }, { status: 201 })
  } catch {
    return NextResponse.json({ error: 'Failed to generate vouchers' }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json()
    const { id, status, usedBy } = body

    if (!id) {
      return NextResponse.json({ error: 'ID is required' }, { status: 400 })
    }

    const voucher = await db.hotspotVoucher.update({
      where: { id },
      data: {
        ...(status && { status }),
        ...(usedBy && { usedBy }),
        ...(status === 'USED' && { usedAt: new Date() }),
      },
      include: { plan: true }
    })
    return NextResponse.json(voucher)
  } catch {
    return NextResponse.json({ error: 'Failed to update voucher' }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')
    if (!id) {
      return NextResponse.json({ error: 'ID is required' }, { status: 400 })
    }
    await db.hotspotVoucher.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json({ error: 'Failed to delete voucher' }, { status: 500 })
  }
}