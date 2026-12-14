import { Layout, LeadForm } from '../components/layout'
import { PACKAGES, ADDONS, SPONSOR_POLICY, FAQ } from '../data/content'

export const Ads = () => (
  <Layout
    path="/ads"
    page="ads"
    title="แพ็คเกจโฆษณา — สปอนเซอร์ ที่นี่ วังสามหมอ | เริ่มต้น 1,500 บาท"
    desc="แพ็คเกจโฆษณากับเพจสารคดีแผนที่วังสามหมอ 4 ระดับ เริ่มต้น 1,500 บาท ติดป้ายสนับสนุนชัดเจน ไม่ซื้อผลโพล มีรายงานผลทุกแคมเปญ"
  >
    <section class="hero" style="padding-bottom:40px">
      <div class="wrap">
        <p class="kicker">แพ็คเกจโฆษณา</p>
        <h1 style="font-size:clamp(34px,5vw,64px)">ให้แบรนด์อยู่ใน<span class="hl">เรื่องเล่าของเมือง</span></h1>
        <p class="lead" style="margin-top:18px">
          เพจนี้ไม่ได้ขายแค่ยอดวิว เราขายความเชื่อถือของคนในพื้นที่ จึงมีกติกาชัดเจนว่าอะไรซื้อได้และอะไรซื้อไม่ได้
        </p>
        <div class="cta-row" style="margin-top:22px">
          <a class="btn" href="#packages">ดูแพ็คเกจ</a>
          <a class="btn ghost" href="#brief">ส่งบรีฟ</a>
        </div>
      </div>
    </section>

    <section id="packages" style="padding-top:40px" aria-labelledby="pk-h">
      <div class="wrap">
        <div class="section-head">
          <p class="kicker">4 ระดับ</p>
          <h2 id="pk-h">เลือกขนาดที่พอดีกับธุรกิจ</h2>
          <p class="lead">ราคาเริ่มต้นสำหรับเนื้อหามาตรฐาน ราคาสุดท้ายยืนยันเป็นลายลักษณ์อักษรหลังรับบรีฟ ก่อนเริ่มงานทุกครั้ง</p>
        </div>
        <div class="grid g4">
          {PACKAGES.map((p) => (
            <article class={'card pack' + (p.best ? ' best' : '')} id={'pk-' + p.id}>
              {p.best && <span class="ribbon">แนะนำ</span>}
              <span class="chip amber" style="align-self:flex-start">{p.tag}</span>
              <h3 style="margin-top:12px">{p.name}</h3>
              <div class="price">{p.price}</div>
              <div class="unit">{p.unit}</div>
              <p class="fit">เหมาะกับ: {p.fit}</p>
              <ul>{p.items.map((i) => (<li>{i}</li>))}</ul>
              {p.not && <p class="not">ข้อจำกัด: {p.not}</p>}
              <a class="btn push" href={'#brief'} data-pack={p.id}>เลือกแพ็คเกจนี้</a>
            </article>
          ))}
        </div>
      </div>
    </section>

    <section id="addons" aria-labelledby="ad-h">
      <div class="wrap ep-grid">
        <div>
          <p class="kicker">งานผลิตเพิ่มเติม</p>
          <h2 id="ad-h">มีงานคลิปของตัวเองอยู่แล้ว</h2>
          <p class="lead">ทีมผลิตรับงานแยกจากแพ็คเกจสปอนเซอร์ได้ ใช้ขั้นตอนเดียวกับที่ทำ EP.02 ราคาประเมินตามสเปกหลังรับบรีฟ</p>
          <figure class="frame" style="margin-top:22px">
            <img src="/static/img/sheet.webp" width="1600" height="948" loading="lazy" alt="แผ่นรวมภาพสตอรีบอร์ด 12 เฟรมแนวตั้งของ EP.02 บนแผนที่โทนมืด ตัวอักษรสีอำพันและฟ้า" />
            <figcaption>ตัวอย่างงานผลิต · contact sheet ของ EP.02</figcaption>
          </figure>
        </div>
        <div>
          {ADDONS.map((a) => (<div class="addon"><b>{a.name}</b><span>{a.text}</span></div>))}
        </div>
      </div>
    </section>

    <section id="policy" aria-labelledby="po-h">
      <div class="wrap ep-grid">
        <div>
          <p class="kicker">นโยบายสปอนเซอร์</p>
          <h2 id="po-h">ซื้อความสนับสนุนได้ ซื้อความเห็นของชุมชนไม่ได้</h2>
          <ol class="policy">{SPONSOR_POLICY.map((p) => (<li>{p}</li>))}</ol>
        </div>
        <div class="sponsor-mock" aria-label="ตัวอย่างป้ายสนับสนุนบนคลิป">
          <img src="/static/img/night-district.webp" width="1400" height="856" loading="lazy" alt="แผนที่อำเภอวังสามหมอโทนกลางคืน ขอบเขตสีขาวเรืองแสงและถนนสีอำพัน" />
          <div class="badge-sp"><small>สนับสนุนโดย</small>ชื่อแบรนด์ของคุณ</div>
        </div>
      </div>
    </section>

    <section id="faq" aria-labelledby="fq-h">
      <div class="wrap" style="max-width:860px">
        <h2 id="fq-h" style="margin-bottom:28px">คำถามที่พบบ่อย</h2>
        {FAQ.map((f) => (<details class="faq"><summary>{f.q}</summary><p>{f.a}</p></details>))}
      </div>
    </section>

    <section id="brief" aria-labelledby="br-h">
      <div class="wrap" style="max-width:860px">
        <div class="section-head">
          <p class="kicker">ส่งบรีฟ</p>
          <h2 id="br-h">บอกแอดมินว่าอยากทำอะไร</h2>
          <p class="lead">ไม่มีค่าใช้จ่ายในการคุยบรีฟ แอดมินตอบกลับพร้อมใบเสนอราคา</p>
        </div>
        <div class="panel">
          <LeadForm id="lead-ads" defaultType="sponsor" showPackage={true} submit="ส่งบรีฟให้แอดมิน" />
        </div>
      </div>
    </section>
  </Layout>
)
