import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status')
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')
    const search = searchParams.get('search')

    const where: Record<string, unknown> = {}
    if (status) where.status = status
    if (search) where.username = { contains: search, mode: 'insensitive' as const }

    const [users, total] = await Promise.all([
      db.pPPoEUser.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: { plan: true, customer: true }
      }),
      db.pPPoEUser.count({ where })
    ])

    return NextResponse.json({ data: users, total, page, limit })
  } catch {
    return NextResponse.json({ error: 'Failed to fetch PPPoE users' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { username, password, planId, customerId } = body

    if (!username || !password || !planId) {
      return NextResponse.json({ error: 'username, password, and planId are required' }, { status: 400 })
    }

    const plan = await db.plan.findUnique({ where: { id: planId } })
    if (!plan) {
      return NextResponse.json({ error: 'Plan not found' }, { status: 404 })
    }

    const existing = await db.pPPoEUser.findUnique({ where: { username } })
    if (existing) {
      return NextResponse.json({ error: 'Username already exists' }, { status: 409 })
    }

    const now = new Date()
    const expiresAt = new Date(now.getTime() + plan.duration * 60 * 1000)

    const user = await db.pPPoEUser.create({
      data: {
        username,
        password,
        planId,
        customerId: customerId || null,
        status: 'ACTIVE',
        expiresAt,
      },
      include: { plan: true, customer: true }
    })

    await db.transaction.create({
      data: {
        type: 'PPPOE_SUBSCRIPTION',
        amount: plan.price,
        planId,
        pppoeUserId: user.id,
        customerId: customerId || null,
        status: 'SUCCESS',
        notes: `PPPoE subscription: ${username} - ${plan.name}`,
      }
    })

    return NextResponse.json(user, { status: 201 })
  } catch {
    return NextResponse.json({ error: 'Failed to create PPPoE user' }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json()
    const { id, password, status, planId, customerId } = body

    if (!id) {
      return NextResponse.json({ error: 'ID is required' }, { status: 400 })
    }

    if (planId) {
      const plan = await db.plan.findUnique({ where: { id: planId } })
      if (plan) {
        const expiresAt = new Date(Date.now() + plan.duration * 60 * 1000)
        const user = await db.pPPoEUser.update({
          where: { id },
          data: {
            ...(password && { password }),
            ...(status && { status }),
            ...(planId && { planId }),
            ...(customerId !== undefined && { customerId: customerId || null }),
            expiresAt,
          },
          include: { plan: true, customer: true }
        })
        return NextResponse.json(user)
      }
    }

    const user = await db.pPPoEUser.update({
      where: { id },
      data: {
        ...(password && { password }),
        ...(status && { status }),
        ...(planId && { planId }),
        ...(customerId !== undefined && { customerId: customerId || null }),
      },
      include: { plan: true, customer: true }
    })
    return NextResponse.json(user)
  } catch {
    return NextResponse.json({ error: 'Failed to update PPPoE user' }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')
    if (!id) {
      return NextResponse.json({ error: 'ID is required' }, { status: 400 })
    }
    await db.pPPoEUser.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json({ error: 'Failed to delete PPPoE user' }, { status: 500 })
  }
}