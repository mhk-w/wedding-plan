/* Overview: a calm, live summary. Hero + countdown, collapsible alerts, four headline cards, the road to the
   wedding (key milestones, trips, wedding, honeymoon on one line), next 30 days, readiness, live activity. */
(function () {
  const WP = window.WP, U = WP.util, UI = WP.ui, C = WP.calc, h = U.h;
  const S = () => WP.store;
  const O = () => WP.OPT;
  const every = (ms, el, fn) => { const t = setInterval(() => (document.body.contains(el) ? fn() : clearInterval(t)), ms); };
  const isOpen = (t) => t.status !== 'done' && t.status !== 'skip';
  const md = (d) => U.fmtDate(d, { month: 'short', day: 'numeric' });

  function weddingInstant() {
    const d = S().setting('weddingDate'); if (!d) return null;
    const [y, m, dd] = d.split('-').map(Number);
    const [hh, mm] = String(S().setting('weddingTime') || '12:00').split(':').map(Number);
    return new Date(Date.UTC(y, m - 1, dd, (hh || 0) - 9, mm || 0)); // ceremony time is Seoul time
  }

  function hero() {
    const s = S().state.settings.v;
    const cd = h('div.countdown', { 'aria-label': 'Countdown to the ceremony' });
    const tick = () => {
      const w = weddingInstant(); if (!w) return;
      let ms = Math.max(0, w - Date.now());
      const d = Math.floor(ms / 864e5); ms -= d * 864e5;
      const hr = Math.floor(ms / 36e5); ms -= hr * 36e5;
      U.clear(cd);
      [[d, 'days'], [hr, 'hours'], [Math.floor(ms / 6e4), 'min']].forEach(([v, l]) => cd.appendChild(h('div.u', h('b', String(v)), h('span', l))));
    };
    tick(); every(30000, cd, tick);
    const live = h('div.ov-live');
    const drawLive = () => {
      const signed = S().prefs().signedIn && WP.sync.enabled();
      const last = S().recent(20).find((x) => x.by && x.by !== S().who());
      U.clear(live);
      U.append(live, [h('span.live-dot' + (signed && WP.sync.status !== 'error' ? '' : '.off')),
        signed ? (last ? h('span', h('b', S().whoLabel(last.by)), ' edited ' + U.ago(last.ts)) : h('span', 'Live')) : h('a', { href: '#', on: { click: (e) => { e.preventDefault(); WP.signIn(); } } }, 'Sign in to share')]);
    };
    drawLive(); every(15000, live, drawLive);
    const venues = WP.DEFAULTS.venues.map((v) => h('span.ov-venue', h('span', v.short), UI.pillSelect(O().venueStatus, S().kv('venueqa', 'status:' + v.id, 'considering'), (x) => S().setKV('venueqa', 'status:' + v.id, x), { label: v.name + ' status' })));
    return h('div.ov-hero',
      h('div', h('div.names', `${s.groomName || 'Groom'} & ${s.brideName || 'Bride'}`),
        h('div.meta', h('span', '💍 ' + U.fmtDate(s.weddingDate, { weekday: 'short', month: 'long', day: 'numeric', year: 'numeric' }) + (s.weddingTime ? ' · ' + s.weddingTime : '')), live),
        h('div.ov-venues', venues)),
      cd);
  }

  function alerts() {
    const list = (WP.DEFAULTS.alerts || []).filter((a) => !a.until || U.parseDate(a.until) >= U.today());
    if (!list.length) return null;
    const warn = list.filter((a) => a.level === 'warn').length;
    return UI.toggleBlock('ov-alerts', h('span', warn ? '⚠️ ' : '💡 ', `${list.length} time-sensitive item${list.length > 1 ? 's' : ''}`, h('span.muted', { style: { fontWeight: 400, marginLeft: '8px' } }, list[0].title)),
      h('div.callouts', list.map((a) => UI.callout(a.icon || '💡', h('span', h('b', a.title), ' ', a.short || ''), a.level, a.text ? h('span', a.text, ' ', UI.src(a.src)) : null))), { open: false });
  }

  function cards(r) {
    const g = r.gn;
    const tasks = S().list('tasks');
    const done = tasks.filter((t) => !isOpen(t)).length;
    const overdue = tasks.filter((t) => isOpen(t) && WP.taskDue(t) && WP.taskDue(t) < U.today()).length;
    const replies = S().list('guests').filter((x) => x.rsvp === 'yes' || x.rsvp === 'no').length;
    const hmT = WP.honeymoonTotals ? WP.honeymoonTotals() : null;
    const stops = S().list('hmPlaces').filter((p) => p.cat === 'city' && p.pick !== false).sort((a, b) => U.num(a.order, 99) - U.num(b.order, 99));
    const amex = U.num(S().kv('prep', 'hm.amex', 200000));
    const card = (route, label, value, sub, extra) => h('button.kcard', { type: 'button', on: { click: () => WP.go(route) } }, h('div.k-label', h('span', label), h('span', '→')), h('div.k-value', value), sub ? h('div.k-sub', sub) : null, extra || null);
    return h('div.kcards.four',
      card('budget', 'Budget', U.krw(r.total), (U.showUSD() ? U.usd(r.total) + ' · ' : '') + 'net ' + U.krw(r.net), WP.budgetSegbar(r, true)),
      card('guests-groom', 'Guests', String(g.total), `${g.groom} groom · ${g.bride} bride${replies ? ' · ' + replies + ' replied' : ''}`,
        h('div.segbar.thin', h('div', { style: { flex: String(g.groom || 1), background: 'var(--s1)' } }), h('div', { style: { flex: String(g.bride || 1), background: 'var(--s5)' } }))),
      card('honeymoon', 'Honeymoon', hmT ? hmT.nights + ' nights' : '—', stops.map((x) => x.name.split(' ')[0]).join(' → '),
        hmT ? h('div.k-sub', { style: { color: hmT.amexPts > amex ? 'var(--bad-ink)' : 'var(--good-ink)' } }, hmT.amexPts > amex ? `✈️ ${Math.round((hmT.amexPts - amex) / 1000)}k miles short` : '✈️ miles covered') : null),
      card('timeline', 'Checklist', Math.round(100 * done / Math.max(1, tasks.length)) + '%', overdue ? h('span.overdue', overdue + ' overdue') : `${done} of ${tasks.length} done`, h('div.meter.accent', h('div', { style: { width: (100 * done / Math.max(1, tasks.length)) + '%' } }))));
  }

  /* ---------- the road to the wedding ---------- */
  function journey() {
    const wrap = h('div.road');
    const keys = new Set(WP.DEFAULTS.keyTasks || []);
    const taskCfg = () => ({ collection: 'tasks', titleKey: 'title', fields: [
      { key: 'title', label: 'Task', type: 'text' }, { key: 'due', label: 'Due', type: 'date', render: (r, set) => { const d = WP.taskDue(r); const i = h('input', { type: 'date', value: d ? U.iso(d) : '' }); i.addEventListener('change', () => set(i.value)); return i; } },
      { key: 'owner', label: 'Who', type: 'select', options: O().owners }, { key: 'status', label: 'Status', type: 'select', options: O().taskStatus }, { key: 'notes', label: 'Notes', type: 'long' }] });
    const draw = () => {
      const w = U.parseDate(S().setting('weddingDate'));
      if (!w) return;
      const today = U.today();
      const hmStops = S().list('hmPlaces').filter((p) => p.cat === 'city' && p.pick !== false).sort((a, b) => U.num(a.order, 99) - U.num(b.order, 99));
      const hmStart = S().kv('prep', 'hm.start', '') ? U.parseDate(S().kv('prep', 'hm.start')) : U.addDays(w, 1);
      let cur = hmStart;
      const hm = hmStops.map((p) => { const a = cur; cur = U.addDays(cur, U.num(p.nights, 0)); return { name: p.name, a, b: cur }; }).filter((x) => x.b > x.a);
      const end = U.addDays(hm.length ? hm[hm.length - 1].b : w, 6);
      const start = U.addDays(today, -6);
      const W = Math.max(340, wrap.clientWidth || 900), H = 176, pad = 28, y = 92;
      const X = (d) => pad + (W - 2 * pad) * U.clamp((d - start) / (end - start), 0, 1);
      const SV = U.svg;
      const svg = SV('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Road to the wedding' });
      // months
      for (let m = new Date(start.getFullYear(), start.getMonth() + 1, 1); m < end; m = new Date(m.getFullYear(), m.getMonth() + 1, 1)) {
        svg.appendChild(SV('line', { x1: X(m), x2: X(m), y1: y - 4, y2: y + 4, stroke: 'var(--axis)' }));
        svg.appendChild(SV('text', { x: X(m) + 3, y: H - 6, class: 'axis-label' }, m.toLocaleDateString('en-US', { month: 'short' }) + (m.getMonth() === 0 ? " '" + String(m.getFullYear()).slice(2) : '')));
      }
      // track: travelled part, remaining part
      svg.appendChild(SV('line', { x1: pad, x2: W - pad, y1: y, y2: y, stroke: 'var(--line-2)', 'stroke-width': 6, 'stroke-linecap': 'round' }));
      svg.appendChild(SV('line', { x1: pad, x2: X(today), y1: y, y2: y, stroke: 'var(--accent)', 'stroke-width': 6, 'stroke-linecap': 'round' }));
      // honeymoon band
      const HC = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)', 'var(--s6)'];
      hm.forEach((x, i) => {
        const seg = SV('rect', { x: X(x.a), y: y - 5, width: Math.max(2, X(x.b) - X(x.a) - 1), height: 10, rx: 2, fill: HC[i % HC.length], style: 'cursor:pointer' });
        seg.addEventListener('mousemove', (e) => UI.tipShow(e, h('div', h('strong', '🌴 ' + x.name), h('div', md(x.a) + ' – ' + md(x.b)))));
        seg.addEventListener('mouseleave', UI.tipHide);
        seg.addEventListener('click', () => { UI.tipHide(); WP.go('honeymoon'); });
        svg.appendChild(seg);
      });

      // trips (capsules above the track)
      S().list('trips').filter((t) => t.depart).forEach((t) => {
        const a = U.parseDate(t.depart), b = U.parseDate(t.return || t.depart);
        if (b < start || a > end) return;
        const g = SV('g', { style: 'cursor:pointer' });
        g.appendChild(SV('rect', { x: X(a), y: y - 17, width: Math.max(8, X(b) - X(a)), height: 7, rx: 3.5, fill: 'var(--s3)', opacity: .9 }));
        g.appendChild(SV('text', { x: X(a) - 3, y: y - 11, 'text-anchor': 'end', style: 'font-size:10px' }, '✈️'));
        g.addEventListener('mousemove', (e) => UI.tipShow(e, h('div', h('strong', t.purpose || 'Trip to Seoul'), h('div', md(a) + ' – ' + md(b)))));
        g.addEventListener('mouseleave', UI.tipHide);
        g.addEventListener('click', () => { UI.tipHide(); WP.go('abroad'); });
        svg.appendChild(g);
      });
      // key milestones
      const ms = S().list('tasks').filter((t) => keys.has(t.id) || t.key).map((t) => ({ t, d: WP.taskDue(t) })).filter((x) => x.d && x.d >= start && x.d <= end).sort((a, b) => a.d - b.d);
      const upcoming = ms.filter((x) => isOpen(x.t) && x.d >= today).slice(0, 4).map((x) => x.t.id);
      // labels: measure the text span; place above or below wherever it doesn't overlap; skip otherwise
      const busy = { above: [], below: [[X(today) - 6, X(today) + 80], [X(w) - 60, X(w) + 60]] };
      const span = (x, text) => { const wpx = Math.min(200, text.length * 6.6 + 8); const anchor = x < W * 0.18 ? 'start' : x > W * 0.82 ? 'end' : 'middle'; const x0 = anchor === 'start' ? x : anchor === 'end' ? x - wpx : x - wpx / 2; return { anchor, iv: [x0, x0 + wpx] }; };
      const free = (side, iv) => busy[side].every(([a, b]) => iv[1] + 10 < a || iv[0] - 10 > b);
      ms.forEach((x) => {
        const done = !isOpen(x.t), late = !done && x.d < today;
        const g = SV('g', { style: 'cursor:pointer', tabindex: '0' });
        g.appendChild(SV('circle', { cx: X(x.d), cy: y, r: 7, fill: done ? 'var(--good)' : late ? 'var(--s8)' : 'var(--surface)', stroke: done ? 'var(--good)' : late ? 'var(--s8)' : 'var(--accent)', 'stroke-width': 2.5 }));
        if (done) g.appendChild(SV('text', { x: X(x.d), y: y + 3.5, 'text-anchor': 'middle', style: 'fill:#fff;font-size:9px;font-weight:700' }, '✓'));
        const label = x.t.title.replace(/^(SNU|SaRang): /, '$1 · ').replace(/\s*\(.*$/, '').slice(0, 26) + (x.t.title.length > 26 ? '…' : '');
        const sp = span(X(x.d), label);
        const side = upcoming.includes(x.t.id) ? (free('above', sp.iv) ? 'above' : free('below', sp.iv) ? 'below' : null) : null;
        if (side) {
          busy[side].push(sp.iv);
          const up = side === 'above';
          const ly = up ? y - 44 : y + 44;
          g.appendChild(SV('line', { x1: X(x.d), x2: X(x.d), y1: up ? y - 9 : y + 9, y2: up ? ly + 5 : ly - 12, stroke: 'var(--axis)' }));
          g.appendChild(SV('text', { x: X(x.d), y: ly, 'text-anchor': sp.anchor, style: 'font-size:11.5px;font-weight:600;fill:var(--ink)' }, label));
          g.appendChild(SV('text', { x: X(x.d), y: ly + 13, 'text-anchor': sp.anchor, class: 'axis-label' }, md(x.d) + ' · in ' + U.daysBetween(today, x.d) + 'd'));
        }
        g.addEventListener('mousemove', (e) => UI.tipShow(e, h('div', h('strong', x.t.title), h('div', U.fmtDate(x.d) + (done ? ' · done' : late ? ' · late' : ' · in ' + U.daysBetween(today, x.d) + ' days')))));
        g.addEventListener('mouseleave', UI.tipHide);
        g.addEventListener('click', () => { UI.tipHide(); UI.record(taskCfg(), x.t); });
        svg.appendChild(g);
      });
      // wedding + today markers
      svg.appendChild(SV('circle', { cx: X(w), cy: y, r: 15, fill: 'var(--accent)', stroke: 'var(--surface)', 'stroke-width': 3 }));
      svg.appendChild(SV('text', { x: X(w), y: y + 5, 'text-anchor': 'middle', style: 'font-size:14px' }, '💍'));
      svg.appendChild(SV('text', { x: X(w), y: y + 34, 'text-anchor': 'middle', style: 'font-size:12px;font-weight:700;fill:var(--accent)' }, 'Wedding ' + md(w)));
      if (hm.length) svg.appendChild(SV('text', { x: X(w), y: y + 48, 'text-anchor': 'middle', class: 'axis-label' }, '+ 🌴 ' + hm.length + ' stops'));
      svg.appendChild(SV('circle', { cx: X(today), cy: y, r: 6, fill: 'var(--ink)', stroke: 'var(--surface)', 'stroke-width': 2, class: 'road-now' }));
      svg.appendChild(SV('text', { x: X(today), y: y + 22, 'text-anchor': 'start', style: 'font-size:11px;font-weight:700;fill:var(--ink)' }, 'You are here'));
      U.clear(wrap).appendChild(svg);
    };
    new ResizeObserver(U.debounce(draw, 60)).observe(wrap);
    requestAnimationFrame(draw);
    return wrap;
  }

  function agenda() {
    const today = U.today(), horizon = U.addDays(today, 30);
    const items = [];
    S().list('tasks').filter(isOpen).forEach((t) => { const d = WP.taskDue(t); if (d && d <= horizon) items.push({ d, kind: 'task', t }); });
    S().list('payments').filter((p) => p.status !== 'paid' && p.due).forEach((p) => { const d = U.parseDate(p.due); if (d <= horizon) items.push({ d, kind: 'pay', p }); });
    S().list('trips').filter((t) => t.depart).forEach((t) => { const d = U.parseDate(t.depart); if (d >= today && d <= horizon) items.push({ d, kind: 'trip', tr: t }); });
    items.sort((a, b) => a.d - b.d);
    if (!items.length) return h('div.muted.small', 'Nothing in the next 30 days 🎉');
    const chip = (d) => { const n = U.daysBetween(today, d); return h('span.ag-when' + (n < 0 ? '.late' : n <= 3 ? '.soon' : ''), n < 0 ? `${-n}d late` : n === 0 ? 'today' : n === 1 ? 'tomorrow' : md(d)); };
    return h('ul.list.agenda', items.slice(0, 7).map((x) => {
      if (x.kind === 'task') return h('li', h('input', { type: 'checkbox', 'aria-label': 'Done', on: { change: () => { S().patch('tasks', x.t.id, { status: 'done' }); UI.toast('✓ ' + x.t.title.slice(0, 40)); } } }), h('span.ag-title', { title: x.t.title }, x.t.title), chip(x.d));
      if (x.kind === 'pay') return h('li', h('span.ag-ico', '💳'), h('span.ag-title', (x.p.item || 'Payment') + ' · ' + U.krw(x.p.amount)), chip(x.d));
      return h('li', h('span.ag-ico', '✈️'), h('span.ag-title', x.tr.purpose || 'Trip'), chip(x.d));
    }), items.length > 7 ? h('li.muted.small', h('a', { href: '#/timeline' }, `+${items.length - 7} more →`)) : null);
  }

  function readiness(r) {
    const tasks = S().list('tasks');
    const guests = S().list('guests');
    const paid = U.sum(S().list('payments').filter((p) => p.status === 'paid'), (p) => U.num(p.amount));
    const booked = new Set(S().list('vendors').filter((v) => v.status === 'booked').map((v) => v.cat)).size;
    const venueBest = Math.max(0, ...WP.DEFAULTS.venues.map((v) => { const st = v.apply || []; return st.length ? st.filter((x) => S().kv('venueqa', 'step:' + v.id + ':' + x.id, false)).length / st.length : 0; }));
    const rows = [
      ['🏛️ Venue application', venueBest, 'venues'],
      ['✅ Checklist', tasks.filter((t) => !isOpen(t)).length / Math.max(1, tasks.length), 'timeline'],
      ['🛍️ Vendors booked', booked / 8, 'vendors'],
      ['💌 Guests replied', guests.filter((x) => x.rsvp === 'yes' || x.rsvp === 'no').length / Math.max(1, guests.length), 'guests-groom'],
      ['💳 Paid', paid / Math.max(1, r.total), 'payments'],
    ];
    return h('div.ready', rows.map(([label, v, route]) => h('a.ready-row', { href: '#/' + route }, h('span.ready-lab', label), h('div.meter', { style: { margin: 0 } }, h('div', { style: { width: Math.min(100, Math.round(100 * v)) + '%', background: 'var(--accent)' } })), h('span.ready-v', Math.min(100, Math.round(100 * v)) + '%'))));
  }

  function feed() {
    const items = S().recent(5);
    if (!items.length) return h('div.muted.small', 'No changes yet.');
    const list = h('ul.list.feed', items.map((it) => {
      const who = S().whoLabel(it.by);
      const side = it.by === 'groom' || it.by === 'bride' ? it.by : ((S().list('accounts').find((a) => a.username === it.by) || {}).side || 'family');
      const what = it.r ? (it.r.deleted ? 'deleted an item' : (it.r.name || it.r.title || it.r.item || it.r.text || it.r.purpose || it.r.place || 'an item')) : String(it.key).replace(/^cat:|^price:|^sg\.|^hm\.|^skip:|^payer:|^status:|^step:/, '');
      return h('li', h('span.avatar.' + side, who.slice(0, 1).toUpperCase()), h('span', { style: { flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, h('b', who), ' · ', what), h('span.when', { dataset: { ts: String(it.ts) } }, U.ago(it.ts)));
    }));
    every(30000, list, () => list.querySelectorAll('.when[data-ts]').forEach((el) => { el.textContent = U.ago(Number(el.dataset.ts)); }));
    return list;
  }

  WP.pages.overview = {
    render(view) {
      const r = C.compute(S().selection(), S().overrides());
      view.appendChild(hero());
      const al = alerts();
      if (al) view.appendChild(h('div.ov-alerts', al));
      view.appendChild(cards(r));
      view.appendChild(h('div.card.ov-road', h('div.block-head', { style: { minHeight: 0, marginBottom: '0' } }, h('h3', { style: { fontSize: '.95rem' } }, 'Road to the wedding'), h('div.actions', h('span.tiny.muted', 'hover or click a dot'))), journey()));
      view.appendChild(h('div.ov-grid',
        UI.card('Next 30 days', agenda(), { actions: [h('a.small.muted', { href: '#/timeline' }, 'Timeline →')] }),
        h('div.stack', { style: { gap: 'var(--gap)' } }, UI.card('Readiness', readiness(r)), UI.card('Live activity', feed(), { actions: [h('a.small.muted', { href: '#/history' }, '→')] }))));
    },
  };
})();
