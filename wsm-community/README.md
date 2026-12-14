# ที่นี่ วังสามหมอ — พื้นที่ชุมชน สปอนเซอร์ และห้องเรียนแอดมิน

เว็บ Hono + Cloudflare Pages + D1 สำหรับเพจสารคดีแผนที่ "ที่นี่ วังสามหมอ"
รองรับ 4 กลุ่ม: ผู้ติดตาม · สปอนเซอร์ · คอมมูนิตี้ · ผู้เรียนรู้งานแอดมินเพจ

## สิ่งที่ทำเสร็จแล้ว
- **หน้าแรก `/`** แผนที่ SVG จริง 6 ตำบล, การ์ด 4 กลุ่มผู้เข้าชม, ผลงาน EP.02 (12 บท), ไปป์ไลน์ 7 ขั้น 2 ด่านอนุมัติ, ป้ายสถานะข้อมูล, ตัวอย่างแพ็คเกจ, ฟอร์มติดต่อ
- **คอมมูนิตี้ `/community`** โพลโหวตโซนถนนรอบเมืองบนแผนที่ (หนึ่งอุปกรณ์หนึ่งเสียง เปลี่ยนใจได้), กระดานความเห็นที่แอดมินตรวจก่อนแสดง, เสนอชื่อสถานที่ (แสดงป้าย NEED VERIFY ไม่มีหมุด), ฟอร์มอาสา
- **เรียนรู้ `/learn`** ไปป์ไลน์จริงของ EP.02 + เช็กลิสต์ 8 โมดูล 30 ข้อ ติ๊กได้ เก็บความคืบหน้าใน `localStorage` เท่านั้น + ฟอร์มฝากชื่อรุ่นเวิร์กช็อป
- **แพ็คเกจโฆษณา `/ads`** 4 ระดับ, งานผลิตเพิ่มเติม 5 อย่าง, นโยบายสปอนเซอร์ 5 ข้อ, FAQ, ฟอร์มบรีฟ
- **แอดมิน `/admin`** (noindex) ดูผู้สนใจ/กรองตามประเภท/เปลี่ยนสถานะ, อนุมัติ-ปฏิเสธความเห็น

## แหล่งข้อมูล / ดีไซน์ (จาก Hub)
- ขอบเขตตำบล GISTDA/DOPA (พ.ศ. 2556) + ถนน/แหล่งน้ำ OpenStreetMap (ODbL 1.0) จาก `wsm-geo.js` → แปลงเป็น SVG ด้วย `npm run map` (`scripts/build-map.mjs` → `src/data/map.ts`)
- สี/ฟอนต์/ระยะ ตาม design system ของซีรีส์: พื้นดำอุ่น, สีเน้นอำพันสีเดียว, มุมเกือบเหลี่ยม (16px เฉพาะแผง glass), ไม่ใช้อีโมจิ
- เนื้อหาบท EP.02 จาก `data.js`; ภาพจาก `thumbnail`, `night-district`, `sheet` (แปลงเป็น WebP)
- ป้ายสถานะ VERIFIED / CONCEPTUAL / NEED VERIFY ตามคำศัพท์ของซีรีส์

## โครงสร้าง
```
src/index.tsx            routes + security headers
src/api.ts               /api/* (poll, lead, messages, admin)
src/pages/*.tsx          home, community, learn, ads, admin
src/components/          layout (header/footer/LeadForm), map (SVG)
src/data/content.ts      ข้อความ ราคา แพ็คเกจ โมดูล — แก้ที่นี่ที่เดียว
src/data/map.ts          (สร้างอัตโนมัติ) เรขาคณิตแผนที่
public/static/           style.css, app.js, img/*.webp
migrations/0001_init.sql leads, poll_votes, messages
```

## API
| Method | Path | หมายเหตุ |
|---|---|---|
| GET | `/api/poll` | ผลโพล + คำตอบของฉัน (cookie) |
| POST | `/api/poll/vote` `{code}` | โหวต/เปลี่ยนคำตอบ จำกัด 15 เสียง/IP/วัน |
| POST | `/api/lead` | `type,name,contact,org,package,message,consent:true` จำกัด 5/ชม./IP, honeypot |
| GET/POST | `/api/messages` | GET แสดงเฉพาะ approved; POST เข้าสถานะ pending, ห้ามลิงก์ |
| GET/POST | `/api/admin/*` | ต้องมี `Authorization: Bearer $ADMIN_TOKEN` |

ข้อมูลระบุตัวตน (IP/คุกกี้) เก็บเป็น SHA-256 + salt เท่านั้น

## รันในเครื่อง
```bash
cd wsm-community
npm install
npm run build
npm run db:migrate:local
pm2 start ecosystem.config.cjs      # http://localhost:3000
```
ตัวแปรสำหรับ dev อยู่ใน `.dev.vars` (ไม่ commit): `ADMIN_TOKEN`, `HASH_SALT`

## Deploy (ยังไม่ได้ deploy)
1. `npx wrangler d1 create wsm-community-production` แล้วใส่ `database_id` ใน `wrangler.jsonc`
2. `npx wrangler d1 migrations apply wsm-community-production`
3. `npx wrangler pages secret put ADMIN_TOKEN` (ยาว 12 ตัวอักษรขึ้นไป) และ `HASH_SALT`
4. `npm run build && npx wrangler pages deploy dist --project-name wsm-community --branch main`

## ต้องตัดสินใจ / ยังไม่ได้ทำ
- **ราคาแพ็คเกจเป็นร่างที่ผมเสนอ** (1,500 / 4,500 / 12,000 / ปรึกษา) ไม่ได้มาจากข้อมูลใน Hub — ปรับใน `src/data/content.ts` ก่อนเปิดใช้จริง รวมถึงสิ่งที่สัญญาไว้ (รายงานผล, ป้ายสนับสนุน, จำนวนวันปักหมุด)
- ลิงก์ Facebook/TikTok/YouTube/LINE ว่างอยู่ ใส่ใน `LINKS` แล้วจะขึ้นที่ footer อัตโนมัติ
- ยังไม่ได้ตั้งตัวเลขผู้ติดตาม/ยอดวิวจริง (ไม่ใส่ตัวเลขที่ไม่มีที่มา)
- หลังบ้านใช้ Bearer token เดียว ยังไม่มีหลายผู้ใช้; ไม่มีการแจ้งเตือนอีเมล/LINE เมื่อมีผู้สนใจใหม่
- ไม่มีวิดีโอ EP.02 ฝังในหน้า (ใน Hub มีเฉพาะเฟรมภาพ) — ใส่ลิงก์/embed ได้เมื่อมี URL
- ถนนรอบเมืองเป็น "แนวคิด" ไม่ได้วาดเส้นบนแผนที่เว็บ เพื่อไม่ให้ถูกตีความเป็นแนวโครงการจริง
