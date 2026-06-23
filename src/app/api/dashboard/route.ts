import { db } from '@/lib/db'
import { NextResponse } from 'next/server'

export async function GET() {
  try {
    const [
      totalPlans,
      totalVouchers,
      availableVouchers,
      usedVouchers,
      totalPPPoEUsers,
      activePPPoEUsers,
      totalCustomers,
      totalTransactions,
      revenueResult,
      recentTransactions,
      vouchersByPlan,
      monthlyRevenue,
      isolatedCount,
      pendingIsolirCount,
      isolatedCustomers,
    ] = await Promise.all([
      db.plan.count(),
      db.hotspotVoucher.count(),
      db.hotspotVoucher.count({ where: { status: 'AVAILABLE' } }),
      db.hotspotVoucher.count({ where: { status: 'USED' } }),
      db.pPPoEUser.count(),
      db.pPPoEUser.count({ where: { status: 'ACTIVE' } }),
      db.customer.count(),
      db.transaction.count({ where: { status: 'SUCCESS' } }),
      db.transaction.aggregate({
        _sum: { amount: true },
        where: { status: 'SUCCESS' }
      }),
      db.transaction.findMany({
        take: 10,
        orderBy: { createdAt: 'desc' },
        include: { plan: true, customer: true, voucher: true, pppoeUser: true }
      }),
      db.plan.findMany({
        include: {
          _count: { select: { vouchers: true, pppoeUsers: true } }
        }
      }),
      // Get last 7 days of transactions for chart
      db.transaction.findMany({
        where: {
          status: 'SUCCESS',
          createdAt: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) }
        },
        select: { amount: true, createdAt: true, type: true }
      }),
      db.pPPoEUser.count({ where: { isIsolated: true } }),
      db.pPPoEUser.count({
        where: {
          status: 'ACTIVE',
          isIsolated: false,
          expiresAt: { lt: new Date() },
        },
      }),
      db.customer.count({ where: { isIsolated: true } }),
    ])

    // Group monthly revenue
    const monthlyData: Record<string, number> = {}
    monthlyRevenue.forEach(t => {
      const key = t.createdAt.toISOString().slice(0, 10)
      monthlyData[key] = (monthlyData[key] || 0) + t.amount
    })

    const chartData = Object.entries(monthlyData)
      .map(([date, revenue]) => ({ date, revenue: Math.round(revenue) }))
      .sort((a, b) => a.date.localeCompare(b.date))

    // Transaction type breakdown
    const typeBreakdown = await db.transaction.groupBy({
      by: ['type'],
      _count: { id: true },
      _sum: { amount: true },
      where: { status: 'SUCCESS' }
    })

    return NextResponse.json({
      totalPlans,
      totalVouchers,
      availableVouchers,
      usedVouchers,
      totalPPPoEUsers,
      activePPPoEUsers,
      totalCustomers,
      totalTransactions,
      totalRevenue: revenueResult._sum.amount || 0,
      recentTransactions,
      vouchersByPlan,
      chartData,
      typeBreakdown,
      isolatedCount,
      pendingIsolirCount,
      isolatedCustomers,
    })
  } catch (error) {
    console.error('Dashboard error:', error)
    return NextResponse.json({ error: 'Failed to fetch dashboard data' }, { status: 500 })
  }
}