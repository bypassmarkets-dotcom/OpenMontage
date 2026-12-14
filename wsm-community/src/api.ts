import { Hono } from 'hono'
import { getCookie, setCookie } from 'hono/cookie'
import { MAP } from './data/map'
import { POLL } from './data/content'

export type Bindings = { DB: D1Database; ADMIN_TOKEN?: string; HASH_SALT?: string }
type Ctx = { Bindings: Bindings }

const CODES = new Set<string>(MAP.tambons.map((t) => t.code as string))
const LEAD_TYPES = new Set(['follower', 'sponsor', 'learner', 'community'])
const PACKS = new Set(['', 'local', 'mapspot', 'episode', 'season', 'addon'])

async function sha(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}
const salt = (c: any) => c.env.HASH_SALT || 'wsm-dev-salt'
const ipOf = (c: any) => c.req.header('cf-connecting-ip') || c.req.header('x-forwarded-for')?.split(',')[0]?.trim() || 'local'
const clean = (v: unknown, max: number) => String(v ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max)

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false
  let r = 0
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return r === 0
}

async function body(c: any): Promise<Record<string, any> | null> {
  const len = Number(c.req.header('content-length') || 0)
  if (len > 8000) return null
  try { return await c.req.json() } catch { return null }
}

export const api = new Hono<Ctx>()

api.use('*', async (c, next) => {
  await next()
  c.header('Cache-Control', 'no-store')
})

api.get('/health', (c) => c.json({ ok: true }))

/* ---------- โพล ---------- */
async function tally(db: D1Database) {
  const rs = await db.prepare('SELECT option_code, COUNT(*) n FROM poll_votes WHERE poll_id=? GROUP BY option_code').bind(POLL.id).all<{ option_code: string; n: number }>()
  const counts: Record<string, number> = {}
  MAP.tambons.forEach((t) => (counts[t.code] = 0))
  let total = 0
  for (const r of rs.results || []) { counts[r.option_code] = r.n; total += r.n }
  return { counts, total }
}
const voterId = async (c: any) => {
  let id = getCookie(c, 'wsm_vid')
  if (!id || !/^[0-9a-f-]{36}$/.test(id)) {
    id = crypto.randomUUID()
    setCookie(c, 'wsm_vid', id, { path: '/', maxAge: 60 * 60 * 24 * 365, httpOnly: true, sameSite: 'Lax', secure: new URL(c.req.url).protocol === 'https:' })
  }
  return { id, hash: await sha(salt(c) + ':v:' + id) }
}

api.get('/poll', async (c) => {
  const { counts, total } = await tally(c.env.DB)
  const vid = getCookie(c, 'wsm_vid')
  let mine: string | null = null
  if (vid && /^[0-9a-f-]{36}$/.test(vid)) {
    const h = await sha(salt(c) + ':v:' + vid)
    const r = await c.env.DB.prepare('SELECT option_code FROM poll_votes WHERE poll_id=? AND voter_hash=?').bind(POLL.id, h).first<{ option_code: string }>()
    mine = r?.option_code ?? null
  }
  return c.json({ poll: POLL.id, counts, total, mine })
})

api.post('/poll/vote', async (c) => {
  const b = await body(c)
  const code = clean(b?.code, 10)
  if (!CODES.has(code)) return c.json({ error: 'ตำบลไม่ถูกต้อง' }, 400)
  const { hash } = await voterId(c)
  const iph = await sha(salt(c) + ':ip:' + ipOf(c))
  const existing = await c.env.DB.prepare('SELECT option_code FROM poll_votes WHERE poll_id=? AND voter_hash=?').bind(POLL.id, hash).first()
  if (!existing) {
    const r = await c.env.DB.prepare("SELECT COUNT(*) n FROM poll_votes WHERE poll_id=? AND ip_hash=? AND created_at > datetime('now','-1 day')").bind(POLL.id, iph).first<{ n: number }>()
    if ((r?.n ?? 0) >= 15) return c.json({ error: 'มีการโหวตจากเครือข่ายนี้มากเกินไปในวันนี้ ลองใหม่พรุ่งนี้' }, 429)
    await c.env.DB.prepare('INSERT INTO poll_votes (poll_id, voter_hash, option_code, ip_hash) VALUES (?,?,?,?)').bind(POLL.id, hash, code, iph).run()
  } else {
    await c.env.DB.prepare("UPDATE poll_votes SET option_code=?, updated_at=datetime('now') WHERE poll_id=? AND voter_hash=?").bind(code, POLL.id, hash).run()
  }
  const { counts, total } = await tally(c.env.DB)
  return c.json({ ok: true, counts, total, mine: code, changed: !!existing })
})

/* ---------- ฟอร์มผู้สนใจ ---------- */
api.post('/lead', async (c) => {
  const b = await body(c)
  if (!b) return c.json({ error: 'ข้อมูลไม่ถูกต้อง' }, 400)
  if (clean(b.website, 50)) return c.json({ ok: true }) // honeypot: ตอบ ok เฉย ๆ
  const type = clean(b.type, 20)
  const name = clean(b.name, 80)
  const contact = clean(b.contact, 120)
  const org = clean(b.org, 120)
  const pack = clean(b.package, 20)
  const message = clean(b.message, 1000)
  if (!LEAD_TYPES.has(type)) return c.json({ error: 'ประเภทไม่ถูกต้อง' }, 400)
  if (name.length < 2) return c.json({ error: 'กรุณากรอกชื่ออย่างน้อย 2 ตัวอักษร' }, 400)
  if (contact.length < 4) return c.json({ error: 'กรุณากรอกช่องทางติดต่อ (LINE ID / เบอร์ / อีเมล)' }, 400)
  if (!PACKS.has(pack)) return c.json({ error: 'แพ็คเกจไม่ถูกต้อง' }, 400)
  if (b.consent !== true) return c.json({ error: 'กรุณาติ๊กยินยอมการติดต่อกลับ' }, 400)
  const iph = await sha(salt(c) + ':ip:' + ipOf(c))
  const r = await c.env.DB.prepare("SELECT COUNT(*) n FROM leads WHERE ip_hash=? AND created_at > datetime('now','-1 hour')").bind(iph).first<{ n: number }>()
  if ((r?.n ?? 0) >= 5) return c.json({ error: 'ส่งบ่อยเกินไป กรุณารอสักครู่' }, 429)
  await c.env.DB.prepare('INSERT INTO leads (type,name,contact,org,package,message,consent,ip_hash) VALUES (?,?,?,?,?,?,1,?)')
    .bind(type, name, contact, org || null, pack || null, message || null, iph).run()
  return c.json({ ok: true })
})

/* ---------- กระดานชุมชน ---------- */
api.get('/messages', async (c) => {
  const rs = await c.env.DB.prepare("SELECT id,name,tambon_code,kind,body,created_at FROM messages WHERE status='approved' ORDER BY id DESC LIMIT 30").all()
  const th: Record<string, string> = Object.fromEntries(MAP.tambons.map((t) => [t.code, t.th]))
  return c.json({ items: (rs.results || []).map((m: any) => ({ ...m, tambon: m.tambon_code ? th[m.tambon_code] : null })) })
})

api.post('/messages', async (c) => {
  const b = await body(c)
  if (!b) return c.json({ error: 'ข้อมูลไม่ถูกต้อง' }, 400)
  if (clean(b.website, 50)) return c.json({ ok: true })
  const name = clean(b.name, 40)
  const text = clean(b.body, 500)
  const kind = clean(b.kind, 10) === 'place' ? 'place' : 'opinion'
  const tc = clean(b.tambon_code, 10)
  if (name.length < 2) return c.json({ error: 'กรุณากรอกชื่อที่แสดง' }, 400)
  if (text.length < 10) return c.json({ error: 'ข้อความสั้นเกินไป (อย่างน้อย 10 ตัวอักษร)' }, 400)
  if (tc && !CODES.has(tc)) return c.json({ error: 'ตำบลไม่ถูกต้อง' }, 400)
  if (/https?:\/\/|www\./i.test(text)) return c.json({ error: 'ยังไม่รับลิงก์ในข้อความ เพื่อกันสแปม' }, 400)
  const iph = await sha(salt(c) + ':ip:' + ipOf(c))
  const r = await c.env.DB.prepare("SELECT COUNT(*) n FROM messages WHERE ip_hash=? AND created_at > datetime('now','-1 hour')").bind(iph).first<{ n: number }>()
  if ((r?.n ?? 0) >= 4) return c.json({ error: 'ส่งบ่อยเกินไป กรุณารอสักครู่' }, 429)
  await c.env.DB.prepare('INSERT INTO messages (name,tambon_code,kind,body,ip_hash) VALUES (?,?,?,?,?)').bind(name, tc || null, kind, text, iph).run()
  return c.json({ ok: true, pending: true })
})

/* ---------- แอดมิน (Bearer token) ---------- */
const admin = new Hono<Ctx>()
admin.use('*', async (c, next) => {
  const expected = c.env.ADMIN_TOKEN
  if (!expected || expected.length < 12) return c.json({ error: 'ยังไม่ได้ตั้งค่า ADMIN_TOKEN บนเซิร์ฟเวอร์' }, 503)
  const given = (c.req.header('authorization') || '').replace(/^Bearer\s+/i, '')
  if (!given || !safeEqual(given, expected)) return c.json({ error: 'unauthorized' }, 401)
  await next()
})
admin.get('/summary', async (c) => {
  const db = c.env.DB
  const [leads, byType, pend, votes] = await Promise.all([
    db.prepare("SELECT COUNT(*) n FROM leads WHERE status='new'").first<{ n: number }>(),
    db.prepare('SELECT type, COUNT(*) n FROM leads GROUP BY type').all(),
    db.prepare("SELECT COUNT(*) n FROM messages WHERE status='pending'").first<{ n: number }>(),
    db.prepare('SELECT COUNT(*) n FROM poll_votes').first<{ n: number }>()
  ])
  return c.json({ newLeads: leads?.n ?? 0, pendingMessages: pend?.n ?? 0, votes: votes?.n ?? 0, byType: byType.results })
})
admin.get('/leads', async (c) => {
  const type = clean(c.req.query('type'), 20)
  const q = type && LEAD_TYPES.has(type)
    ? c.env.DB.prepare('SELECT id,type,name,contact,org,package,message,status,created_at FROM leads WHERE type=? ORDER BY id DESC LIMIT 200').bind(type)
    : c.env.DB.prepare('SELECT id,type,name,contact,org,package,message,status,created_at FROM leads ORDER BY id DESC LIMIT 200')
  return c.json({ items: (await q.all()).results })
})
admin.post('/leads/:id/status', async (c) => {
  const b = await body(c)
  const st = clean(b?.status, 12)
  if (!['new', 'contacted', 'closed'].includes(st)) return c.json({ error: 'bad status' }, 400)
  await c.env.DB.prepare('UPDATE leads SET status=? WHERE id=?').bind(st, Number(c.req.param('id'))).run()
  return c.json({ ok: true })
})
admin.get('/messages', async (c) => {
  const st = clean(c.req.query('status'), 10) || 'pending'
  const rs = await c.env.DB.prepare('SELECT id,name,tambon_code,kind,body,status,created_at FROM messages WHERE status=? ORDER BY id DESC LIMIT 200').bind(st).all()
  return c.json({ items: rs.results })
})
admin.post('/messages/:id/status', async (c) => {
  const b = await body(c)
  const st = clean(b?.status, 10)
  if (!['approved', 'rejected', 'pending'].includes(st)) return c.json({ error: 'bad status' }, 400)
  await c.env.DB.prepare('UPDATE messages SET status=? WHERE id=?').bind(st, Number(c.req.param('id'))).run()
  return c.json({ ok: true })
})
api.route('/admin', admin)
