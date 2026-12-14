import { html } from 'hono/html'
import { SITE, LINKS } from '../data/content'

const NAV = [
  { href: '/', label: 'หน้าแรก' },
  { href: '/community', label: 'คอมมูนิตี้' },
  { href: '/learn', label: 'เรียนรู้งานแอดมิน' },
  { href: '/ads', label: 'แพ็คเกจโฆษณา' }
]

type LayoutProps = { title: string; desc: string; path: string; page?: string; children?: any; noindex?: boolean }

export const Layout = ({ title, desc, path, page = '', children, noindex }: LayoutProps) => (
  <html lang="th">
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <title>{title}</title>
      <meta name="description" content={desc} />
      <meta name="theme-color" content="#100E0C" />
      {noindex && <meta name="robots" content="noindex,nofollow" />}
      <meta property="og:type" content="website" />
      <meta property="og:locale" content="th_TH" />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={desc} />
      <meta property="og:image" content="/static/img/og.jpg" />
      <meta name="twitter:card" content="summary_large_image" />
      <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="" />
      <link
        href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Thai:wght@400;500;600&family=JetBrains+Mono:wght@400;500&family=Noto+Serif+Thai:wght@600;700&display=swap"
        rel="stylesheet"
      />
      <link rel="stylesheet" href="/static/style.css" />
      {html`<script>document.documentElement.classList.add('js')</script>`}
    </head>
    <body data-page={page}>
      <a class="skip" href="#main">ข้ามไปที่เนื้อหา</a>
      <header class="site-header">
        <div class="wrap">
          <a class="brand" href="/" aria-label="ที่นี่ วังสามหมอ หน้าแรก">
            <span class="dot" aria-hidden="true"></span>
            {SITE.name}
            <small>EP.02</small>
          </a>
          <button class="menu-btn" id="menu-btn" aria-expanded="false" aria-controls="nav">เมนู</button>
          <nav class="nav" id="nav" aria-label="เมนูหลัก">
            {NAV.map((n) => (
              <a href={n.href} {...(n.href === path ? { 'aria-current': 'page' } : {})}>{n.label}</a>
            ))}
            <a class="cta" href="/#join">ติดตาม / ติดต่อ</a>
          </nav>
        </div>
      </header>
      <main id="main">{children}</main>
      <footer class="site-footer">
        <div class="wrap">
          <div class="cols">
            <div>
              <div class="brand" style="margin-bottom:12px"><span class="dot" aria-hidden="true"></span>{SITE.name}</div>
              <p style="max-width:42ch">{SITE.tagline}</p>
              <p class="mono" style="font-size:11px;letter-spacing:.1em">{SITE.place} · ผลิตโดย {SITE.producer}</p>
            </div>
            <div>
              <h4>เมนู</h4>
              <ul>
                {NAV.map((n) => (<li><a href={n.href}>{n.label}</a></li>))}
              </ul>
            </div>
            <div>
              <h4>ช่องทาง</h4>
              <ul>
                {LINKS.facebook && <li><a href={LINKS.facebook} rel="noopener">Facebook</a></li>}
                {LINKS.tiktok && <li><a href={LINKS.tiktok} rel="noopener">TikTok</a></li>}
                {LINKS.youtube && <li><a href={LINKS.youtube} rel="noopener">YouTube</a></li>}
                {LINKS.line && <li><a href={LINKS.line} rel="noopener">LINE</a></li>}
                <li><a href="/#join">ฝากข้อมูลให้แอดมินติดต่อกลับ</a></li>
              </ul>
            </div>
          </div>
          <p class="attrib">
            แผนที่: ขอบเขตตำบล GISTDA / DOPA (ข้อมูล พ.ศ. 2556) · ถนนและแหล่งน้ำ © OpenStreetMap contributors, ODbL 1.0 ·
            ถนนรอบเมืองในเนื้อหาเป็นเพียงแนวคิด ไม่ใช่แนวเส้นของโครงการที่ประกาศอย่างเป็นทางการ ·
            ข้อมูลส่วนบุคคลที่ฝากไว้ใช้เพื่อติดต่อกลับเท่านั้น ขอลบได้โดยแจ้งแอดมิน
          </p>
        </div>
      </footer>
      <script src="/static/app.js" defer></script>
    </body>
  </html>
)

export const Tag = ({ v }: { v: 'VERIFIED' | 'CONCEPTUAL' | 'NEED VERIFY' }) => (
  <span class={'tag ' + v.replace(' ', '')}>{v}</span>
)

// ฟอร์มรับผู้สนใจ (ใช้ซ้ำทุกหน้า)
type LeadFormProps = { id: string; defaultType: string; types?: { v: string; l: string }[]; showPackage?: boolean; submit?: string; hint?: string }
export const LeadForm = ({ id, defaultType, types, showPackage, submit = 'ส่งข้อมูล', hint }: LeadFormProps) => (
  <form class="form lead-form" id={id} novalidate>
    {hint && <p class="faint" style="margin:0;font-size:15px">{hint}</p>}
    {types ? (
      <fieldset style="border:0;padding:0;margin:0">
        <legend class="faint" style="font-size:14.5px;margin-bottom:8px">ฉันคือ</legend>
        <div class="seg">
          {types.map((t, i) => (
            <label>
              <input type="radio" name="type" value={t.v} checked={t.v === defaultType || (!defaultType && i === 0)} />
              <span>{t.l}</span>
            </label>
          ))}
        </div>
      </fieldset>
    ) : (
      <input type="hidden" name="type" value={defaultType} />
    )}
    <div class="row2">
      <label class="f">ชื่อ / ชื่อเล่น <span class="req">*</span>
        <input type="text" name="name" required maxlength={80} autocomplete="name" />
      </label>
      <label class="f">LINE ID / เบอร์โทร / อีเมล <span class="req">*</span>
        <input type="text" name="contact" required maxlength={120} autocomplete="off" />
      </label>
    </div>
    <div class="row2">
      <label class="f">ธุรกิจ / กลุ่ม / หน่วยงาน (ถ้ามี)
        <input type="text" name="org" maxlength={120} />
      </label>
      {showPackage ? (
        <label class="f">แพ็คเกจที่สนใจ
          <select name="package">
            <option value="">ยังไม่แน่ใจ ขอคำแนะนำ</option>
            <option value="local">ท้องถิ่นชัวต์เอาท์ · 1,500 บาท</option>
            <option value="mapspot">แมปสปอต · 4,500 บาท</option>
            <option value="episode">เอพิโสดพาร์ทเนอร์ · 12,000 บาท</option>
            <option value="season">ซีซันสปอนเซอร์ · ปรึกษา</option>
            <option value="addon">งานผลิตเพิ่มเติม (ตัดต่อ/โมชั่น/ปก)</option>
          </select>
        </label>
      ) : (
        <span></span>
      )}
    </div>
    <label class="f">ข้อความถึงแอดมิน
      <textarea name="message" maxlength={1000} placeholder="เล่าสั้น ๆ ว่าอยากให้ช่วยอะไร หรืออยากรู้เรื่องอะไร"></textarea>
    </label>
    <div class="hp" aria-hidden="true"><label>อย่ากรอกช่องนี้<input type="text" name="website" tabindex={-1} autocomplete="off" /></label></div>
    <label class="check"><input type="checkbox" name="consent" required />
      <span>ยินยอมให้แอดมินเพจ «ที่นี่ วังสามหมอ» ใช้ข้อมูลนี้ติดต่อกลับเรื่องที่ฉันสนใจเท่านั้น และไม่เปิดเผยต่อบุคคลอื่น</span>
    </label>
    <div><button class="btn" type="submit">{submit}</button></div>
    <p class="status" role="status" aria-live="polite"></p>
  </form>
)
