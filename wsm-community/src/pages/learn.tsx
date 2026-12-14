import { Layout, LeadForm } from '../components/layout'
import { MODULES, PIPELINE } from '../data/content'

const total = MODULES.reduce((n, m) => n + m.steps.length, 0)
const mins = MODULES.reduce((n, m) => n + m.mins, 0)

export const Learn = () => (
  <Layout
    path="/learn"
    page="learn"
    title="เรียนรู้งานแอดมินเพจ — จากโจทย์ถึงโพสต์ | ที่นี่ วังสามหมอ"
    desc="เปิดหลังบ้านแอดมินเพจ ที่นี่ วังสามหมอ: ไปป์ไลน์ 7 ขั้น 2 ด่านอนุมัติ และเช็กลิสต์ 8 โมดูลที่ติ๊กได้ บันทึกความคืบหน้าในเครื่องของคุณ"
  >
    <section class="hero" style="padding-bottom:32px">
      <div class="wrap">
        <p class="kicker">ห้องเรียนแอดมิน</p>
        <h1 style="font-size:clamp(34px,5vw,64px)">ทำเพจท้องถิ่น<span class="hl"> ให้คนเชื่อถือ</span></h1>
        <p class="lead" style="margin-top:18px">
          นี่คือขั้นตอนจริงที่ใช้ทำ EP.02 ตั้งแต่ตั้งโจทย์ ตรวจข้อมูล ผลิตภาพ ใส่เสียง ตรวจคุณภาพ จนโพสต์และดูแลชุมชน
          {' '}{MODULES.length} โมดูล {total} ข้อ ใช้เวลารวมราว {Math.round(mins / 60)} ชั่วโมง
        </p>
        <div class="meta-row">
          <span class="chip amber">{MODULES.length} โมดูล</span>
          <span class="chip line">{total} ข้อให้ติ๊ก</span>
          <span class="chip">เริ่มจากศูนย์ได้</span>
        </div>
      </div>
    </section>

    <section id="pipeline" style="padding-top:48px" aria-labelledby="pl-h">
      <div class="wrap">
        <div class="section-head">
          <p class="kicker">ไปป์ไลน์</p>
          <h2 id="pl-h">7 ขั้น 2 ด่านอนุมัติ</h2>
          <p class="lead">วงกลมคือขั้นตอน ข้าวหลามตัดคือด่านที่คนต้องอนุมัติ ห้ามข้าม</p>
        </div>
        <ol class="rail" aria-label="ภาพรวมไปป์ไลน์">
          {PIPELINE.map((s) => (
            <li style="list-style:none"><a href={'#' + s.id}>
              <span class={'node' + (s.gate ? ' gate' : '')} aria-hidden="true"></span>
              <span class="lb">{s.label}</span><span class="th">{s.th}</span></a></li>
          ))}
        </ol>
        <div class="grid g3">
          {PIPELINE.map((s) => (
            <article class="step" id={s.id}>
              {s.gate && <div class="gatebadge"><i></i>ด่านอนุมัติโดยมนุษย์</div>}
              <div class="num">{s.n}</div>
              <h3 style="margin-top:8px">{s.th}</h3>
              <p style="color:var(--ink-dim);font-size:15.5px">{s.text}</p>
              <div class="io"><span>เครื่องมือ · <b>{s.tool}</b></span><span>ผลลัพธ์ · <b>{s.out}</b></span></div>
              <ul>{s.checks.map((c) => (<li>{c}</li>))}</ul>
            </article>
          ))}
        </div>
      </div>
    </section>

    <section id="modules" aria-labelledby="md-h">
      <div class="wrap" style="max-width:940px">
        <div class="section-head">
          <p class="kicker">เช็กลิสต์ 8 โมดูล</p>
          <h2 id="md-h">เรียนไปติ๊กไป</h2>
          <p class="lead">ความคืบหน้าถูกเก็บไว้ในเบราว์เซอร์ของคุณเท่านั้น ไม่ส่งขึ้นเซิร์ฟเวอร์</p>
        </div>
        <div class="progress" id="progress" data-total={total}>
          <span class="mono" style="font-size:12px;color:var(--ink-faint)">ความคืบหน้า</span>
          <div class="track"><i></i></div>
          <span class="pct"><span id="prog-n">0</span>/{total}</span>
          <button class="mini" type="button" id="prog-reset">ล้าง</button>
        </div>
        {MODULES.map((m) => (
          <details class="mod" id={m.id} data-mod={m.id}>
            <summary>
              <span class="n">{m.n}</span>
              <span class="tt">{m.title}</span>
              <span class="mn">{m.mins} นาที</span>
              <span class="cnt"><span data-done>0</span>/{m.steps.length}</span>
            </summary>
            <div class="body">
              <p style="margin:16px 0 4px;color:var(--ink-dim)"><span class="hl">เป้าหมาย</span> · {m.goal}</p>
              <div class="todo">
                {m.steps.map((s, i) => (
                  <label><input type="checkbox" data-key={m.id + '-' + i} /><span>{s}</span></label>
                ))}
              </div>
              <p class="out">ผลลัพธ์ที่ได้ · <b>{m.output}</b></p>
            </div>
          </details>
        ))}
      </div>
    </section>

    <section id="join" aria-labelledby="lj-h">
      <div class="wrap" style="max-width:860px">
        <div class="section-head">
          <p class="kicker">รุ่นเวิร์กช็อป</p>
          <h2 id="lj-h">อยากเรียนกับแอดมินโดยตรง ฝากชื่อไว้</h2>
          <p class="lead">ยังไม่ประกาศวันและราคา เมื่อเปิดรุ่น แอดมินจะติดต่อกลับตามลำดับที่ฝากไว้</p>
        </div>
        <div class="panel">
          <LeadForm id="lead-learn" defaultType="learner" submit="ฝากชื่อรอรุ่นเวิร์กช็อป" />
        </div>
      </div>
    </section>
  </Layout>
)
