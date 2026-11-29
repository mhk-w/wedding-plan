/* Travel timeline: a Gantt chart of trips to Seoul, the wedding, the honeymoon (from the Honeymoon page) and travel
   deadlines; the trips table; clocks; short researched notes on paperwork, visas, phones and money. */
(function () {
  const WP = window.WP, U = WP.util, UI = WP.ui, h = U.h;
  const S = () => WP.store;
  const O = () => WP.OPT;
  const HM_COLORS = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)', 'var(--s6)'];

  const fields = () => [
    { key: 'purpose', label: 'Trip', type: 'text', minWidth: '240px' },
    { key: 'who', label: 'Who', type: 'select', options: O().who, width: '100px' },
    { key: 'depart', label: 'Leave US', type: 'date', width: '150px' },
    { key: 'return', label: 'Back in US', type: 'date', width: '150px' },
    { key: 'days', label: 'Days', type: 'computed', num: true, width: '70px', get: (r) => (r.depart && r.return ? U.daysBetween(U.parseDate(r.depart), U.parseDate(r.return)) : '') },
    { key: 'status', label: 'Status', type: 'select', options: O().tripStatus, width: '120px' },
    { key: 'cost', label: 'Cost', type: 'money', width: '120px', sum: true, sumFmt: U.krw },
    { key: 'flights', label: 'Flights', type: 'text', minWidth: '130px', hiddenByDefault: true },
    { key: 'notes', label: 'To do on this trip', type: 'long' },
  ];
  const tripCfg = () => ({ collection: 'trips', fields: fields(), titleKey: 'purpose', rows: S().list('trips'), defaultSort: { key: 'depart', dir: 1 }, newRecord: () => ({ id: U.uid('tr-'), purpose: '', who: 'both', status: 'idea' }) });

  function honeymoonSegments() {
    const hm = S().list('hmPlaces').filter((p) => p.cat === 'city' && p.pick !== false).sort((a, b) => U.num(a.order, 99) - U.num(b.order, 99));
    const startStr = S().kv('prep', 'hm.start', '');
    const w = U.parseDate(S().setting('weddingDate'));
    let d = startStr ? U.parseDate(startStr) : w ? U.addDays(w, 1) : null;
    if (!d) return [];
    return hm.map((p) => { const a = d; d = U.addDays(d, U.num(p.nights, 0)); return { label: p.name, a, b: d }; }).filter((x) => x.b > x.a);
  }

  function gantt() {
    const wrap = h('div.tl');
    const draw = () => {
      const w = U.parseDate(S().setting('weddingDate'));
      const today = U.today();
      const trips = S().list('trips').filter((t) => t.depart).sort((a, b) => (a.depart < b.depart ? -1 : 1));
      const hm = honeymoonSegments();
      const lastHm = hm.length ? hm[hm.length - 1].b : w;
      const start = new Date(today.getFullYear(), today.getMonth(), 1);
      const endBase = [lastHm, w, ...trips.map((t) => U.parseDate(t.return || t.depart))].filter(Boolean).reduce((m, d) => (d > m ? d : m), today);
      const end = new Date(endBase.getFullYear(), endBase.getMonth() + 1, 1);
      const pos = (d) => U.clamp(100 * (d - start) / (end - start), 0, 100);
      const months = [];
      for (let m = new Date(start); m < end; m = new Date(m.getFullYear(), m.getMonth() + 1, 1)) months.push(m);
      const tasks = S().list('tasks').filter((t) => (t.cat === 'abroad' || t.cat === 'admin') && WP.taskDue(t));
      const bar = (a, b, color, label, tip, onClick, cls) => {
        const wpct = Math.max(0.6, pos(b) - pos(a));
        const narrow = wpct < 7 && cls !== 'seg';
        const el = h('div.tl-bar' + (cls ? '.' + cls : '') + (narrow ? '.narrow' : ''), { style: { left: pos(a) + '%', width: wpct + '%', background: color }, tabindex: '0', role: 'button', 'aria-label': label }, h('span', label));
        UI.tip(el, tip);
        if (onClick) { el.addEventListener('click', onClick); el.addEventListener('keydown', (e) => { if (e.key === 'Enter') onClick(); }); }
        return el;
      };
      const row = (label, sub, ...content) => h('div.tl-row', h('div.tl-lab', h('div', { style: { fontWeight: 600 } }, label), sub ? h('div.tiny.muted', sub) : null), h('div.tl-track', months.map((m, i) => (i % 2 ? h('div.tl-band', { style: { left: pos(m) + '%', width: (pos(months[i + 1] || end) - pos(m)) + '%' } }) : null)), content));
      const statusColor = (t) => ({ idea: 'var(--muted)', planned: 'var(--s4)', booked: 'var(--s3)', done: 'var(--s1)' }[t.status || 'idea']);
      U.clear(wrap);
      U.append(wrap, [
        h('div.tl-row.tl-head', h('div.tl-lab'), h('div.tl-track', months.map((m) => h('div.tl-month', { style: { left: pos(m) + '%' } }, m.toLocaleDateString('en-US', { month: 'short' }) + (m.getMonth() === 0 || m === months[0] ? " '" + String(m.getFullYear()).slice(2) : ''))))),
        trips.map((t) => {
          const a = U.parseDate(t.depart), b = U.parseDate(t.return || t.depart);
          const who = (O().who.find((x) => x.value === t.who) || {}).label || '';
          return row(t.purpose || 'Trip', `${who} · ${U.daysBetween(a, b)} days · ${(O().tripStatus.find((x) => x.value === t.status) || {}).label || 'Idea'}`,
            bar(a, U.addDays(b, 1), statusColor(t), U.fmtDate(a, { month: 'short', day: 'numeric' }) + ' – ' + U.fmtDate(b, { month: 'short', day: 'numeric' }), () => h('div', h('strong', t.purpose), h('div', U.fmtDate(a) + ' → ' + U.fmtDate(b)), t.notes ? h('div.muted', String(t.notes).slice(0, 120)) : null), () => UI.record(tripCfg(), t)));
        }),
        hm.length ? row('🌴 Honeymoon', hm.map((x) => x.label).join(' → '), hm.map((x, i) => bar(x.a, x.b, HM_COLORS[i % HM_COLORS.length], x.label, () => h('div', h('strong', x.label), h('div', U.fmtDate(x.a, { month: 'short', day: 'numeric' }) + ' – ' + U.fmtDate(x.b, { month: 'short', day: 'numeric' })), h('div.muted', 'Open the Honeymoon page')), () => WP.go('honeymoon'), 'seg'))) : null,
        row('📌 Deadlines', 'travel & paperwork', tasks.map((t) => {
          const d = WP.taskDue(t);
          const done = t.status === 'done' || t.status === 'skip';
          const m = h('div.tl-mark' + (done ? '.done' : d < today ? '.late' : ''), { style: { left: pos(d) + '%' }, tabindex: '0' });
          UI.tip(m, () => h('div', h('strong', t.title), h('div', U.fmtDate(d)), done ? h('div.muted', 'done') : null));
          m.addEventListener('click', () => WP.go('timeline'));
          return m;
        })),
        h('div.tl-lines', h('div.tl-lab'), h('div.tl-track',
          h('div.tl-now', { style: { left: pos(today) + '%' } }, h('span', 'Today')),
          w ? h('div.tl-wed', { style: { left: pos(w) + '%' } }, h('span', '💍 Wedding')) : null)),
      ]);
    };
    draw();
    return wrap;
  }

  function clocks() {
    const el = h('div.clocks');
    const draw = () => {
      const now = new Date();
      const t = (tz) => now.toLocaleTimeString('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit' });
      const at = (tz, hKST) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), hKST - 9)).toLocaleTimeString('en-US', { timeZone: tz, hour: 'numeric' });
      U.clear(el);
      U.append(el, [
        h('span', '🇰🇷 Seoul ', h('b', t('Asia/Seoul'))), h('span', '🌉 SF ', h('b', t('America/Los_Angeles'))), h('span', '🏙️ Chicago ', h('b', t('America/Chicago'))),
        h('span.muted', `Korean office hours (10–19 KST) = ${at('America/Los_Angeles', 10)}–${at('America/Los_Angeles', 19)} PT · ${at('America/Chicago', 10)}–${at('America/Chicago', 19)} CT the evening before`),
      ]);
    };
    draw();
    const iv = setInterval(() => (document.body.contains(el) ? draw() : clearInterval(iv)), 30000);
    return el;
  }

  WP.pages.abroad = {
    render(view) {
      const trips = S().list('trips');
      const next = trips.filter((t) => t.depart && U.parseDate(t.depart) >= U.today()).sort((a, b) => (a.depart < b.depart ? -1 : 1))[0];
      const daysKR = U.sum(trips.filter((t) => t.depart && t.return), (t) => U.daysBetween(U.parseDate(t.depart), U.parseDate(t.return)));
      const hm = honeymoonSegments();
      const cfg = tripCfg();
      view.appendChild(UI.pageHead('🧭', 'Travel timeline', '여행 일정', 'Trips home, the wedding and the honeymoon on one timeline. Confirm visa points with your international offices.',
        [h('button.btn.primary', { type: 'button', on: { click: () => { const r = S().upsert('trips', cfg.newRecord()); UI.record(cfg, r); } } }, '＋ Trip')]));
      view.appendChild(UI.kpis([
        { label: 'Next trip to Seoul', value: next ? U.fmtDate(next.depart, { month: 'short', day: 'numeric' }) : '—', sub: next ? `in ${U.daysBetween(U.today(), U.parseDate(next.depart))} days · ${next.purpose || ''}` : 'Add a trip', accent: true },
        { label: 'Trips planned', value: String(trips.length), sub: `${trips.filter((t) => t.status === 'booked' || t.status === 'done').length} booked` },
        { label: 'Days in Korea', value: String(daysKR), sub: 'across all trips' },
        { label: 'Honeymoon', value: hm.length ? U.fmtDate(hm[0].a, { month: 'short', day: 'numeric' }) + ' – ' + U.fmtDate(hm[hm.length - 1].b, { month: 'short', day: 'numeric' }) : '—', sub: hm.length ? hm.length + ' stops · details on Honeymoon' : '' },
      ]));
      view.appendChild(h('div.block', h('div.card', h('div.legend', h('span', h('span.swatch', { style: { background: 'var(--muted)' } }), 'Idea'), h('span', h('span.swatch', { style: { background: 'var(--s4)' } }), 'Dates set'), h('span', h('span.swatch', { style: { background: 'var(--s3)' } }), 'Booked'), h('span', h('span.swatch', { style: { background: 'var(--s1)' } }), 'Done'), h('span', '◆ deadline')), gantt(), clocks())));
      view.appendChild(UI.block('Trips', UI.grid(cfg), { count: trips.length }));
      view.appendChild(UI.block('Paperwork, visas, phones & money', h('div.stack', { style: { gap: '2px' } }, WP.DEFAULTS.info.filter((c) => c.id !== 'usparty').map((c) => UI.toggleBlock('info-' + c.id, h('span', c.icon ? c.icon + ' ' : '', c.title, c.ko ? h('span.muted', { style: { fontWeight: 400, marginLeft: '6px' } }, c.ko) : null),
        h('div.small', c.action ? h('div', { style: { marginBottom: '6px' } }, UI.callout('✅', c.action, 'good')) : null,
          h('ul', { style: { margin: '0', paddingLeft: '18px' } }, c.items.map((it) => h('li', { style: { margin: '3px 0' } }, it.t, it.src ? [' ', UI.src(it.src)] : null, it.inferred ? h('span.pill.c-yellow', { style: { marginLeft: '6px', height: '18px', fontSize: '.7rem' } }, 'inferred') : null)))))))));
    },
  };
})();
