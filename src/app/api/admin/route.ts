import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'
import { hashPassword } from '@/lib/auth'

export async function GET() {
  try {
    const admins = await db.admin.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        username: true,
        fullName: true,
        role: true,
        isActive: true,
        lastLogin: true,
        createdAt: true,
        updatedAt: true,
      }
    })
    return NextResponse.json(admins)
  } catch {
    return NextResponse.json({ error: 'Failed to fetch admins' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { username, password, fullName, role } = body

    if (!username || !password || !fullName || !role) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    const existing = await db.admin.findUnique({ where: { username } })
    if (existing) {
      return NextResponse.json({ error: 'Username sudah digunakan' }, { status: 409 })
    }

    const hashedPw = await hashPassword(password)

    const admin = await db.admin.create({
      data: {
        username,
        password: hashedPw,
        fullName,
        role,
      },
      select: {
        id: true, username: true, fullName: true, role: true, isActive: true, lastLogin: true, createdAt: true,
      }
    })
    return NextResponse.json(admin, { status: 201 })
  } catch {
    return NextResponse.json({ error: 'Failed to create admin' }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json()
    const { id, fullName, role, isActive, password } = body

    if (!id) {
      return NextResponse.json({ error: 'ID is required' }, { status: 400 })
    }

    const data: Record<string, unknown> = {}
    if (fullName) data.fullName = fullName
    if (role) data.role = role
    if (isActive !== undefined) data.isActive = isActive
    if (password) data.password = await hashPassword(password)

    const admin = await db.admin.update({
      where: { id },
      data,
      select: {
        id: true, username: true, fullName: true, role: true, isActive: true, lastLogin: true, createdAt: true,
      }
    })
    return NextResponse.json(admin)
  } catch {
    return NextResponse.json({ error: 'Failed to update admin' }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')
    if (!id) {
      return NextResponse.json({ error: 'ID is required' }, { status: 400 })
    }
    await db.admin.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json({ error: 'Failed to delete admin' }, { status: 500 })
  }
}