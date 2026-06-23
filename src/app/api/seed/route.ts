import { db } from '@/lib/db'
import { NextResponse } from 'next/server'

function generateVoucherCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let code = ''
  for (let i = 0; i < 8; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length))
  }
  return code
}

export async function POST() {
  try {
    // Seed default admin if none exists
    const adminCount = await db.admin.count()
    if (adminCount === 0) {
      const { hashPassword } = await import('@/lib/auth')
      const hashedPw = await hashPassword('admin123')
      await db.admin.create({
        data: {
          username: 'admin',
          password: hashedPw,
          fullName: 'Administrator',
          role: 'admin',
        }
      })
    }

    // Seed Plans
    const plansData = [
      { name: 'Hotspot 1 Jam', type: 'HOTSPOT', price: 3000, duration: 60, bandwidthUp: '1M', bandwidthDown: '3M', dataLimit: null },
      { name: 'Hotspot 3 Jam', type: 'HOTSPOT', price: 5000, duration: 180, bandwidthUp: '2M', bandwidthDown: '5M', dataLimit: null },
      { name: 'Hotspot 1 Hari', type: 'HOTSPOT', price: 10000, duration: 1440, bandwidthUp: '2M', bandwidthDown: '5M', dataLimit: 2000 },
      { name: 'Hotspot 1 Minggu', type: 'HOTSPOT', price: 35000, duration: 10080, bandwidthUp: '3M', bandwidthDown: '10M', dataLimit: 10000 },
      { name: 'PPPoE 10 Mbps', type: 'PPPOE', price: 100000, duration: 43200, bandwidthUp: '5M', bandwidthDown: '10M', dataLimit: null },
      { name: 'PPPoE 20 Mbps', type: 'PPPOE', price: 175000, duration: 43200, bandwidthUp: '10M', bandwidthDown: '20M', dataLimit: null },
      { name: 'PPPoE 50 Mbps', type: 'PPPOE', price: 300000, duration: 43200, bandwidthUp: '25M', bandwidthDown: '50M', dataLimit: null },
      { name: 'PPPoE 100 Mbps', type: 'PPPOE', price: 500000, duration: 43200, bandwidthUp: '50M', bandwidthDown: '100M', dataLimit: null },
    ]

    const plans: Awaited<ReturnType<typeof db.plan.create>>[] = []
    for (const p of plansData) {
      const plan = await db.plan.create({ data: p })
      plans.push(plan)
    }

    // Seed Customers
    const customersData = [
      { name: 'Budi Santoso', phone: '081234567890', email: 'budi@email.com', address: 'Jl. Merdeka No. 10' },
      { name: 'Siti Rahayu', phone: '081298765432', email: 'siti@email.com', address: 'Jl. Sudirman No. 25' },
      { name: 'Ahmad Hidayat', phone: '085612345678', email: 'ahmad@email.com', address: 'Jl. Gatot Subroto No. 5' },
      { name: 'Dewi Lestari', phone: '087811223344', email: 'dewi@email.com', address: 'Jl. Diponegoro No. 15' },
      { name: 'Rudi Hartono', phone: '081355667788', email: 'rudi@email.com', address: 'Jl. Ahmad Yani No. 30' },
    ]

    const customers: Awaited<ReturnType<typeof db.customer.create>>[] = []
    for (const c of customersData) {
      const customer = await db.customer.create({ data: c })
      customers.push(customer)
    }

    // Seed Vouchers
    const hotspotPlans = plans.filter(p => p.type === 'HOTSPOT')
    for (let i = 0; i < 50; i++) {
      const plan = hotspotPlans[Math.floor(Math.random() * hotspotPlans.length)]
      let code = generateVoucherCode()
      let exists = await db.hotspotVoucher.findUnique({ where: { code } })
      while (exists) {
        code = generateVoucherCode()
        exists = await db.hotspotVoucher.findUnique({ where: { code } })
      }

      const isUsed = Math.random() < 0.3
      const createdAt = new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000)
      const expiresAt = new Date(createdAt.getTime() + plan.duration * 60 * 1000)

      await db.hotspotVoucher.create({
        data: {
          code,
          planId: plan.id,
          status: isUsed ? 'USED' : (expiresAt < new Date() ? 'EXPIRED' : 'AVAILABLE'),
          usedBy: isUsed ? 'user_' + Math.floor(Math.random() * 1000) : null,
          usedAt: isUsed ? new Date(createdAt.getTime() + Math.random() * plan.duration * 60 * 1000) : null,
          createdAt,
          expiresAt,
        }
      })

      // Create transaction for used vouchers
      if (isUsed) {
        await db.transaction.create({
          data: {
            type: 'VOUCHER_PURCHASE',
            amount: plan.price,
            planId: plan.id,
            status: 'SUCCESS',
            notes: `Voucher ${code} - ${plan.name}`,
          }
        })
      }
    }

    // Seed PPPoE Users
    const pppoePlans = plans.filter(p => p.type === 'PPPOE')
    for (let i = 0; i < customers.length; i++) {
      const plan = pppoePlans[Math.floor(Math.random() * pppoePlans.length)]
      const customer = customers[i]
      const username = customer.name.toLowerCase().replace(/\s+/g, '.')

      // Make some users expired (for auto-isolir demo)
      const rand = Math.random()
      let status: string
      let expiresAt: Date | undefined
      let isIsolated = false
      let isolatedAt: Date | undefined
      let isolatedReason: string | undefined

      if (rand < 0.4) {
        // Expired but still ACTIVE (pending isolir)
        status = 'ACTIVE'
        expiresAt = new Date(Date.now() - Math.random() * 15 * 24 * 60 * 60 * 1000) // expired 0-15 days ago
      } else if (rand < 0.55) {
        // Already isolated
        status = 'ISOLATED'
        isIsolated = true
        expiresAt = new Date(Date.now() - Math.random() * 20 * 24 * 60 * 60 * 1000)
        isolatedAt = new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000)
        const daysAgo = Math.floor((Date.now() - expiresAt.getTime()) / (1000 * 60 * 60 * 24))
        isolatedReason = `Masa berlaku habis ${daysAgo} hari yang lalu`
      } else if (rand < 0.65) {
        // Disabled
        status = 'DISABLED'
        expiresAt = new Date(Date.now() + plan.duration * 60 * 1000)
      } else {
        // Active and valid
        status = 'ACTIVE'
        expiresAt = new Date(Date.now() + plan.duration * 60 * 1000)
      }

      const userData: Record<string, unknown> = {
        username,
        password: 'password123',
        planId: plan.id,
        customerId: customer.id,
        status,
        createdAt: new Date(Date.now() - Math.random() * 60 * 24 * 60 * 60 * 1000),
        expiresAt,
        isIsolated,
      }
      if (isolatedAt) userData.isolatedAt = isolatedAt
      if (isolatedReason) userData.isolatedReason = isolatedReason
      if (status === 'ACTIVE' && !isIsolated) {
        userData.lastSeen = new Date()
      }

      await db.pPPoEUser.create({ data: userData })

      await db.transaction.create({
        data: {
          type: 'PPPOE_SUBSCRIPTION',
          amount: plan.price,
          planId: plan.id,
          customerId: customer.id,
          status: 'SUCCESS',
          notes: `PPPoE subscription: ${username} - ${plan.name}`,
        }
      })
    }

    // Add some extra random PPPoE users
    for (let i = 0; i < 8; i++) {
      const plan = pppoePlans[Math.floor(Math.random() * pppoePlans.length)]
      const usernames = ['net.cafe01', 'warnet.star', 'user.home', 'office.main', 'shop.wifi', 'hotel.guest', 'resto.free', 'school.lab']
      const username = usernames[i]
      const rand = Math.random()
      let uStatus: string
      let uExpiresAt: Date
      let uIsIsolated = false
      let uIsolatedAt: Date | undefined
      let uIsolatedReason: string | undefined

      if (rand < 0.25) {
        uStatus = 'ACTIVE'
        uExpiresAt = new Date(Date.now() - Math.random() * 10 * 24 * 60 * 60 * 1000)
      } else if (rand < 0.4) {
        uStatus = 'ISOLATED'
        uIsIsolated = true
        uExpiresAt = new Date(Date.now() - Math.random() * 15 * 24 * 60 * 60 * 1000)
        uIsolatedAt = new Date(Date.now() - Math.random() * 5 * 24 * 60 * 60 * 1000)
        uIsolatedReason = 'Masa berlaku habis'
      } else {
        uStatus = Math.random() < 0.7 ? 'ACTIVE' : 'DISABLED'
        uExpiresAt = new Date(Date.now() + plan.duration * 60 * 1000)
      }

      const userData2: Record<string, unknown> = {
        username,
        password: 'password123',
        planId: plan.id,
        status: uStatus,
        createdAt: new Date(Date.now() - Math.random() * 90 * 24 * 60 * 60 * 1000),
        expiresAt: uExpiresAt,
        isIsolated: uIsIsolated,
      }
      if (uIsolatedAt) userData2.isolatedAt = uIsolatedAt
      if (uIsolatedReason) userData2.isolatedReason = uIsolatedReason

      await db.pPPoEUser.create({ data: userData2 })

      await db.transaction.create({
        data: {
          type: 'PPPOE_SUBSCRIPTION',
          amount: plan.price,
          planId: plan.id,
          status: 'SUCCESS',
          notes: `PPPoE subscription: ${username} - ${plan.name}`,
        }
      })
    }

    // Seed some isolir logs for demo
    const isolatedUsers = await db.pPPoEUser.findMany({
      where: { isIsolated: true },
      select: { id: true },
    })
    for (const user of isolatedUsers) {
      await db.isolirLog.create({
        data: {
          pppoeUserId: user.id,
          action: 'ISOLATE',
          reason: 'Masa berlaku paket telah habis',
          triggeredBy: 'AUTO',
          createdAt: new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000),
        },
      })
    }

    return NextResponse.json({ success: true, message: 'Seed data created successfully' })
  } catch (error) {
    console.error('Seed error:', error)
    return NextResponse.json({ error: 'Failed to seed data' }, { status: 500 })
  }
}