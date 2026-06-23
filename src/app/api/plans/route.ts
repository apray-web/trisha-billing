import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'

export async function GET() {
  try {
    const plans = await db.plan.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        _count: { select: { vouchers: true, pppoeUsers: true, transactions: true } }
      }
    })
    return NextResponse.json(plans)
  } catch {
    return NextResponse.json({ error: 'Failed to fetch plans' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { name, type, price, duration, bandwidthUp, bandwidthDown, dataLimit } = body

    if (!name || !type || price === undefined || !duration || !bandwidthUp || !bandwidthDown) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    const plan = await db.plan.create({
      data: {
        name,
        type,
        price: parseFloat(price),
        duration: parseInt(duration),
        bandwidthUp,
        bandwidthDown,
        dataLimit: dataLimit ? parseInt(dataLimit) : null,
      }
    })
    return NextResponse.json(plan, { status: 201 })
  } catch {
    return NextResponse.json({ error: 'Failed to create plan' }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json()
    const { id, name, type, price, duration, bandwidthUp, bandwidthDown, dataLimit, isActive } = body

    if (!id) {
      return NextResponse.json({ error: 'ID is required' }, { status: 400 })
    }

    const plan = await db.plan.update({
      where: { id },
      data: {
        ...(name && { name }),
        ...(type && { type }),
        ...(price !== undefined && { price: parseFloat(price) }),
        ...(duration && { duration: parseInt(duration) }),
        ...(bandwidthUp && { bandwidthUp }),
        ...(bandwidthDown && { bandwidthDown }),
        ...(dataLimit !== undefined && { dataLimit: dataLimit ? parseInt(dataLimit) : null }),
        ...(isActive !== undefined && { isActive }),
      }
    })
    return NextResponse.json(plan)
  } catch {
    return NextResponse.json({ error: 'Failed to update plan' }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')
    if (!id) {
      return NextResponse.json({ error: 'ID is required' }, { status: 400 })
    }
    await db.plan.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json({ error: 'Failed to delete plan' }, { status: 500 })
  }
}