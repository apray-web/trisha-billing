import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyPassword, generateSessionToken, hashPassword } from '@/lib/auth'

// In-memory session store: token -> { adminId, token, createdAt }
const sessions = new Map<string, { adminId: string; token: string; createdAt: number }>()

export { sessions }

function parseSessionCookie(request: NextRequest): string | null {
  const cookie = request.cookies.get('mixbill_session')
  if (!cookie?.value) return null
  return cookie.value
}

function getSessionAdmin(cookieValue: string) {
  const [adminId, token] = cookieValue.split(':')
  if (!adminId || !token) return null
  const session = sessions.get(token)
  if (!session || session.adminId !== adminId) return null
  return session
}

// Ensure default admin exists (idempotent)
async function ensureDefaultAdmin() {
  const count = await db.admin.count()
  if (count === 0) {
    const hashedPw = await hashPassword('admin123')
    await db.admin.create({
      data: { username: 'admin', password: hashedPw, fullName: 'Administrator', role: 'admin' }
    })
  }
}

// POST — Login
export async function POST(request: NextRequest) {
  try {
    // Always ensure default admin exists before login attempt
    await ensureDefaultAdmin()

    const body = await request.json()
    const { username, password } = body

    if (!username || !password) {
      return NextResponse.json(
        { success: false, error: 'Username dan password wajib diisi' },
        { status: 400 }
      )
    }

    const admin = await db.admin.findUnique({
      where: { username },
    })

    if (!admin || !admin.isActive) {
      return NextResponse.json(
        { success: false, error: 'Username atau password salah' },
        { status: 401 }
      )
    }

    const valid = await verifyPassword(password, admin.password)
    if (!valid) {
      return NextResponse.json(
        { success: false, error: 'Username atau password salah' },
        { status: 401 }
      )
    }

    // Update lastLogin
    await db.admin.update({
      where: { id: admin.id },
      data: { lastLogin: new Date() },
    })

    // Create session
    const token = generateSessionToken()
    sessions.set(token, { adminId: admin.id, token, createdAt: Date.now() })

    // Set cookie
    const response = NextResponse.json({
      success: true,
      admin: {
        id: admin.id,
        username: admin.username,
        fullName: admin.fullName,
        role: admin.role,
      },
    })

    response.cookies.set('mixbill_session', `${admin.id}:${token}`, {
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 60 * 60 * 24, // 24 hours
      path: '/',
    })

    return response
  } catch (error) {
    console.error('Login error:', error)
    return NextResponse.json(
      { success: false, error: 'Terjadi kesalahan server' },
      { status: 500 }
    )
  }
}

// GET — Session check
export async function GET(request: NextRequest) {
  try {
    const cookieValue = parseSessionCookie(request)
    if (!cookieValue) {
      return NextResponse.json({ authenticated: false })
    }

    const session = getSessionAdmin(cookieValue)
    if (!session) {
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

// DELETE — Logout
export async function DELETE(request: NextRequest) {
  try {
    const cookieValue = parseSessionCookie(request)
    if (cookieValue) {
      const session = getSessionAdmin(cookieValue)
      if (session) {
        sessions.delete(session.token)
      }
    }

    const response = NextResponse.json({ success: true })
    response.cookies.set('mixbill_session', '', {
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 0,
      path: '/',
    })

    return response
  } catch (error) {
    console.error('Logout error:', error)
    return NextResponse.json(
      { success: false, error: 'Terjadi kesalahan' },
      { status: 500 }
    )
  }
}