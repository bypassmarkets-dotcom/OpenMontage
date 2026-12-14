import { Layout, LeadForm, Tag } from '../components/layout'
import { WsmMap, MapCredit } from '../components/map'
import { MAP } from '../data/map'
import { POLL } from '../data/content'

export const Community = () => (
  <Layout
    path="/community"
    page="community"
    title="คอมมูนิตี้ — โหวตโซนถนนรอบเมือง วังสามหมอ | ที่นี่ วังสามหมอ"
    desc="โหวตว่าอยากให้ถนนรอบเมืองตัดผ่านโซนไหนของวังสามหมอ เขียนความเห็น และช่วยยืนยันชื่อสถานที่ ผลโพลโปร่งใส ไม่มีสปอนเซอร์ซื้อได้"
  >
    <section class="hero" style="padding-bottom:40px">
      <div class="wrap">
        <p class="kicker">คอมมูนิตี้ · คำถามจาก EP.02</p>
        <h1 style="font-size:clamp(34px,5vw,64px)">{POLL.question.replace(/[«»]/g, '')}</h1>
        <p class="lead" style="margin-top:18px">
          คลิกตำบลบนแผนที่หรือเลือกจากรายการ เสียงของคนในพื้นที่สำคัญที่สุด
          โพลนี้ไม่มีสปอนเซอร์ใดซื้อหรือแก้ผลได้
        </p>
        <p class="mono faint" style="font-size:12px"><Tag v="CONCEPTUAL" />&nbsp; {POLL.note}</p>
      </div>
    </section>

    <section id="poll" style="padding-top:40px" aria-labelledby="poll-h">
      <div class="wrap poll-grid" data-poll={POLL.id}>
        <figure class="map-fig">
          <WsmMap interactive={true} id="poll-map" title="แผนที่โพล คลิกเลือกตำบล" />
          <div class="map-readout" id="map-readout" aria-hidden="true"></div>
          <MapCredit />
        </figure>
        <div class="panel">
          <h2 id="poll-h" style="font-size:26px">เลือกโซนของคุณ</h2>
          <p class="faint" style="font-size:15px">หนึ่งอุปกรณ์หนึ่งเสียง เปลี่ยนใจได้ ผลอัปเดตทันที</p>
          <ul class="poll-list" id="poll-list">
            {MAP.tambons.map((t) => (
              <li>
                <button class="poll-row" type="button" data-code={t.code} aria-pressed="false">
                  <span class="nm">ต.{t.th}<small>{t.en}</small></span>
                  <span class="ct"><span data-n>0</span> เสียง · <span data-p>0</span>%</span>
                  <span class="bar"><i></i></span>
                </button>
              </li>
            ))}
          </ul>
          <div class="poll-total"><span>รวม <b id="poll-total">0</b> เสียง</span><span id="poll-updated">กำลังโหลด</span></div>
          <p class="status" id="poll-status" role="status" aria-live="polite" style="margin-top:10px"></p>
        </div>
      </div>
    </section>

    <section id="board" aria-labelledby="bd-h">
      <div class="wrap" style="max-width:900px">
        <div class="section-head">
          <p class="kicker">กระดานชุมชน</p>
          <h2 id="bd-h">ความเห็นจากคนวังสามหมอ</h2>
          <p class="lead">ทุกข้อความผ่านการตรวจโดยแอดมินก่อนแสดง และไม่แสดงเบอร์หรือข้อมูลติดต่อ</p>
        </div>
        <div class="msgs" id="msgs" aria-live="polite"><p class="empty">กำลังโหลดความเห็น</p></div>

        <div class="panel" style="margin-top:28px">
          <h3>เขียนความเห็น หรือเสนอชื่อสถานที่</h3>
          <form class="form" id="msg-form" novalidate>
            <div class="seg" role="radiogroup" aria-label="ประเภทข้อความ">
              <label><input type="radio" name="kind" value="opinion" checked /><span>ความเห็น</span></label>
              <label><input type="radio" name="kind" value="place" /><span>เสนอ/ยืนยันชื่อสถานที่</span></label>
            </div>
            <div class="row2">
              <label class="f">ชื่อที่แสดง <span class="req">*</span>
                <input type="text" name="name" required maxlength={40} placeholder="เช่น พี่ตุ๋ย ตลาดสด" />
              </label>
              <label class="f">ตำบล
                <select name="tambon_code">
                  <option value="">ไม่ระบุ</option>
                  {MAP.tambons.map((t) => (<option value={t.code}>ต.{t.th}</option>))}
                </select>
              </label>
            </div>
            <label class="f">ข้อความ <span class="req">*</span>
              <textarea name="body" required minlength={10} maxlength={500} placeholder="เล่าสั้น ๆ ให้ข้อมูลชัด เช่น ถนนช่วงไหน ใกล้จุดสังเกตอะไร"></textarea>
            </label>
            <div class="hp" aria-hidden="true"><label>อย่ากรอก<input type="text" name="website" tabindex={-1} autocomplete="off" /></label></div>
            <p class="faint" style="font-size:14px;margin:0"><Tag v="NEED VERIFY" />&nbsp; ชื่อสถานที่ที่เสนอจะแสดงพร้อมป้าย NEED VERIFY และยังไม่มีหมุด จนกว่าแอดมินจะยืนยัน</p>
            <div><button class="btn" type="submit">ส่งให้แอดมินตรวจ</button></div>
            <p class="status" role="status" aria-live="polite"></p>
          </form>
        </div>
      </div>
    </section>

    <section id="join" aria-labelledby="cj-h">
      <div class="wrap" style="max-width:860px">
        <div class="section-head">
          <p class="kicker">อยากช่วยมากกว่านี้</p>
          <h2 id="cj-h">ร่วมเป็นอาสาตรวจข้อมูลหรือรับข่าวตอนใหม่</h2>
        </div>
        <div class="panel">
          <LeadForm id="lead-community" defaultType="community" submit="ฝากชื่อไว้"
            types={[{ v: 'community', l: 'คนในชุมชน / อาสา' }, { v: 'follower', l: 'แค่ติดตามข่าวตอนใหม่' }]} />
        </div>
      </div>
    </section>
  </Layout>
)
