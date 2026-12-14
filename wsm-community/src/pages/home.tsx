import { Layout, LeadForm, Tag } from '../components/layout'
import { WsmMap, MapCredit } from '../components/map'
import { AUDIENCES, CHAPTERS, PIPELINE, PACKAGES, RULES, SITE } from '../data/content'

export const Home = () => (
  <Layout
    path="/"
    page="home"
    title="ที่นี่ วังสามหมอ — สารคดีแผนที่ ชุมชน สปอนเซอร์ และห้องเรียนแอดมินเพจ"
    desc="พื้นที่ของผู้ติดตาม สปอนเซอร์ คอมมูนิตี้ และคนอยากเรียนรู้การทำเพจท้องถิ่น ด้วยแผนที่จริงของอำเภอวังสามหมอ จังหวัดอุดรธานี"
  >
    <section class="hero" id="top">
      <div class="wrap hero-grid">
        <div>
          <p class="kicker">{SITE.nameEn} · EP.02</p>
          <h1>
            เมืองของเรา
            <span class="l2">เล่าด้วยแผนที่จริง</span>
          </h1>
          <p class="lead">
            เพจสารคดีแผนที่ของคนวังสามหมอ ทุกตอนถามคำถามกับชุมชน แล้วเอาคำตอบกลับมาให้ทุกคนเห็น
            ที่นี่คือพื้นที่ของผู้ติดตาม สปอนเซอร์ คนในชุมชน และคนที่อยากเรียนรู้วิธีทำเพจแบบนี้
          </p>
          <div class="cta-row">
            <a class="btn" href="/community">โหวตโซนถนนรอบเมือง</a>
            <a class="btn ghost" href="/learn">ดูหลังบ้านแอดมิน</a>
            <a class="btn ghost" href="/ads">แพ็คเกจโฆษณา</a>
          </div>
          <div class="meta-row">
            <span class="chip line">6 ตำบล</span>
            <span class="chip amber">ODbL 1.0</span>
            <span class="chip ember">GISTDA / DOPA 2556</span>
            <span class="chip">{SITE.coords}</span>
          </div>
        </div>
        <figure class="map-fig">
          <WsmMap labels={true} id="hero-map" />
          <MapCredit />
        </figure>
      </div>
    </section>

    <section id="audiences" aria-labelledby="aud-h">
      <div class="wrap">
        <div class="section-head rv">
          <p class="kicker">พื้นที่สำหรับทุกคน</p>
          <h2 id="aud-h">คุณเป็นใครในเรื่องเล่าของเมืองนี้</h2>
          <p class="lead">เลือกทางที่ตรงกับคุณ ทุกทางจบที่การมีส่วนร่วมจริง ไม่ใช่แค่กดไลก์</p>
        </div>
        <div class="grid g4">
          {AUDIENCES.map((a) => (
            <article class="card rv" id={'aud-' + a.id}>
              <p class="kicker" style="font-size:11px;margin-bottom:10px">{a.kicker}</p>
              <h3>{a.title}</h3>
              <p>{a.text}</p>
              <ul>{a.points.map((p) => (<li>{p}</li>))}</ul>
              <a class="btn push" href={a.href} data-type={a.type}>{a.cta}</a>
            </article>
          ))}
        </div>
      </div>
    </section>

    <section id="episode" aria-labelledby="ep-h">
      <div class="wrap ep-grid">
        <div class="rv">
          <p class="kicker">ผลงานล่าสุด · EP.02</p>
          <h2 id="ep-h">ถนนเส้นรอบเมือง วังสามหมอ</h2>
          <p class="lead" style="margin-bottom:22px">
            สารคดีแผนที่ 12 บท ถามว่า ถนนวงแหวนเส้นเดียวจะปลดล็อกรถติด เศรษฐกิจ และโครงสร้างเมืองได้หรือไม่
            พร้อมเงื่อนไขที่ต้องมี คือ งบประมาณ ผังเมือง และเสียงของคนในพื้นที่
          </p>
          <figure class="frame">
            <img src="/static/img/thumbnail.webp" width="1400" height="720" loading="lazy" alt="เฟรมจาก EP.02 จุดเปลี่ยน 02 ทำเลทอง พื้นที่เศรษฐกิจมูลค่าสูงรอบตัวอำเภอวังสามหมอ บนแผนที่โทนกลางคืน" />
            <figcaption>EP.02 · 1:49 · จุดเปลี่ยน 02 ทำเลทอง</figcaption>
          </figure>
          <p class="mono faint" style="font-size:12px;margin-top:12px">
            <span class="tag CONCEPTUAL">CONCEPTUAL</span>&nbsp; ถนนรอบเมืองในตอนนี้เป็นแนวคิด ไม่ใช่แนวเส้นของโครงการจริง
          </p>
        </div>
        <div class="rv">
          <p class="kicker">12 บทของตอน</p>
          <ol class="chapters">
            {CHAPTERS.map((c) => (
              <li>
                <span class="t">{c.clock}</span>
                <span class="th">{c.th}<span class="lb">{c.label}</span></span>
                <span class="ln">{c.line}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>

    <section id="behind" aria-labelledby="bh-h">
      <div class="wrap">
        <div class="section-head rv">
          <p class="kicker">หลังบ้านแอดมิน</p>
          <h2 id="bh-h">คลิปหนึ่งตอน ผ่าน 7 ขั้น และ 2 ด่านอนุมัติ</h2>
          <p class="lead">รูปทรงข้าวหลามตัดคือด่านที่มนุษย์ต้องอนุมัติเสมอ ไม่มีคลิปไหนออกไปโดยที่คนยังไม่ได้ดู</p>
        </div>
        <ol class="rail rv" aria-label="ขั้นตอนการทำงาน">
          {PIPELINE.map((s) => (
            <li style="list-style:none">
              <a href={'/learn#' + s.id}>
                <span class={'node' + (s.gate ? ' gate' : '')} aria-hidden="true"></span>
                <span class="lb">{s.label}</span>
                <span class="th">{s.th}</span>
              </a>
            </li>
          ))}
        </ol>
        <div class="cta-row"><a class="btn" href="/learn">เปิดคู่มือและเช็กลิสต์ 8 โมดูล</a></div>
      </div>
    </section>

    <section id="honesty" aria-labelledby="hn-h">
      <div class="wrap">
        <div class="section-head rv">
          <p class="kicker">คำมั่นเรื่องข้อมูล</p>
          <h2 id="hn-h">ทุกเส้นบนแผนที่มีป้ายบอกสถานะ</h2>
          <p class="lead">ชื่อสถานที่ที่ยังไม่ยืนยันจะได้ป้ายและไม่ได้หมุด เส้นแนวคิดมีป้ายกำกับถาวร</p>
        </div>
        <div class="grid g3 rules">
          {RULES.map((r) => (
            <div class="card rv"><Tag v={r.tag} /><h3>{r.title}</h3><p>{r.text}</p></div>
          ))}
        </div>
      </div>
    </section>

    <section id="sponsor-teaser" class="tight" aria-labelledby="sp-h">
      <div class="wrap">
        <div class="section-head rv">
          <p class="kicker">สำหรับธุรกิจและสปอนเซอร์</p>
          <h2 id="sp-h">เริ่มต้นที่ {PACKAGES[0].price} บาท</h2>
          <p class="lead">4 แพ็คเกจ ติดป้ายสนับสนุนชัดเจน ไม่ซื้อผลโพล และมีรายงานผลทุกแคมเปญ</p>
        </div>
        <div class="grid g4">
          {PACKAGES.map((p) => (
            <a class={'card rv' + (p.best ? ' pack best' : ' pack')} href="/ads#packages" style="text-decoration:none;color:inherit">
              {p.best && <span class="ribbon">แนะนำ</span>}
              <span class="chip amber" style="align-self:flex-start">{p.tag}</span>
              <h3 style="margin-top:12px">{p.name}</h3>
              <div class="price">{p.price}</div>
              <div class="unit">{p.unit}</div>
            </a>
          ))}
        </div>
      </div>
    </section>

    <section id="join" aria-labelledby="jn-h">
      <div class="wrap" style="max-width:860px">
        <div class="section-head rv">
          <p class="kicker">ติดตาม / ติดต่อ</p>
          <h2 id="jn-h">ฝากชื่อไว้ แอดมินจะติดต่อกลับ</h2>
          <p class="lead">ใช้ฟอร์มเดียวกันได้ทั้งผู้ติดตาม สปอนเซอร์ ผู้เรียนรู้ และคนที่อยากช่วยเพจ</p>
        </div>
        <div class="panel rv">
          <LeadForm
            id="lead-home"
            defaultType="follower"
            showPackage={true}
            submit="ส่งให้แอดมิน"
            types={[
              { v: 'follower', l: 'ผู้ติดตาม' },
              { v: 'sponsor', l: 'สปอนเซอร์' },
              { v: 'community', l: 'คนในชุมชน' },
              { v: 'learner', l: 'ผู้เรียนรู้' }
            ]}
          />
        </div>
      </div>
    </section>
  </Layout>
)
