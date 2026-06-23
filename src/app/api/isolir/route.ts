import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'

// GET /api/isolir — list isolated users + summary stats
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')
    const search = searchParams.get('search')
    const showAll = searchParams.get('all') === 'true'

    // Build where clause for isolated users
    const where: Record<string, unknown> = { isIsolated: true }
    if (search) {
      where.OR = [
        { username: { contains: search } },
        { customer: { name: { contains: search } } },
      ]
    }

    const [users, total] = await Promise.all([
      db.pPPoEUser.findMany({
        where,
        orderBy: { isolatedAt: 'desc' },
        skip: (page - 1) * limit,
        take: showAll ? undefined : limit,
        include: { plan: true, customer: true, isolirLogs: { orderBy: { createdAt: 'desc' }, take: 1 } },
      }),
      db.pPPoEUser.count({ where }),
    ])

    // Stats
    const [
      isolatedCount,
      pendingIsolirCount,
      totalActive,
      recentLogs,
    ] = await Promise.all([
      db.pPPoEUser.count({ where: { isIsolated: true } }),
      // Users that are ACTIVE but expired (should be isolated)
      db.pPPoEUser.count({
        where: {
          status: 'ACTIVE',
          isIsolated: false,
          expiresAt: { lt: new Date() },
        },
      }),
      db.pPPoEUser.count({ where: { status: 'ACTIVE' } }),
      db.isolirLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 20,
        include: { pppoeUser: { include: { plan: true, customer: true } } },
      }),
    ])

    return NextResponse.json({
      data: users,
      total,
      page,
      limit,
      stats: {
        isolatedCount,
        pendingIsolirCount,
        totalActive,
      },
      recentLogs,
    })
  } catch (error) {
    console.error('Isolir GET error:', error)
    return NextResponse.json({ error: 'Gagal memuat data isolir' }, { status: 500 })
  }
}

// POST /api/isolir — run auto-isolir (find expired users and isolate them)
export async function POST(request: NextRequest) {
  try {
    const now = new Date()

    // Find all PPPoE users that are ACTIVE but have expired and not yet isolated
    const expiredUsers = await db.pPPoEUser.findMany({
      where: {
        status: 'ACTIVE',
        isIsolated: false,
        expiresAt: { lt: now },
      },
      include: { plan: true, customer: true },
    })

    if (expiredUsers.length === 0) {
      return NextResponse.json({
        message: 'Tidak ada user yang perlu di-isolir',
        isolatedCount: 0,
      })
    }

    const results = []
    const customerIdsToUpdate = new Set<string>()

    for (const user of expiredUsers) {
      // Calculate how many days expired
      const daysExpired = Math.floor(
        (now.getTime() - user.expiresAt!.getTime()) / (1000 * 60 * 60 * 24)
      )

      // Isolate the user
      const updated = await db.pPPoEUser.update({
        where: { id: user.id },
        data: {
          status: 'ISOLATED',
          isIsolated: true,
          isolatedAt: now,
          isolatedReason: `Masa berlaku habis ${daysExpired} hari yang lalu (${user.expiresAt!.toISOString().slice(0, 10)})`,
        },
        include: { plan: true, customer: true },
      })

      // Create isolir log
      await db.isolirLog.create({
        data: {
          pppoeUserId: user.id,
          action: 'ISOLATE',
          reason: updated.isolatedReason,
          triggeredBy: 'AUTO',
        },
      })

      // Track customer for bulk update
      if (user.customerId) {
        customerIdsToUpdate.add(user.customerId)
      }

      results.push({
        id: user.id,
        username: user.username,
        customerName: user.customer?.name || '-',
        planName: user.plan.name,
        expiredAt: user.expiresAt,
      })
    }

    // Update customer isIsolated flag: isolate if ALL their PPPoE users are isolated
    for (const custId of customerIdsToUpdate) {
      const customerUsers = await db.pPPoEUser.findMany({
        where: { customerId: custId },
        select: { isIsolated: true, status: true },
      })

      const allIsolated = customerUsers.every(u => u.isIsolated || u.status === 'DISABLED')
      if (allIsolated && customerUsers.length > 0) {
        await db.customer.update({
          where: { id: custId },
          data: { isIsolated: true },
        })
      }
    }

    return NextResponse.json({
      message: `${results.length} user berhasil di-isolir secara otomatis`,
      isolatedCount: results.length,
      details: results,
    })
  } catch (error) {
    console.error('Auto-isolir error:', error)
    return NextResponse.json({ error: 'Gagal menjalankan auto isolir' }, { status: 500 })
  }
}

// PUT /api/isolir — manual isolir or un-isolir a single user
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json()
    const { id, action, reason } = body // action: 'ISOLATE' or 'UNISOLATE'

    if (!id || !action) {
      return NextResponse.json({ error: 'ID dan action diperlukan' }, { status: 400 })
    }

    if (action === 'ISOLATE') {
      const user = await db.pPPoEUser.findUnique({ where: { id }, include: { customer: true } })
      if (!user) {
        return NextResponse.json({ error: 'User tidak ditemukan' }, { status: 404 })
      }

      const now = new Date()
      const updated = await db.pPPoEUser.update({
        where: { id },
        data: {
          status: 'ISOLATED',
          isIsolated: true,
          isolatedAt: now,
          isolatedReason: reason || 'Diisolir manual oleh admin',
        },
        include: { plan: true, customer: true },
      })

      await db.isolirLog.create({
        data: {
          pppoeUserId: id,
          action: 'ISOLATE',
          reason: reason || 'Diisolir manual oleh admin',
          triggeredBy: 'MANUAL',
        },
      })

      // Check if all customer users are now isolated
      if (user.customerId) {
        const siblingUsers = await db.pPPoEUser.findMany({
          where: { customerId: user.customerId },
          select: { isIsolated: true, status: true },
        })
        const allIsolated = siblingUsers.every(u => u.isIsolated || u.status === 'DISABLED')
        if (allIsolated) {
          await db.customer.update({
            where: { id: user.customerId },
            data: { isIsolated: true },
          })
        }
      }

      return NextResponse.json(updated)

    } else if (action === 'UNISOLATE') {
      const user = await db.pPPoEUser.findUnique({ where: { id }, include: { plan: true, customer: true } })
      if (!user) {
        return NextResponse.json({ error: 'User tidak ditemukan' }, { status: 404 })
      }

      // Un-isolate: extend expiresAt by plan duration from now
      const now = new Date()
      const newExpiresAt = new Date(now.getTime() + user.plan.duration * 60 * 1000)

      const updated = await db.pPPoEUser.update({
        where: { id },
        data: {
          status: 'ACTIVE',
          isIsolated: false,
          isolatedAt: null,
          isolatedReason: null,
          expiresAt: newExpiresAt,
        },
        include: { plan: true, customer: true },
      })

      // Create transaction for the renewal
      await db.transaction.create({
        data: {
          type: 'PPPOE_SUBSCRIPTION',
          amount: user.plan.price,
          planId: user.planId,
          pppoeUserId: id,
          customerId: user.customerId,
          status: 'SUCCESS',
          notes: `Perpanjangan setelah un-isolir: ${user.username} - ${user.plan.name}`,
        },
      })

      await db.isolirLog.create({
        data: {
          pppoeUserId: id,
          action: 'UNISOLATE',
          reason: reason || `Di-aktifkan kembali, diperpanjang hingga ${newExpiresAt.toISOString().slice(0, 10)}`,
          triggeredBy: 'MANUAL',
        },
      })

      // Un-isolate customer if they have at least one active user
      if (user.customerId) {
        await db.customer.update({
          where: { id: user.customerId },
          data: { isIsolated: false },
        })
      }

      return NextResponse.json(updated)

    } else {
      return NextResponse.json({ error: 'Action tidak valid. Gunakan ISOLATE atau UNISOLATE' }, { status: 400 })
    }
  } catch (error) {
    console.error('Isolir PUT error:', error)
    return NextResponse.json({ error: 'Gagal memproses isolir' }, { status: 500 })
  }
}