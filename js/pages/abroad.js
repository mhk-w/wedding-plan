/* Trips & abroad: clocks, trips as a timeline, and short researched notes on paperwork, visas, phones and money. */
(function () {
  const WP = window.WP, U = WP.util, UI = WP.ui, h = U.h;
  const S = () => WP.store;
  const O = () => WP.OPT;

  function clocks() {
    const el = h('div');
    const draw = () => {
      const now = new Date();
      const t = (tz) => now.toLocaleTimeString('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit' });
      const d = (tz) => now.toLocaleDateString('en-US', { timeZone: tz, weekday: 'short' });
      const at = (tz, hKST) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), hKST - 9)).toLocaleTimeString('en-US', { timeZone: tz, hour: 'numeric' });
      U.clear(el).appendChild(UI.kpis([
        { label: '🇰🇷 Seoul', value: t('Asia/Seoul'), sub: d('Asia/Seoul') },
        { label: '🌉 San Francisco', value: t('America/Los_Angeles'), sub: d('America/Los_Angeles') },
        { label: '🏙️ Chicago', value: t('America/Chicago'), sub: d('America/Chicago') },
        { label: 'Vendor hours (10–19 KST)', value: `${at('America/Los_Angeles', 10)}–${at('America/Los_Angeles', 19)} PT`, sub: `${at('America/Chicago', 10)}–${at('America/Chicago', 19)} CT, evening before` },
      ]));
    };
    draw();
    const iv = setInterval(() => (document.body.contains(el) ? draw() : clearInterval(iv)), 30000);
    return el;
  }

  function gantt(trips, onOpen) {
    const w = U.parseDate(S().setting('weddingDate'));
    const start = new Date(U.today().getFullYear(), U.today().getMonth(), 1);
    const end = w ? new Date(w.getFullYear(), w.getMonth() + 2, 1) : U.addDays(start, 400);
    const span = end - start;
    const pos = (d) => U.clamp(100 * (d - start) / span, 0, 100);
    const months = [];
    for (let d = new Date(start); d < end; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) months.push(d);
    const colorOf = (t) => (O().tripStatus.find((s) => s.value === t.status) || { color: 'gray' }).color;
    return h('div.gantt',
      h('div.gantt-months', h('span'), h('div.m', months.filter((m, i) => i % 2 === 0).map((m) => h('span', { style: { left: pos(m) + '%' } }, m.toLocaleDateString('en-US', { month: 'short' }) + (m.getMonth() === 0 ? " '" + String(m.getFullYear()).slice(2) : ''))))),
      trips.filter((t) => t.depart).sort((a, b) => (a.depart < b.depart ? -1 : 1)).map((t) => {
        const a = U.parseDate(t.depart), b = U.parseDate(t.return || t.depart);
        return h('div.gantt-row', h('span.g-lab', { title: t.purpose }, t.purpose || 'Trip'),
          h('div.gantt-track',
            w ? h('div.gantt-mark', { style: { left: pos(w) + '%' }, title: 'Wedding' }) : null,
            h('div.gantt-bar.c-' + colorOf(t), { style: { left: pos(a) + '%', width: Math.max(0.8, pos(b) - pos(a)) + '%' }, title: `${U.fmtDate(a)} → ${U.fmtDate(b)}`, tabindex: '0', on: { click: () => onOpen(t) } })));
      }));
  }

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

  WP.pages.abroad = {
    render(view) {
      const s = S().state.settings.v;
      const trips = S().list('trips');
      const F = fields();
      const cfg = { collection: 'trips', fields: F, titleKey: 'purpose', rows: trips, defaultSort: { key: 'depart', dir: 1 }, newRecord: () => ({ id: U.uid('tr-'), purpose: '', who: 'both', status: 'idea' }) };
      view.appendChild(UI.pageHead('✈️', 'Trips & abroad', '해외 준비', `Planning from ${s.groomCity || 'San Francisco'} and ${s.brideCity || 'Chicago'}. Confirm visa points with your international offices.`,
        [h('button.btn.primary', { type: 'button', on: { click: () => { const r = S().upsert('trips', cfg.newRecord()); UI.record(cfg, r); } } }, '＋ Trip')]));
      view.appendChild(clocks());
      view.appendChild(UI.block('Trips to Seoul', h('div.stack', { style: { gap: '12px' } },
        h('div.card', gantt(trips, (t) => UI.record(cfg, t))),
        UI.grid(cfg),
        h('div.tiny.muted', 'Typical round trips (Nov 2026): SFO–ICN $700–1,200 · ORD–ICN nonstop $1,300–1,800 (Korean Air only) · one-stop from ~$800.')), { count: trips.length }));
      view.appendChild(UI.block('Paperwork, visas, phones & money', h('div.stack', { style: { gap: '2px' } }, WP.DEFAULTS.info.map((c) => UI.toggleBlock('info-' + c.id, h('span', c.icon ? c.icon + ' ' : '', c.title, c.ko ? h('span.muted', { style: { fontWeight: 400, marginLeft: '6px' } }, c.ko) : null),
        h('div.small', c.action ? h('div', { style: { marginBottom: '6px' } }, UI.callout('✅', c.action, 'good')) : null,
          h('ul', { style: { margin: '0', paddingLeft: '18px' } }, c.items.map((it) => h('li', { style: { margin: '3px 0' } }, it.t, it.src ? [' ', UI.src(it.src)] : null, it.inferred ? h('span.pill.c-yellow', { style: { marginLeft: '6px', height: '18px', fontSize: '.7rem' } }, 'inferred') : null)))))))));
    },
  };
})();
