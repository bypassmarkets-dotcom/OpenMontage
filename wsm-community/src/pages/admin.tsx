import { Layout } from '../components/layout'

export const Admin = () => (
  <Layout path="/admin" page="admin" noindex={true}
    title="แอดมิน | ที่นี่ วังสามหมอ" desc="หลังบ้านแอดมิน">
    <section class="hero" style="padding-bottom:24px">
      <div class="wrap">
        <p class="kicker">หลังบ้าน · เฉพาะแอดมิน</p>
        <h1 style="font-size:clamp(30px,4vw,48px)">กล่องงานแอดมิน</h1>
      </div>
    </section>
    <section style="padding-top:24px">
      <div class="wrap">
        <div class="panel" id="admin-login" style="max-width:520px">
          <form class="form" id="admin-form">
            <label class="f">รหัสแอดมิน (ADMIN_TOKEN)
              <input type="password" id="admin-token" autocomplete="current-password" required style="width:100%;margin-top:6px;background:var(--night-900);border:1px solid var(--line-strong);color:var(--ink);font:inherit;padding:12px 14px;border-radius:2px" />
            </label>
            <div><button class="btn" type="submit">เข้าสู่ระบบ</button></div>
            <p class="status" role="status" aria-live="polite"></p>
          </form>
        </div>
        <div id="admin-app" hidden>
          <div class="grid g3" id="admin-stats" style="margin-bottom:28px"></div>
          <div class="tabs" role="tablist">
            <button role="tab" aria-selected="true" data-tab="leads">ผู้สนใจ</button>
            <button role="tab" aria-selected="false" data-tab="messages">ความเห็นรอตรวจ</button>
            <button class="mini" id="admin-out" style="margin-left:auto;align-self:center">ออกจากระบบ</button>
          </div>
          <div id="tab-leads">
            <div class="seg" style="margin-bottom:16px" id="lead-filter">
              <label><input type="radio" name="lt" value="" checked /><span>ทั้งหมด</span></label>
              <label><input type="radio" name="lt" value="sponsor" /><span>สปอนเซอร์</span></label>
              <label><input type="radio" name="lt" value="follower" /><span>ผู้ติดตาม</span></label>
              <label><input type="radio" name="lt" value="community" /><span>ชุมชน</span></label>
              <label><input type="radio" name="lt" value="learner" /><span>ผู้เรียนรู้</span></label>
            </div>
            <div class="tbl-wrap"><table class="tbl"><thead><tr><th>เวลา</th><th>ประเภท</th><th>ชื่อ</th><th>ติดต่อ</th><th>แพ็คเกจ/องค์กร</th><th>ข้อความ</th><th>สถานะ</th></tr></thead><tbody id="leads-body"></tbody></table></div>
          </div>
          <div id="tab-messages" hidden>
            <div class="msgs" id="admin-msgs"></div>
          </div>
        </div>
      </div>
    </section>
  </Layout>
)
