/* Public RSVP form. Reads rsvp.json (published by the admin) for the form endpoint and wedding details,
   then posts the guest's reply to the couple's Google Apps Script, which appends it to their private sheet. */
(function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const params = new URLSearchParams(location.search);
  const sideParam = params.get('side') === 'bride' ? 'bride' : params.get('side') === 'groom' ? 'groom' : '';

  fetch('rsvp.json?_=' + Date.now(), { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null).then((cfg) => {
    if (!cfg || !cfg.endpoint) { $('body').innerHTML = '<p style="text-align:center">아직 RSVP를 받고 있지 않습니다.<br><span class="muted">RSVP is not open yet.</span></p>'; return; }
    if (cfg.couple) $('couple').textContent = cfg.couple;
    if (cfg.date) {
      const d = new Date(cfg.date + 'T00:00:00');
      const ko = d.toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'short' });
      $('when').textContent = ko + (cfg.time ? ' ' + cfg.time : '');
    }
    if (cfg.venue) $('where').textContent = cfg.venue;
    render(cfg);
  });

  function render(cfg) {
    const sideBlock = sideParam ? `<input type="hidden" name="side" value="${sideParam}">` : `
      <div class="q"><div style="font-weight:600;font-size:.92rem;margin-bottom:6px">누구의 하객이신가요? <small class="muted">Guest of</small></div>
        <div class="opts2"><input type="radio" id="s-g" name="side" value="groom" required><label for="s-g">신랑측 · Groom</label>
        <input type="radio" id="s-b" name="side" value="bride"><label for="s-b">신부측 · Bride</label></div></div>`;
    document.getElementById('body').innerHTML = `
      <form id="f" novalidate>
        ${sideBlock}
        <label class="q">성함 <small>Name *</small><input type="text" name="name" maxlength="60" autocomplete="name" required></label>
        <div><div style="font-weight:600;font-size:.92rem;margin-bottom:6px">참석 여부 <small class="muted">Will you attend? *</small></div>
          <div class="opts3"><input type="radio" id="a-y" name="attending" value="yes" required checked><label for="a-y">참석<br><small>Yes</small></label>
          <input type="radio" id="a-n" name="attending" value="no"><label for="a-n">불참<br><small>No</small></label>
          <input type="radio" id="a-m" name="attending" value="maybe"><label for="a-m">미정<br><small>Not sure</small></label></div></div>
        <label class="q">참석 인원 (본인 포함) <small>Number of people, incl. you</small>
          <select name="people">${[1, 2, 3, 4, 5, 6].map((n) => `<option value="${n}">${n}명</option>`).join('')}</select></label>
        <label class="q">관계 <small>How do you know the couple?</small>
          <select name="group">
            <option value="family">가족·친척 · Family</option><option value="parents">부모님 지인 · Parents’ friend</option>
            <option value="friends" selected>친구 · Friend</option><option value="school">학교·연구실 · School / lab</option>
            <option value="work">직장 · Work</option><option value="church">교회 · Church</option><option value="other">기타 · Other</option>
          </select></label>
        <label class="q">연락처 <small>Phone or email (optional)</small><input type="tel" name="contact" maxlength="80" autocomplete="tel"></label>
        <label class="q">축하 메시지 <small>Message (optional)</small><textarea name="message" maxlength="500"></textarea></label>
        <input class="hp" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
        <button class="btn primary send" type="submit">보내기 · Send</button>
        <div id="err" class="login-status"></div>
      </form>`;
    document.getElementById('f').addEventListener('submit', (e) => submit(e, cfg));
  }

  async function submit(e, cfg) {
    e.preventDefault();
    const f = e.target;
    const data = Object.fromEntries(new FormData(f).entries());
    if (data.website) return; // bot
    if (!data.name || !data.name.trim()) { $('err').textContent = '성함을 입력해 주세요 · Please enter your name.'; return; }
    if (!data.side) { $('err').textContent = '신랑측/신부측을 선택해 주세요 · Please choose a side.'; return; }
    const btn = f.querySelector('button[type=submit]');
    btn.disabled = true; btn.textContent = '보내는 중… Sending…';
    const payload = { side: data.side, name: data.name.trim().slice(0, 60), attending: data.attending, people: Number(data.people) || 1, group: data.group, contact: (data.contact || '').slice(0, 80), message: (data.message || '').slice(0, 500), ua: navigator.language };
    try {
      // text/plain + no-cors: a "simple" request that Apps Script accepts from any site; the response is opaque
      await fetch(cfg.endpoint, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload) });
      document.getElementById('body').innerHTML = `<div class="done"><div class="big">💌</div><h2>감사합니다, ${esc(payload.name)}님!</h2><p class="muted">${payload.attending === 'yes' ? '그날 뵙겠습니다. See you there!' : payload.attending === 'no' ? '마음 전해주셔서 감사합니다. Thank you for letting us know.' : '정해지시면 다시 알려주세요. Let us know when you decide.'}</p><p class="tiny muted">다시 제출하면 최신 답변으로 반영됩니다 · Sending again updates your reply.</p></div>`;
    } catch (err) {
      btn.disabled = false; btn.textContent = '보내기 · Send';
      $('err').textContent = '전송에 실패했습니다. 잠시 후 다시 시도해 주세요 · Could not send, please try again.';
    }
  }
})();
