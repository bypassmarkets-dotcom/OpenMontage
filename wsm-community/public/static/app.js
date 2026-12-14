/* ที่นี่ วังสามหมอ — client script (no framework, no external deps) */
(function () {
  'use strict'
  var $ = function (s, r) { return (r || document).querySelector(s) }
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)) }
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] }) }

  function post(url, data, headers) {
    return fetch(url, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, headers || {}), body: JSON.stringify(data) })
      .then(function (r) { return r.json().catch(function () { return {} }).then(function (j) { if (!r.ok) throw new Error(j.error || 'เกิดข้อผิดพลาด (' + r.status + ')'); return j }) })
  }
  function get(url, headers) {
    return fetch(url, { headers: headers || {} }).then(function (r) { return r.json().catch(function () { return {} }).then(function (j) { if (!r.ok) throw new Error(j.error || 'เกิดข้อผิดพลาด (' + r.status + ')'); return j }) })
  }
  function say(el, msg, ok) { if (!el) return; el.textContent = msg; el.className = 'status ' + (ok ? 'ok' : 'err') }

  /* mobile menu */
  var mb = $('#menu-btn'), nav = $('#nav')
  if (mb && nav) {
    mb.addEventListener('click', function () { var o = nav.classList.toggle('open'); mb.setAttribute('aria-expanded', o ? 'true' : 'false') })
    $$('a', nav).forEach(function (a) { a.addEventListener('click', function () { nav.classList.remove('open'); mb.setAttribute('aria-expanded', 'false') }) })
  }

  /* reveal on scroll */
  var rv = $$('.rv')
  if ('IntersectionObserver' in window && rv.length) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target) } }) }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 })
    rv.forEach(function (el) { io.observe(el) })
  } else { rv.forEach(function (el) { el.classList.add('in') }) }

  /* lead forms */
  $$('.lead-form').forEach(function (f) {
    var st = $('.status', f), btn = $('button[type=submit]', f)
    f.addEventListener('submit', function (e) {
      e.preventDefault()
      var fd = new FormData(f)
      var d = { type: fd.get('type'), name: fd.get('name'), contact: fd.get('contact'), org: fd.get('org'), package: fd.get('package') || '', message: fd.get('message'), website: fd.get('website'), consent: !!fd.get('consent') }
      if (!d.name || String(d.name).trim().length < 2) return say(st, 'กรุณากรอกชื่อ', false)
      if (!d.contact || String(d.contact).trim().length < 4) return say(st, 'กรุณากรอกช่องทางติดต่อ', false)
      if (!d.consent) return say(st, 'กรุณาติ๊กยินยอมการติดต่อกลับ', false)
      btn.disabled = true; say(st, 'กำลังส่ง...', true)
      post('/api/lead', d).then(function () { say(st, 'ส่งให้แอดมินแล้ว ขอบคุณครับ แอดมินจะติดต่อกลับทางช่องทางที่ให้ไว้', true); f.reset() })
        .catch(function (err) { say(st, err.message, false) }).then(function () { btn.disabled = false })
    })
  })
  /* เลือกแพ็คเกจจากการ์ด -> เติมลงฟอร์ม */
  $$('[data-pack]').forEach(function (a) {
    a.addEventListener('click', function () {
      var sel = $('#lead-ads select[name=package]'); if (sel) sel.value = a.getAttribute('data-pack')
    })
  })

  /* poll */
  var pollWrap = $('[data-poll]')
  if (pollWrap) {
    var rows = $$('.poll-row'), pst = $('#poll-status'), mine = null
    var map = $('#poll-map'), ro = $('#map-readout')
    function render(d) {
      mine = d.mine || mine
      var total = d.total || 0
      $('#poll-total').textContent = total.toLocaleString('th-TH')
      rows.forEach(function (r) {
        var c = r.getAttribute('data-code'), n = (d.counts && d.counts[c]) || 0, p = total ? Math.round(n * 100 / total) : 0
        $('[data-n]', r).textContent = n; $('[data-p]', r).textContent = p
        $('.bar i', r).style.width = p + '%'
        r.setAttribute('aria-pressed', mine === c ? 'true' : 'false')
      })
      $$('.m-tambon', map).forEach(function (p) {
        var c = p.getAttribute('data-code'), n = (d.counts && d.counts[c]) || 0, a = total ? n / total : 0
        p.style.fillOpacity = ''
        p.style.fill = 'rgba(231,163,60,' + (0.07 + a * 0.55).toFixed(3) + ')'
        p.classList.toggle('sel', mine === c)
      })
      $('#poll-updated').textContent = total ? 'อัปเดตล่าสุด ' + new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) : 'ยังไม่มีใครโหวต เป็นคนแรกได้เลย'
    }
    function vote(code) {
      say(pst, 'กำลังบันทึก...', true)
      post('/api/poll/vote', { code: code }).then(function (d) { render(d); say(pst, d.changed ? 'เปลี่ยนคำตอบของคุณแล้ว' : 'บันทึกเสียงของคุณแล้ว ขอบคุณครับ', true) })
        .catch(function (e) { say(pst, e.message, false) })
    }
    rows.forEach(function (r) { r.addEventListener('click', function () { vote(r.getAttribute('data-code')) }) })
    $$('.m-tambon', map).forEach(function (p) {
      p.addEventListener('click', function () { vote(p.getAttribute('data-code')) })
      p.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); vote(p.getAttribute('data-code')) } })
      p.addEventListener('mousemove', function (e) {
        var box = map.getBoundingClientRect()
        ro.innerHTML = '<b>ต.' + esc(p.getAttribute('data-th')) + '</b>' + esc(p.getAttribute('data-en')) + ' · คลิกเพื่อโหวต'
        ro.style.left = Math.min(e.clientX - box.left + 14, box.width - 200) + 'px'
        ro.style.top = (e.clientY - box.top + 14) + 'px'
        ro.classList.add('on')
        var r = rows.filter(function (x) { return x.getAttribute('data-code') === p.getAttribute('data-code') })[0]
        rows.forEach(function (x) { x.style.borderColor = x === r ? 'var(--amber)' : '' })
      })
      p.addEventListener('mouseleave', function () { ro.classList.remove('on'); rows.forEach(function (x) { x.style.borderColor = '' }) })
    })
    get('/api/poll').then(render).catch(function () { say(pst, 'โหลดผลโพลไม่สำเร็จ ลองรีเฟรชหน้า', false) })
  }

  /* message board */
  var msgs = $('#msgs')
  if (msgs) {
    get('/api/messages').then(function (d) {
      if (!d.items.length) { msgs.innerHTML = '<p class="empty">ยังไม่มีความเห็นที่ผ่านการตรวจ เป็นคนแรกที่เล่าให้ชุมชนฟังได้เลย</p>'; return }
      msgs.innerHTML = d.items.map(function (m) {
        var place = m.kind === 'place'
        return '<article class="msg' + (place ? ' place' : '') + '"><header><b>' + esc(m.name) + '</b>' +
          (m.tambon ? '<span class="chip line">ต.' + esc(m.tambon) + '</span>' : '') +
          (place ? '<span class="tag NEEDVERIFY">NEED VERIFY</span>' : '') +
          '<span class="mono faint" style="font-size:11px">' + esc(String(m.created_at).slice(0, 10)) + '</span></header><p>' + esc(m.body) + '</p></article>'
      }).join('')
    }).catch(function () { msgs.innerHTML = '<p class="empty">โหลดความเห็นไม่สำเร็จ</p>' })
    var mf = $('#msg-form')
    mf.addEventListener('submit', function (e) {
      e.preventDefault()
      var fd = new FormData(mf), st = $('.status', mf), btn = $('button[type=submit]', mf)
      var d = { kind: fd.get('kind'), name: fd.get('name'), tambon_code: fd.get('tambon_code'), body: fd.get('body'), website: fd.get('website') }
      if (!d.name || String(d.name).trim().length < 2) return say(st, 'กรุณากรอกชื่อที่แสดง', false)
      if (!d.body || String(d.body).trim().length < 10) return say(st, 'ข้อความสั้นเกินไป (อย่างน้อย 10 ตัวอักษร)', false)
      btn.disabled = true; say(st, 'กำลังส่ง...', true)
      post('/api/messages', d).then(function () { say(st, 'ส่งแล้ว แอดมินจะตรวจก่อนแสดงบนกระดาน', true); mf.reset() })
        .catch(function (err) { say(st, err.message, false) }).then(function () { btn.disabled = false })
    })
  }

  /* learn: checklist progress (localStorage only) */
  var prog = $('#progress')
  if (prog) {
    var KEY = 'wsm-learn-v1', saved = {}
    try { saved = JSON.parse(localStorage.getItem(KEY) || '{}') } catch (e) { saved = {} }
    var boxes = $$('input[data-key]')
    function sync() {
      var done = 0
      boxes.forEach(function (b) { if (b.checked) done++ })
      $('#prog-n').textContent = done
      var tot = Number(prog.getAttribute('data-total')) || boxes.length
      $('.track i', prog).style.width = Math.round(done * 100 / tot) + '%'
      $$('details.mod').forEach(function (m) { $('[data-done]', m).textContent = $$('input:checked', m).length })
    }
    boxes.forEach(function (b) {
      b.checked = !!saved[b.getAttribute('data-key')]
      b.addEventListener('change', function () {
        saved[b.getAttribute('data-key')] = b.checked
        try { localStorage.setItem(KEY, JSON.stringify(saved)) } catch (e) {}
        sync()
      })
    })
    $('#prog-reset').addEventListener('click', function () {
      if (!confirm('ล้างความคืบหน้าทั้งหมดในเครื่องนี้?')) return
      saved = {}; boxes.forEach(function (b) { b.checked = false })
      try { localStorage.removeItem(KEY) } catch (e) {}
      sync()
    })
    sync()
    if (location.hash) { var t = $(location.hash); if (t && t.tagName === 'DETAILS') t.open = true }
  }

  /* admin */
  var af = $('#admin-form')
  if (af) {
    var TK = 'wsm-admin-token', app = $('#admin-app'), login = $('#admin-login'), ast = $('.status', af)
    var H = function () { return { Authorization: 'Bearer ' + sessionStorage.getItem(TK) } }
    var TYPE = { follower: 'ผู้ติดตาม', sponsor: 'สปอนเซอร์', community: 'ชุมชน', learner: 'ผู้เรียนรู้' }
    var PK = { local: 'ท้องถิ่นชัวต์เอาท์', mapspot: 'แมปสปอต', episode: 'เอพิโสดพาร์ทเนอร์', season: 'ซีซันสปอนเซอร์', addon: 'งานผลิตเพิ่มเติม' }
    function loadStats() {
      return get('/api/admin/summary', H()).then(function (s) {
        $('#admin-stats').innerHTML = [['ผู้สนใจใหม่', s.newLeads], ['ความเห็นรอตรวจ', s.pendingMessages], ['เสียงโหวตรวม', s.votes]].map(function (x) { return '<div class="card"><div class="stat">' + esc(x[1]) + '</div><p class="faint" style="margin:8px 0 0">' + x[0] + '</p></div>' }).join('')
      })
    }
    function loadLeads() {
      var t = ($('#lead-filter input:checked') || {}).value || ''
      return get('/api/admin/leads' + (t ? '?type=' + t : ''), H()).then(function (d) {
        $('#leads-body').innerHTML = d.items.length ? d.items.map(function (l) {
          return '<tr><td class="mono" style="white-space:nowrap">' + esc(l.created_at) + '</td><td>' + esc(TYPE[l.type] || l.type) + '</td><td>' + esc(l.name) + '</td><td>' + esc(l.contact) + '</td><td>' + esc((PK[l.package] || '') + (l.org ? ' · ' + l.org : '')) + '</td><td style="min-width:200px">' + esc(l.message || '') + '</td><td><select data-lid="' + l.id + '" style="margin:0;padding:6px 28px 6px 8px;font-size:14px;width:auto"><option value="new"' + (l.status === 'new' ? ' selected' : '') + '>ใหม่</option><option value="contacted"' + (l.status === 'contacted' ? ' selected' : '') + '>ติดต่อแล้ว</option><option value="closed"' + (l.status === 'closed' ? ' selected' : '') + '>ปิดงาน</option></select></td></tr>'
        }).join('') : '<tr><td colspan="7" class="faint">ยังไม่มีรายการ</td></tr>'
        $$('select[data-lid]').forEach(function (s) { s.addEventListener('change', function () { post('/api/admin/leads/' + s.getAttribute('data-lid') + '/status', { status: s.value }, H()).then(loadStats) }) })
      })
    }
    function loadMsgs() {
      return get('/api/admin/messages?status=pending', H()).then(function (d) {
        var box = $('#admin-msgs')
        box.innerHTML = d.items.length ? d.items.map(function (m) {
          return '<article class="msg' + (m.kind === 'place' ? ' place' : '') + '"><header><b>' + esc(m.name) + '</b><span class="chip line">' + (m.kind === 'place' ? 'สถานที่' : 'ความเห็น') + '</span><span class="mono faint" style="font-size:11px">' + esc(m.created_at) + '</span></header><p>' + esc(m.body) + '</p><div style="margin-top:12px"><button class="mini" data-mid="' + m.id + '" data-st="approved">อนุมัติ</button><button class="mini" data-mid="' + m.id + '" data-st="rejected">ปฏิเสธ</button></div></article>'
        }).join('') : '<p class="empty">ไม่มีความเห็นรอตรวจ</p>'
        $$('button[data-mid]', box).forEach(function (b) { b.addEventListener('click', function () { post('/api/admin/messages/' + b.getAttribute('data-mid') + '/status', { status: b.getAttribute('data-st') }, H()).then(function () { loadMsgs(); loadStats() }) }) })
      })
    }
    function enter() {
      return loadStats().then(function () { login.hidden = true; app.hidden = false; return Promise.all([loadLeads(), loadMsgs()]) })
        .catch(function (e) { sessionStorage.removeItem(TK); login.hidden = false; app.hidden = true; say(ast, e.message === 'unauthorized' ? 'รหัสไม่ถูกต้อง' : e.message, false) })
    }
    af.addEventListener('submit', function (e) { e.preventDefault(); sessionStorage.setItem(TK, $('#admin-token').value.trim()); say(ast, 'กำลังตรวจสอบ...', true); enter() })
    $('#admin-out').addEventListener('click', function () { sessionStorage.removeItem(TK); location.reload() })
    $$('[data-tab]').forEach(function (b) { b.addEventListener('click', function () {
      $$('[data-tab]').forEach(function (x) { x.setAttribute('aria-selected', x === b ? 'true' : 'false') })
      $('#tab-leads').hidden = b.getAttribute('data-tab') !== 'leads'; $('#tab-messages').hidden = b.getAttribute('data-tab') !== 'messages'
    }) })
    $$('#lead-filter input').forEach(function (i) { i.addEventListener('change', loadLeads) })
    if (sessionStorage.getItem(TK)) enter()
  }
})()
