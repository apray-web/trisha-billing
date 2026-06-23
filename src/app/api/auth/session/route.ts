import { NextRequest, NextResponse } from 'next/server'
import { sessions } from '@/app/api/auth/route'
import { db } from '@/lib/db'

// GET — Convenience session check endpoint
export async function GET(request: NextRequest) {
  try {
    const cookie = request.cookies.get('mixbill_session')
    if (!cookie?.value) {
      return NextResponse.json({ authenticated: false })
    }

    const [adminId, token] = cookie.value.split(':')
    if (!adminId || !token) {
      return NextResponse.json({ authenticated: false })
    }

    const session = sessions.get(token)
    if (!session || session.adminId !== adminId) {
      return NextResponse.json({ authenticated: false })
    }

    const admin = await db.admin.findUnique({
      where: { id: session.adminId },
    })

    if (!admin || !admin.isActive) {
      return NextResponse.json({ authenticated: false })
    }

    return NextResponse.json({
      authenticated: true,
      admin: {
        id: admin.id,
        username: admin.username,
        fullName: admin.fullName,
        role: admin.role,
      },
    })
  } catch {
    return NextResponse.json({ authenticated: false })
  }
}