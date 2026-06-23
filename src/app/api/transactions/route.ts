import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')
    const type = searchParams.get('type')
    const status = searchParams.get('status')
    const startDate = searchParams.get('startDate')
    const endDate = searchParams.get('endDate')

    const where: Record<string, unknown> = {}
    if (type) where.type = type
    if (status) where.status = status
    if (startDate || endDate) {
      where.createdAt = {}
      if (startDate) (where.createdAt as Record<string, unknown>).gte = new Date(startDate)
      if (endDate) (where.createdAt as Record<string, unknown>).lte = new Date(endDate)
    }

    const [transactions, total] = await Promise.all([
      db.transaction.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          plan: true,
          customer: true,
          voucher: { include: { plan: true } },
          pppoeUser: true,
        }
      }),
      db.transaction.count({ where })
    ])

    const revenueResult = await db.transaction.aggregate({
      _sum: { amount: true },
      where: {
        status: 'SUCCESS',
        ...(startDate && { createdAt: { gte: new Date(startDate) } }),
        ...(endDate && { createdAt: { lte: new Date(endDate) } }),
      }
    })

    return NextResponse.json({
      data: transactions,
      total,
      page,
      limit,
      totalRevenue: revenueResult._sum.amount || 0
    })
  } catch {
    return NextResponse.json({ error: 'Failed to fetch transactions' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { type, amount, planId, customerId, voucherId, pppoeUserId, notes } = body

    if (!type || amount === undefined) {
      return NextResponse.json({ error: 'type and amount are required' }, { status: 400 })
    }

    const transaction = await db.transaction.create({
      data: {
        type,
        amount: parseFloat(amount),
        planId: planId || null,
        customerId: customerId || null,
        voucherId: voucherId || null,
        pppoeUserId: pppoeUserId || null,
        notes: notes || null,
        status: 'SUCCESS',
      },
      include: { plan: true, customer: true }
    })
    return NextResponse.json(transaction, { status: 201 })
  } catch {
    return NextResponse.json({ error: 'Failed to create transaction' }, { status: 500 })
  }
}