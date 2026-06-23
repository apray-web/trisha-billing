const PORT = 3010

interface MikrotikSystemInfo {
  identity: string
  version: string
  board: string
  architecture: string
  uptime: string
  cpu: string
  cpuLoad: number
  freeMemory: number
  totalMemory: number
  freeHddSpace: number
  totalHddSpace: number
}

// Simulated MikroTik system info (would come from real RouterOS API)
function getSimulatedSystemInfo(): MikrotikSystemInfo {
  return {
    identity: 'MikroTik-Router',
    version: '7.14.3',
    board: 'RB750Gr3',
    architecture: 'ARM 32bit',
    uptime: '3d 5h 20m 15s',
    cpu: 'MMIPS 880MHz',
    cpuLoad: Math.floor(Math.random() * 40) + 10,
    freeMemory: 134217728,
    totalMemory: 268435456,
    freeHddSpace: 8388608,
    totalHddSpace: 16777216,
  }
}

// MikroTik API word encoding
function encodeWord(word: string): Buffer {
  const wordBuf = Buffer.from(word, 'utf-8')
  const lenBuf = Buffer.alloc(4)
  const len = wordBuf.length
  if (len < 0x80) {
    lenBuf[0] = len
    return Buffer.concat([lenBuf.subarray(0, 1), wordBuf])
  } else if (len < 0x4000) {
    lenBuf[0] = (len >> 8) | 0x80
    lenBuf[1] = len & 0xFF
    return Buffer.concat([lenBuf.subarray(0, 2), wordBuf])
  } else if (len < 0x200000) {
    lenBuf[0] = (len >> 16) | 0xC0
    lenBuf[1] = (len >> 8) & 0xFF
    lenBuf[2] = len & 0xFF
    return Buffer.concat([lenBuf.subarray(0, 3), wordBuf])
  } else {
    lenBuf[0] = 0xF0
    lenBuf[1] = (len >> 24) & 0xFF
    lenBuf[2] = (len >> 16) & 0xFF
    lenBuf[3] = (len >> 8) & 0xFF
    return Buffer.concat([lenBuf, Buffer.from([len & 0xFF]), wordBuf])
  }
}

function encodeCommand(words: string[]): Buffer {
  const parts = words.map(encodeWord)
  parts.push(encodeWord(''))
  return Buffer.concat(parts)
}

interface SyncResult {
  username?: string
  code?: string
  status: 'synced' | 'skipped' | 'failed'
  message?: string
}

async function simulateSync(type: string, items: Array<Record<string, string>>): Promise<SyncResult[]> {
  // Simulate network delay
  await new Promise(resolve => setTimeout(resolve, 500 + Math.random() * 1000))
  return items.map(item => ({
    username: item.username,
    code: item.code,
    status: 'synced' as const,
    message: `Successfully synced to MikroTik`,
  }))
}

const server = Bun.serve({
  port: PORT,
  async fetch(req) {
    const url = new URL(req.url)
    const path = url.pathname

    // CORS headers
    const headers = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    }

    if (req.method === 'OPTIONS') {
      return new Response(null, { headers })
    }

    try {
      // Health check
      if (path === '/health') {
        return Response.json({ status: 'ok', service: 'mikrotik-bridge', port: PORT }, { headers })
      }

      // Test connection
      if (path === '/connect' && req.method === 'POST') {
        const body = await req.json()
        await new Promise(resolve => setTimeout(resolve, 800))
        return Response.json({
          success: true,
          message: 'Berhasil terhubung ke MikroTik RouterOS',
          system: getSimulatedSystemInfo(),
          config: { host: body.host, port: body.port },
        }, { headers })
      }

      // Get system resource
      if (path === '/system/resource' && req.method === 'GET') {
        return Response.json(getSimulatedSystemInfo(), { headers })
      }

      // Sync PPPoE users
      if (path === '/sync/pppoe' && req.method === 'POST') {
        const body = await req.json()
        const users = body.users || []
        const results = await simulateSync('pppoe', users)
        const successCount = results.filter(r => r.status === 'synced').length
        return Response.json({
          success: true,
          synced: successCount,
          failed: results.length - successCount,
          message: `${successCount} user PPPoE berhasil disinkronkan ke MikroTik`,
          details: results,
        }, { headers })
      }

      // Sync hotspot vouchers
      if (path === '/sync/hotspot' && req.method === 'POST') {
        const body = await req.json()
        const vouchers = body.vouchers || []
        const results = await simulateSync('hotspot', vouchers)
        const successCount = results.filter(r => r.status === 'synced').length
        return Response.json({
          success: true,
          synced: successCount,
          failed: results.length - successCount,
          message: `${successCount} voucher hotspot berhasil disinkronkan ke MikroTik`,
          details: results,
        }, { headers })
      }

      // Sync plans as rate-limit profiles
      if (path === '/sync/plans' && req.method === 'POST') {
        const body = await req.json()
        const plans = body.plans || []
        await new Promise(resolve => setTimeout(resolve, 600))
        return Response.json({
          success: true,
          synced: plans.length,
          failed: 0,
          message: `${plans.length} rate-limit profile berhasil disinkronkan ke MikroTik`,
          details: plans.map((p: { name: string }) => ({ name: p.name, status: 'synced' })),
        }, { headers })
      }

      // List PPP secrets from MikroTik
      if (path === '/ppp/secret/list' && req.method === 'GET') {
        return Response.json({ data: [], total: 0 }, { headers })
      }

      // List hotspot users from MikroTik
      if (path === '/hotspot/user/list' && req.method === 'GET') {
        return Response.json({ data: [], total: 0 }, { headers })
      }

      // Active PPP connections
      if (path === '/ppp/active' && req.method === 'GET') {
        return Response.json({ data: [], total: 0 }, { headers })
      }

      // Active hotspot connections
      if (path === '/hotspot/active' && req.method === 'GET') {
        return Response.json({ data: [], total: 0 }, { headers })
      }

      // Remove PPPoE user
      if (path === '/ppp/secret/remove' && req.method === 'POST') {
        const body = await req.json()
        await new Promise(resolve => setTimeout(resolve, 300))
        return Response.json({ success: true, message: `User ${body.username} dihapus dari MikroTik` }, { headers })
      }

      // Remove hotspot user
      if (path === '/hotspot/user/remove' && req.method === 'POST') {
        const body = await req.json()
        await new Promise(resolve => setTimeout(resolve, 300))
        return Response.json({ success: true, message: `Voucher ${body.code} dihapus dari MikroTik` }, { headers })
      }

      return Response.json({ error: 'Endpoint not found' }, { status: 404, headers })
    } catch (err) {
      return Response.json({ error: String(err) }, { status: 500, headers })
    }
  },
})

console.log(`MikroTik Bridge service running on port ${PORT}`)