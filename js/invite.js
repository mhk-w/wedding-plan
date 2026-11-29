/* Mobile invitation + RSVP form. Standalone (no app dependencies): used by the public rsvp.html page and by the
   in-app live preview. Replies are encrypted in the guest's browser (RSA-OAEP + AES-GCM) with the couple's public
   key and stored in Firestore through its REST API; only the couple's private key (kept in the private plan) can
   read them. */
(function () {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nl = (s) => esc(s).replace(/\n/g, '<br>');
  const b64 = (buf) => { const b = new Uint8Array(buf); let s = ''; for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s); };
  const T = {
    ko: { rsvp: '참석 여부를 알려주세요', name: '성함', att: '참석 여부', yes: '참석', no: '불참', maybe: '미정', people: '참석 인원 (본인 포함)', relation: '관계', contact: '연락처', message: '축하 메시지', send: '보내기', side: '누구의 하객이신가요?', groom: '신랑측', bride: '신부측', thanks: '감사합니다', see: '그날 뵙겠습니다!', sorry: '마음 전해주셔서 감사합니다.', later: '정해지시면 다시 알려주세요.', again: '다시 보내시면 최신 답변으로 반영됩니다.', deadline: '회신 기한', directions: '오시는 길', gifts: '마음 전하실 곳', copy: '복사', copied: '복사되었습니다', calendar: '캘린더에 추가', closed: 'RSVP가 마감되었습니다.', required: '필수', opt: '선택', err: '전송에 실패했습니다. 잠시 후 다시 시도해 주세요.', needName: '성함을 입력해 주세요.', needSide: '신랑측/신부측을 선택해 주세요.', preview: '미리보기 · 실제로 전송되지 않습니다' },
    en: { rsvp: 'Kindly reply', name: 'Name', att: 'Will you attend?', yes: 'Joyfully attend', no: 'Regretfully decline', maybe: 'Not sure yet', people: 'Number of guests (incl. you)', relation: 'How do you know us?', contact: 'Phone or email', message: 'Message to the couple', send: 'Send reply', side: 'Guest of', groom: 'Groom', bride: 'Bride', thanks: 'Thank you', see: 'We can’t wait to see you!', sorry: 'Thank you for letting us know.', later: 'Let us know when you decide.', again: 'Sending again updates your reply.', deadline: 'Please reply by', directions: 'Directions', gifts: 'Gifts', copy: 'Copy', copied: 'Copied', calendar: 'Add to calendar', closed: 'RSVP is closed.', required: 'required', opt: 'optional', err: 'Could not send. Please try again.', needName: 'Please enter your name.', needSide: 'Please choose a side.', preview: 'Preview · nothing is sent' },
  };
  const RELATIONS = [['family', '가족·친척', 'Family'], ['parents', '부모님 지인', 'Parents’ friend'], ['friends', '친구', 'Friend'], ['school', '학교·연구실', 'School / lab'], ['work', '직장', 'Work'], ['church', '교회', 'Church'], ['other', '기타', 'Other']];

  function fmtDate(d, lang) {
    if (!d) return '';
    const x = new Date(d + 'T00:00:00');
    return lang === 'en' ? x.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }) : x.toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' });
  }
  function ics(cfg) {
    const d = (cfg.date || '').replace(/-/g, '');
    const [hh, mm] = String(cfg.time || '12:00').split(':');
    const start = `${d}T${hh}${mm}00`;
    const endH = String(Math.min(23, Number(hh) + 2)).padStart(2, '0');
    const body = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//wedding//invite//EN', 'BEGIN:VEVENT', `DTSTART;TZID=Asia/Seoul:${start}`, `DTEND;TZID=Asia/Seoul:${d}T${endH}${mm}00`, `SUMMARY:${(cfg.groom || '')} ♥ ${(cfg.bride || '')} 결혼식`, `LOCATION:${(cfg.venue || '')} ${(cfg.address || '')}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    return 'data:text/calendar;charset=utf-8,' + encodeURIComponent(body);
  }

  async function encrypt(pubJwk, payload) {
    const pub = await crypto.subtle.importKey('jwk', pubJwk, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['encrypt']);
    const aes = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt']);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aes, new TextEncoder().encode(JSON.stringify(payload)));
    const k = await crypto.subtle.encrypt({ name: 'RSA-OAEP' }, pub, await crypto.subtle.exportKey('raw', aes));
    return { k: b64(k), iv: b64(iv), ct: b64(ct) };
  }
  async function submit(cfg, payload) {
    const b = cfg.backend || {};
    if (!b.projectId || !b.apiKey || !cfg.publicKey) throw new Error('not configured');
    const sealed = await encrypt(cfg.publicKey, payload);
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(b.projectId)}/databases/(default)/documents/rsvps?key=${encodeURIComponent(b.apiKey)}`;
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: { k: { stringValue: sealed.k }, iv: { stringValue: sealed.iv }, ct: { stringValue: sealed.ct }, side: { stringValue: payload.side } } }) });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return true;
  }

  /** render(el, cfg, { lang, side, preview }) */
  function render(el, cfg, opts = {}) {
    let lang = opts.lang || cfg.lang || 'ko';
    const side = opts.side || '';
    const f = cfg.fields || {};
    const qs = cfg.questions || [];
    const accent = cfg.accent || '#a03f59';
    const draw = () => {
      const t = T[lang];
      const closed = cfg.open === false || (cfg.deadline && new Date(cfg.deadline + 'T23:59:59') < new Date());
      const gift = (list, title) => (list || []).filter((a) => a.number).length ? `<details class="iv-acc"><summary>${esc(title)}</summary>${(list || []).filter((a) => a.number).map((a) => `<div class="iv-acc-row"><div><div class="iv-acc-who">${esc(a.holder || '')}</div><div class="iv-acc-no">${esc(a.bank || '')} ${esc(a.number)}</div></div><button type="button" class="iv-copy" data-copy="${esc((a.bank || '') + ' ' + a.number)}">${t.copy}</button></div>`).join('')}</details>` : '';
      const q = (name, label, req, control) => `<label class="iv-q"><span>${esc(label)}${req ? ' <em>*</em>' : ''}</span>${control}</label>`;
      el.innerHTML = `
      <div class="iv" style="--iv:${esc(accent)}">
        <div class="iv-top"><button type="button" class="iv-lang">${lang === 'ko' ? 'EN' : '한국어'}</button></div>
        ${cfg.photo ? `<div class="iv-photo" style="background-image:url('${esc(cfg.photo)}')"></div>` : '<div class="iv-mark">囍</div>'}
        <div class="iv-eyebrow">${lang === 'ko' ? '결혼합니다' : 'We’re getting married'}</div>
        <h1 class="iv-names">${esc(cfg.groom || 'Groom')} <span>&amp;</span> ${esc(cfg.bride || 'Bride')}</h1>
        <div class="iv-when">${esc(fmtDate(cfg.date, lang))}${cfg.time ? ' · ' + esc(cfg.time) : ''}</div>
        <div class="iv-where">${esc(cfg.venue || '')}${cfg.hall ? ' · ' + esc(cfg.hall) : ''}</div>
        ${(lang === 'ko' ? cfg.greetingKo : cfg.greetingEn) ? `<div class="iv-greet">${nl(lang === 'ko' ? cfg.greetingKo : cfg.greetingEn)}</div>` : ''}
        ${(cfg.groomParents || cfg.brideParents) ? `<div class="iv-family">${cfg.groomParents ? `<div>${esc(cfg.groomParents)} <b>${esc(cfg.groom || '')}</b></div>` : ''}${cfg.brideParents ? `<div>${esc(cfg.brideParents)} <b>${esc(cfg.bride || '')}</b></div>` : ''}</div>` : ''}
        <div class="iv-actions"><a class="iv-btn ghost" href="${ics(cfg)}" download="wedding.ics">📅 ${t.calendar}</a></div>
        ${cfg.address ? `<div class="iv-sec"><div class="iv-h">${t.directions}</div><div class="iv-addr">${esc(cfg.address)}</div>
          <div class="iv-maps"><a target="_blank" rel="noopener" href="https://map.naver.com/p/search/${encodeURIComponent(cfg.address)}">Naver</a><a target="_blank" rel="noopener" href="https://map.kakao.com/?q=${encodeURIComponent(cfg.address)}">Kakao</a><a target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(cfg.address)}">Google</a></div>
          ${cfg.transport ? `<div class="iv-note">${nl(cfg.transport)}</div>` : ''}</div>` : ''}
        ${(gift(cfg.accountsGroom) || gift(cfg.accountsBride)) ? `<div class="iv-sec"><div class="iv-h">${t.gifts}</div>${gift(cfg.accountsGroom, (lang === 'ko' ? '신랑측' : 'Groom’s side'))}${gift(cfg.accountsBride, (lang === 'ko' ? '신부측' : 'Bride’s side'))}</div>` : ''}
        <div class="iv-sec iv-form-sec" id="iv-rsvp">
          <div class="iv-h">${t.rsvp}</div>
          ${cfg.deadline ? `<div class="iv-note">${t.deadline}: ${esc(fmtDate(cfg.deadline, lang))}</div>` : ''}
          ${closed ? `<div class="iv-closed">${t.closed}</div>` : `
          <form class="iv-form" novalidate>
            ${side ? `<input type="hidden" name="side" value="${esc(side)}">` : `<div class="iv-q"><span>${t.side} <em>*</em></span><div class="iv-choices two"><input type="radio" id="ivs-g" name="side" value="groom"><label for="ivs-g">${t.groom}</label><input type="radio" id="ivs-b" name="side" value="bride"><label for="ivs-b">${t.bride}</label></div></div>`}
            ${q('name', t.name, true, '<input type="text" name="name" maxlength="60" autocomplete="name">')}
            <div class="iv-q"><span>${t.att} <em>*</em></span><div class="iv-choices"><input type="radio" id="iva-y" name="attending" value="yes" checked><label for="iva-y">${t.yes}</label><input type="radio" id="iva-n" name="attending" value="no"><label for="iva-n">${t.no}</label><input type="radio" id="iva-m" name="attending" value="maybe"><label for="iva-m">${t.maybe}</label></div></div>
            ${f.people !== false ? q('people', t.people, false, `<select name="people">${[1, 2, 3, 4, 5, 6].map((n) => `<option value="${n}">${n}</option>`).join('')}</select>`) : ''}
            ${f.relation !== false ? q('group', t.relation, false, `<select name="group">${RELATIONS.map(([v, ko, en]) => `<option value="${v}"${v === 'friends' ? ' selected' : ''}>${lang === 'ko' ? ko : en}</option>`).join('')}</select>`) : ''}
            ${qs.map((x, i) => q('q' + i, (lang === 'ko' ? x.ko : x.en) || x.ko || x.en || 'Question', !!x.required, x.type === 'choice' ? `<select name="q${i}"><option value=""></option>${String(x.options || '').split(',').map((o) => o.trim()).filter(Boolean).map((o) => `<option>${esc(o)}</option>`).join('')}</select>` : `<input type="text" name="q${i}" maxlength="200">`)).join('')}
            ${f.contact !== false ? q('contact', t.contact + ' (' + t.opt + ')', false, '<input type="tel" name="contact" maxlength="80">') : ''}
            ${f.message !== false ? q('message', t.message + ' (' + t.opt + ')', false, '<textarea name="message" maxlength="500"></textarea>') : ''}
            <input class="iv-hp" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
            <button class="iv-btn" type="submit">${t.send}</button>
            <div class="iv-err" role="alert"></div>
            ${opts.preview ? `<div class="iv-note" style="text-align:center">${t.preview}</div>` : ''}
          </form>`}
        </div>
        ${cfg.contactNote ? `<div class="iv-foot">${nl(cfg.contactNote)}</div>` : ''}
      </div>`;
      el.querySelector('.iv-lang').addEventListener('click', () => { lang = lang === 'ko' ? 'en' : 'ko'; draw(); });
      el.querySelectorAll('.iv-copy').forEach((b) => b.addEventListener('click', () => { (navigator.clipboard ? navigator.clipboard.writeText(b.dataset.copy) : Promise.reject()).then(() => { b.textContent = T[lang].copied; }, () => {}); }));
      const form = el.querySelector('.iv-form');
      if (form) form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const t2 = T[lang];
        const data = Object.fromEntries(new FormData(form).entries());
        const err = form.querySelector('.iv-err');
        if (data.website) return;
        if (!data.name || !data.name.trim()) { err.textContent = t2.needName; return; }
        if (!data.side) { err.textContent = t2.needSide; return; }
        for (let i = 0; i < qs.length; i++) if (qs[i].required && !String(data['q' + i] || '').trim()) { err.textContent = ((lang === 'ko' ? qs[i].ko : qs[i].en) || 'Question') + ' · ' + t2.required; return; }
        const answers = {};
        qs.forEach((x, i) => { if (data['q' + i]) answers[x.ko || x.en || 'q' + i] = String(data['q' + i]).slice(0, 200); });
        const payload = { side: data.side, name: data.name.trim().slice(0, 60), attending: data.attending, people: Number(data.people) || 1, group: data.group || '', contact: (data.contact || '').slice(0, 80), message: (data.message || '').slice(0, 500), answers, lang, time: new Date().toISOString() };
        const btn = form.querySelector('button[type=submit]');
        btn.disabled = true;
        try {
          if (!opts.preview) await (opts.submit || submit)(cfg, payload);
          const msg = payload.attending === 'yes' ? t2.see : payload.attending === 'no' ? t2.sorry : t2.later;
          el.querySelector('#iv-rsvp').innerHTML = `<div class="iv-done"><div class="iv-big">💌</div><div class="iv-h">${t2.thanks}, ${esc(payload.name)}${lang === 'ko' ? '님' : ''}!</div><div class="iv-note">${msg}</div><div class="iv-note">${t2.again}</div></div>`;
        } catch (ex) { btn.disabled = false; err.textContent = t2.err; }
      });
    };
    draw();
  }

  window.Invite = { render, submit, encrypt, T };
})();
