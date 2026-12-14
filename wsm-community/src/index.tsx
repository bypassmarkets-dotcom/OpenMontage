import { Hono } from 'hono'
import { api, type Bindings } from './api'
import { Home } from './pages/home'
import { Community } from './pages/community'
import { Learn } from './pages/learn'
import { Ads } from './pages/ads'
import { Admin } from './pages/admin'

const app = new Hono<{ Bindings: Bindings }>()

app.use('*', async (c, next) => {
  await next()
  c.header('X-Content-Type-Options', 'nosniff')
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin')
  c.header('X-Frame-Options', 'SAMEORIGIN')
})

app.route('/api', api)
app.get('/', (c) => c.html(<Home />))
app.get('/community', (c) => c.html(<Community />))
app.get('/learn', (c) => c.html(<Learn />))
app.get('/ads', (c) => c.html(<Ads />))
app.get('/admin', (c) => c.html(<Admin />))
app.get('/robots.txt', (c) => c.text('User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\n'))
app.get('/sitemap.xml', (c) => {
  const o = new URL(c.req.url).origin
  const urls = ['/', '/community', '/learn', '/ads']
  c.header('Content-Type', 'application/xml')
  return c.body(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((u) => `<url><loc>${o}${u}</loc></url>`).join('')}</urlset>`)
})
app.notFound((c) => c.html(<html lang="th"><head><meta charset="utf-8" /><title>ไม่พบหน้านี้</title><link rel="stylesheet" href="/static/style.css" /></head><body><main class="wrap" style="padding:120px 24px"><p class="kicker">404</p><h1>ไม่พบหน้านี้</h1><p class="lead">ลองกลับไปที่หน้าแรกของ ที่นี่ วังสามหมอ</p><p><a class="btn" href="/">กลับหน้าแรก</a></p></main></body></html>, 404))

export default app
