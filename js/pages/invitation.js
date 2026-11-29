/* Invitation & RSVP: the admin designs the mobile invitation (live phone preview), publishes it to the public page,
   shares links / QR codes, and reads all replies. Members can preview and read replies. */
(function () {
  const WP = window.WP, U = WP.util, UI = WP.ui, C = WP.calc, h = U.h;
  const S = () => WP.store;
  const ACCENTS = [['#a03f59', 'Rose'], ['#2f5d8a', 'Navy'], ['#3f7a5a', 'Sage'], ['#8a6a2f', 'Gold'], ['#5b4a8a', 'Plum'], ['#2d2a26', 'Ink']];
  const VENUE_INFO = {
    snu: { venue: '서울대학교 연구공원 웨딩홀', hall: '컨벤션홀', address: '서울특별시 관악구 관악로 1 서울대학교 연구공원 본관', transport: '낙성대역 4번 출구 → 마을버스 관악02 (연구공원 하차) · 지하 주차장 2시간 무료\nParking: 2 h free underground; bus 관악02 from Nakseongdae stn exit 4.' },
    sarang: { venue: '사랑의교회 언약채플', hall: '미션센터(북) 2층', address: '서울특별시 서초구 반포대로 121', transport: '2호선 서초역과 지하 연결 · 교회 지하 주차장 이용\nDirectly connected to Seocho Station (Line 2); church garage.' },
  };

  function defaults() {
    const s = S().state.settings.v;
    const sel = C.resolve(S().selection());
    const v = C.option('venue', sel['cat:venue']);
    const vi = VENUE_INFO[v && v.venueId] || {};
    const w = U.parseDate(s.weddingDate);
    return {
      groom: s.groomName && s.groomName !== 'Groom' ? s.groomName : '신랑', bride: s.brideName && s.brideName !== 'Bride' ? s.brideName : '신부',
      groomParents: '', brideParents: '',
      greetingKo: '서로가 마주보며 다져온 사랑을\n이제 함께 한 곳을 바라보며 걸어가려 합니다.\n저희의 새로운 시작을 축복해 주세요.',
      greetingEn: 'We would love for you to join us\nas we begin our life together.',
      venue: vi.venue || '', hall: vi.hall || '', address: vi.address || '', transport: vi.transport || '',
      accountsGroom: [{ bank: '', number: '', holder: '' }], accountsBride: [{ bank: '', number: '', holder: '' }],
      deadline: w ? U.iso(U.addDays(w, -30)) : '', open: true, lang: 'ko', accent: '#a03f59', photo: '',
      fields: { people: true, relation: true, contact: true, message: true }, questions: [], contactNote: '',
    };
  }
  const draft = () => Object.assign(defaults(), S().setting('invite') || {});
  const save = (d) => S().setKV('settings', 'invite', d, { silent: true });
  /** what the public page receives */
  function publicCfg(d) {
    const s = S().state.settings.v;
    return Object.assign({}, d, { date: s.weddingDate, time: s.weddingTime, backend: S().setting('rsvpFb') || null, publicKey: S().setting('rsvpPub') || null, publishedAt: new Date().toISOString() });
  }
  const hashOf = (o) => JSON.stringify(Object.assign({}, o, { publishedAt: '' }));

  let previewSide = 'groom';
  function editor(d, onChange) {
    const admin = S().isAdmin();
    const set = (k) => (v) => { d[k] = v; save(d); onChange(); };
    const txt = (k, ph) => UI.input('text', d[k], set(k), { placeholder: ph || '', disabled: !admin });
    const area = (k, rows) => { const t = h('textarea', { rows: rows || 3, disabled: !admin }); t.value = d[k] || ''; t.addEventListener('input', U.debounce(() => set(k)(t.value), 250)); return t; };
    const accounts = (k) => h('div.stack', { style: { gap: '6px', width: '100%' } },
      (d[k] || []).map((a, i) => h('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1.4fr 1fr auto', gap: '6px' } },
        ['bank', 'number', 'holder'].map((f) => UI.input('text', a[f], (v) => { d[k][i][f] = v; save(d); onChange(); }, { placeholder: { bank: '은행', number: '계좌번호', holder: '예금주' }[f], disabled: !admin })),
        admin ? h('button.btn.ghost.sm', { type: 'button', on: { click: () => { d[k].splice(i, 1); save(d); onChange(true); } } }, '✕') : h('span'))),
      admin ? h('button.todo-add', { type: 'button', on: { click: () => { d[k] = (d[k] || []).concat({ bank: '', number: '', holder: '' }); save(d); onChange(true); } } }, '＋ Add account') : null);
    const field = (k, label) => h('label.inline.small', UI.toggle(d.fields[k] !== false, (v) => { d.fields[k] = v; save(d); onChange(); }, label), label);
    const questions = h('div.stack', { style: { gap: '6px', width: '100%' } },
      (d.questions || []).map((q, i) => h('div.card', { style: { padding: '10px', display: 'grid', gap: '6px' } },
        h('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' } }, UI.input('text', q.ko, (v) => { q.ko = v; save(d); onChange(); }, { placeholder: '질문 (한국어)', disabled: !admin }), UI.input('text', q.en, (v) => { q.en = v; save(d); onChange(); }, { placeholder: 'Question (English)', disabled: !admin })),
        h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' } },
          UI.seg([{ value: 'text', label: 'Text' }, { value: 'choice', label: 'Choice' }], q.type || 'text', (v) => { q.type = v; save(d); onChange(true); }),
          q.type === 'choice' ? UI.input('text', q.options, (v) => { q.options = v; save(d); onChange(); }, { placeholder: 'Options, comma-separated', style: { flex: 1 }, disabled: !admin }) : null,
          h('label.inline.small', UI.toggle(!!q.required, (v) => { q.required = v; save(d); onChange(); }), 'Required'),
          admin ? h('button.btn.ghost.sm.danger', { type: 'button', on: { click: () => { d.questions.splice(i, 1); save(d); onChange(true); } } }, 'Remove') : null))),
      admin ? h('button.todo-add', { type: 'button', on: { click: () => { d.questions = (d.questions || []).concat({ ko: '', en: '', type: 'text', required: false }); save(d); onChange(true); } } }, '＋ Add a question') : null);
    return h('div.stack', { style: { gap: 'var(--gap)' } },
      admin ? null : UI.callout('👀', 'Only the admin can edit the invitation. You can preview it and see the replies.', 'info'),
      UI.card('Couple', UI.props([
        ['Groom', txt('groom')], ['Groom’s parents', txt('groomParents', '예: 김OO · 이OO 의 아들')],
        ['Bride', txt('bride')], ['Bride’s parents', txt('brideParents', '예: 박OO · 최OO 의 딸')],
        ['Date & time', h('span', U.fmtDate(S().setting('weddingDate')) + ' · ' + (S().setting('weddingTime') || ''), h('a.small', { href: '#/settings', style: { marginLeft: '8px' } }, 'change'))],
        ['Cover photo URL', txt('photo', 'https://… (optional)')],
      ])),
      UI.card('Greeting', h('div.stack', h('div.small.muted', '한국어'), area('greetingKo', 4), h('div.small.muted', 'English'), area('greetingEn', 3))),
      UI.card('Venue & directions', UI.props([
        ['Venue', txt('venue')], ['Hall', txt('hall')], ['Address', txt('address')],
        ['Directions & parking', area('transport', 3), true],
      ])),
      UI.card('Gift accounts (마음 전하실 곳)', h('div.stack', h('div.small.muted', 'Groom side'), accounts('accountsGroom'), h('div.small.muted', { style: { marginTop: '6px' } }, 'Bride side'), accounts('accountsBride'), h('div.tiny.muted', 'Shown folded on the public page with a copy button. Leave empty to hide.'))),
      UI.card('RSVP form', h('div.stack', { style: { gap: '10px' } },
        UI.props([
          ['Accepting replies', UI.toggle(d.open !== false, set('open'))],
          ['Reply by', UI.input('date', d.deadline, set('deadline'), { disabled: !admin })],
          ['Default language', UI.seg([{ value: 'ko', label: '한국어' }, { value: 'en', label: 'English' }], d.lang || 'ko', set('lang'))],
          ['Colour', h('div', { style: { display: 'flex', gap: '6px' } }, ACCENTS.map(([c, n]) => h('button', { type: 'button', title: n, 'aria-label': n, style: { width: '24px', height: '24px', borderRadius: '50%', background: c, border: d.accent === c ? '3px solid var(--ink)' : '2px solid var(--surface)', boxShadow: '0 0 0 1px var(--line-2)', cursor: 'pointer' }, on: { click: () => { if (admin) { set('accent')(c); onChange(true); } } } })))],
        ]),
        h('div', { style: { display: 'flex', gap: '14px', flexWrap: 'wrap' } }, field('people', 'Number of guests'), field('relation', 'Relation'), field('contact', 'Contact'), field('message', 'Message')),
        h('div.small', { style: { fontWeight: 650 } }, 'Extra questions'), questions)),
      UI.card('Footer note', area('contactNote', 2)));
  }

  function linksBlock() {
    const qrBox = h('div.qr-box');
    const row = (side, label, color) => h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' } },
      UI.tag(label, color), h('code.small', { style: { flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, WP.rsvp.link(side)),
      h('button.btn.sm', { type: 'button', on: { click: () => (navigator.clipboard ? navigator.clipboard.writeText(WP.rsvp.link(side)) : Promise.reject()).then(() => UI.toast('Link copied'), () => {}) } }, 'Copy'),
      h('button.btn.ghost.sm', { type: 'button', on: { click: () => showQR(side, qrBox) } }, 'QR'),
      h('a.btn.ghost.sm', { href: WP.rsvp.link(side), target: '_blank', rel: 'noopener' }, 'Open ↗'));
    return UI.card('Share', h('div.stack', { style: { gap: '8px' } }, row('groom', 'Groom’s guests', 'blue'), row('bride', 'Bride’s guests', 'pink'), qrBox, h('div.tiny.muted', 'Each link pre-selects the side, so replies land in the right list. QR codes are handy for paper invitations.')));
  }
  let qrLib = null;
  function showQR(side, box) {
    const go = () => {
      const q = window.qrcode(0, 'M'); q.addData(WP.rsvp.link(side)); q.make();
      U.clear(box);
      const wrap = h('div', { style: { display: 'flex', gap: '12px', alignItems: 'center', marginTop: '6px' } });
      wrap.innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
      wrap.appendChild(h('div.small', h('div', { style: { fontWeight: 650 } }, side === 'groom' ? 'Groom’s guests' : 'Bride’s guests'), h('div.muted', 'Right-click to save the QR')));
      box.appendChild(wrap);
    };
    if (window.qrcode) return go();
    if (!qrLib) qrLib = new Promise((res, rej) => { const sc = h('script', { src: 'https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js' }); sc.onload = res; sc.onerror = rej; document.head.appendChild(sc); });
    qrLib.then(go, () => UI.toast('QR library failed to load', { err: true }));
  }

  WP.pages.invite = {
    render(view) {
      const d = draft();
      const admin = S().isAdmin();
      const pub = S().setting('invitePub');
      const changed = pub && pub.hash !== hashOf(publicCfg(d));
      const status = !WP.rsvp.configured() ? UI.tag('Reply database not set up', 'gray') : !pub ? UI.tag('Not published', 'yellow') : changed ? UI.tag('Unpublished changes', 'yellow') : UI.tag('Live · published ' + U.ago(Date.parse(pub.at)), 'green');
      const publish = async () => {
        if (!WP.rsvp.configured()) { UI.toast('Connect the reply database first (Setup tab)', { err: true }); return; }
        try {
          const ak = WP.auth.adminKey() || (await (async () => { const pw = await UI.prompt('Confirm your password to publish', { placeholder: 'Your password', ok: 'Unlock' }); if (!pw) throw new Error('Cancelled'); const p = await WP.auth.signIn(S().prefs().me, pw); WP.auth.setAdminKey(p.a); return p.a; })());
          const cfg = publicCfg(draft());
          await WP.auth.publishFile('rsvp.json', cfg, ak, 'Publish invitation');
          S().setSetting('invitePub', { at: cfg.publishedAt, by: S().who(), hash: hashOf(cfg) });
          UI.toast('Invitation published · live in about a minute');
        } catch (e) { UI.toast('Publishing failed: ' + e.message, { err: true }); }
      };
      view.appendChild(UI.pageHead('💌', 'Invitation & RSVP', '모바일 청첩장', 'Design the invitation, preview it, publish, and collect replies.',
        [status, admin ? h('button.btn.primary', { type: 'button', on: { click: publish } }, 'Publish') : null, h('a.btn', { href: WP.rsvp.link(previewSide), target: '_blank', rel: 'noopener' }, 'Open public page ↗')]));
      let current = UI.viewState('invite', 'design');
      const host = h('div');
      if (current === 'design') {
        const phone = h('div.phone');
        const draw = () => window.Invite.render(phone, publicCfg(draft()), { preview: true, side: previewSide });
        const sideSeg = UI.seg([{ value: 'groom', label: 'Groom link' }, { value: 'bride', label: 'Bride link' }, { value: '', label: 'No side' }], previewSide, (v) => { previewSide = v; draw(); });
        const ed = editor(d, (structural) => { if (structural) WP.render(); else draw(); });
        host.appendChild(h('div.inv-layout', h('div.stack', { style: { gap: 'var(--gap)' } }, linksBlock(), ed), h('div.inv-preview', h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center' } }, h('span.small.muted', 'Preview as'), sideSeg), phone, h('div.tiny.muted', 'Live preview · nothing is sent from here'))));
        requestAnimationFrame(draw);
      } else if (current === 'replies') host.appendChild(WP.rsvp.responsesView(''));
      else host.appendChild(admin ? h('div.card', WP.rsvp.setupBlock()) : UI.callout('🔒', 'Only the admin can set up the reply database.', 'info'));
      view.appendChild(h('div.block', UI.views('invite', [{ id: 'design', icon: '🎨', label: 'Design & preview' }, { id: 'replies', icon: '📋', label: 'All replies' }, { id: 'setup', icon: '⚙️', label: 'Setup' }], current, (v) => { current = v; WP.render(); }), host));
    },
  };
})();
