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
    const cd = h('div.countdown', { 'aria-label': 'Countdown to the ceremony', role: 'timer' });
    const units = [['days', 864e5], ['hours', 36e5], ['min', 6e4], ['sec', 1e3]];
    const cells = units.map(([l]) => { const b = h('b', '0'); cd.appendChild(h('div.u' + (l === 'sec' ? '.sec' : ''), b, h('span', l))); return b; });
    const tick = () => {
      const w = weddingInstant(); if (!w) return;
      let ms = Math.max(0, w - Date.now());
      units.forEach(([, size], i) => { const v = Math.floor(ms / size); ms -= v * size; const txt = i === 0 ? String(v) : String(v).padStart(2, '0'); if (cells[i].textContent !== txt) cells[i].textContent = txt; });
    };
    tick(); every(1000, cd, tick);
    const live = h('div.ov-live');
    const drawLive = () => {
      const signed = S().prefs().signedIn && WP.sync.enabled();
      const last = S().recent(20).find((x) => x.by && x.by !== S().who());
      U.clear(live);
      U.append(live, [h('span.live-dot' + (signed && WP.sync.status !== 'error' ? '' : '.off')),
        signed ? (last ? h('span', h('b', S().whoLabel(last.by)), ' edited ' + U.ago(last.ts)) : h('span', 'Live')) : h('a', { href: '#', on: { click: (e) => { e.preventDefault(); WP.signIn(); } } }, 'Sign in to share')]);
    };
    drawLive(); every(15000, live, drawLive);
    const date = h('input.ov-date', { type: 'date', value: s.weddingDate || '', 'aria-label': 'Wedding date', title: 'Change the wedding date: the whole plan follows' });
    date.addEventListener('change', () => { if (date.value) { S().setSetting('weddingDate', date.value); UI.toast('Wedding date set to ' + U.fmtDate(date.value) + ' · tasks and countdown updated'); } });
    const time = h('input.ov-date', { type: 'time', value: s.weddingTime || '', 'aria-label': 'Ceremony time (Seoul)', style: { width: '118px' } });
    time.addEventListener('change', () => S().setSetting('weddingTime', time.value));
    const venues = WP.DEFAULTS.venues.map((v) => h('span.ov-venue', h('span', v.short), UI.pillSelect(O().venueStatus, S().kv('venueqa', 'status:' + v.id, 'considering'), (x) => S().setKV('venueqa', 'status:' + v.id, x), { label: v.name + ' status' })));
    return h('div.ov-hero',
      h('div', h('div.names', `${s.groomName || 'Groom'} & ${s.brideName || 'Bride'}`),
        h('div.meta', h('span', '💍'), date, time, h('span.tiny.muted', 'KST'), live),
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
      card('budget', '💍 Wedding budget', U.krw(r.wedding.total), (U.showUSD() ? U.usd(r.wedding.total) + ' · ' : '') + 'after 축의금 ' + U.krw(r.net), WP.budgetSegbar(r, true)),
      card('guests-groom', 'Guests', String(g.total), `${g.groom} groom · ${g.bride} bride${replies ? ' · ' + replies + ' replied' : ''}`,
        h('div.segbar.thin', h('div', { style: { flex: String(g.groom || 1), background: 'var(--s1)' } }), h('div', { style: { flex: String(g.bride || 1), background: 'var(--s5)' } }))),
      card('honeymoon', '🌴 Honeymoon', U.krw(r.honeymoon.total), (hmT ? hmT.nights + ' nights · ' : '') + stops.map((x) => x.name.split(' ')[0]).join(' → '),
        hmT ? h('div.k-sub', { style: { color: hmT.amexPts > amex ? 'var(--bad-ink)' : 'var(--good-ink)' } }, hmT.amexPts > amex ? `✈️ ${Math.round((hmT.amexPts - amex) / 1000)}k miles short` : '✈️ miles covered') : null),
      card('timeline', 'Checklist', Math.round(100 * done / Math.max(1, tasks.length)) + '%', overdue ? h('span.overdue', overdue + ' overdue') : `${done} of ${tasks.length} done`, h('div.meter.accent', h('div', { style: { width: (100 * done / Math.max(1, tasks.length)) + '%' } }))));
  }

  /* ---------- the road to the wedding ----------
     Lanes: trips (top) · track with milestones, wedding and honeymoon (middle) · two rows of short labels (bottom) · months.
     Hover for details, click to open, drag a milestone to reschedule it (saved and synced to your partner). */
  function journey() {
    const wrap = h('div.road');
    const keys = new Set(WP.DEFAULTS.keyTasks || []);
    const short = WP.DEFAULTS.keyShort || {};
    const taskCfg = () => ({ collection: 'tasks', titleKey: 'title', fields: [
      { key: 'title', label: 'Task', type: 'text' }, { key: 'due', label: 'Due', type: 'date', render: (r, set) => { const d = WP.taskDue(r); const i = h('input', { type: 'date', value: d ? U.iso(d) : '' }); i.addEventListener('change', () => set(i.value)); return i; } },
      { key: 'owner', label: 'Who', type: 'select', options: O().owners }, { key: 'status', label: 'Status', type: 'select', options: O().taskStatus }, { key: 'notes', label: 'Notes', type: 'long' }] });
    const kw = (t) => short[t.id] || t.title.replace(/^(SNU|SaRang): /, '').replace(/\s*[(:].*$/, '').split(' ').slice(0, 3).join(' ');
    const draw = () => {
      const w = U.parseDate(S().setting('weddingDate'));
      if (!w) return;
      const today = U.today();
      const hmStops = S().list('hmPlaces').filter((p) => p.cat === 'city' && p.pick !== false).sort((a, b) => U.num(a.order, 99) - U.num(b.order, 99));
      const hmStart = S().kv('prep', 'hm.start', '') ? U.parseDate(S().kv('prep', 'hm.start')) : U.addDays(w, 1);
      let cur = hmStart;
      const hm = hmStops.map((p) => { const a = cur; cur = U.addDays(cur, U.num(p.nights, 0)); return { name: p.name, a, b: cur }; }).filter((x) => x.b > x.a);
      const end = U.addDays(hm.length ? hm[hm.length - 1].b : w, 8);
      const start = U.addDays(today, -8);
      const W = Math.max(360, wrap.clientWidth || 900), pad = 30;
      const yTrip = 26, y = 74, yL1 = 112, yL2 = 140, yM = 182, H = 196;
      const X = (d) => pad + (W - 2 * pad) * U.clamp((d - start) / (end - start), 0, 1);
      const D = (x) => new Date(start.getTime() + (U.clamp(x, pad, W - pad) - pad) / (W - 2 * pad) * (end - start));
      const SV = U.svg;
      const svg = SV('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Road to the wedding' });
      const tip = (el, fn) => { el.addEventListener('mousemove', (e) => UI.tipShow(e, fn())); el.addEventListener('mouseleave', UI.tipHide); };
      // months
      for (let m = new Date(start.getFullYear(), start.getMonth() + 1, 1); m < end; m = new Date(m.getFullYear(), m.getMonth() + 1, 1)) {
        svg.appendChild(SV('line', { x1: X(m), x2: X(m), y1: yTrip - 12, y2: yM - 12, class: 'grid-line' }));
        svg.appendChild(SV('text', { x: X(m) + 4, y: yM, class: 'axis-label' }, m.toLocaleDateString('en-US', { month: 'short' }) + (m.getMonth() === 0 ? " '" + String(m.getFullYear()).slice(2) : '')));
      }
      // lane captions
      svg.appendChild(SV('text', { x: 2, y: yTrip + 4, class: 'axis-label', style: 'font-size:10px' }, '✈'));
      // trips lane
      S().list('trips').filter((t) => t.depart).forEach((t) => {
        const a = U.parseDate(t.depart), b = U.parseDate(t.return || t.depart);
        if (b < start || a > end) return;
        const x0 = X(a), x1 = Math.max(x0 + 10, X(b));
        const g = SV('g', { style: 'cursor:pointer' });
        g.appendChild(SV('rect', { x: x0, y: yTrip - 7, width: x1 - x0, height: 14, rx: 7, fill: 'var(--s3)' }));
        const lab = short[t.id] || (t.purpose || 'Trip').split(':')[0];
        g.appendChild(SV('text', { x: x1 + 6, y: yTrip + 4, style: 'font-size:11px;font-weight:600;fill:var(--ink-2)' }, lab));
        tip(g, () => h('div', h('strong', '✈️ ' + (t.purpose || 'Trip to Seoul')), h('div', md(a) + ' – ' + md(b))));
        g.addEventListener('click', () => { UI.tipHide(); WP.go('abroad'); });
        svg.appendChild(g);
      });
      // track
      svg.appendChild(SV('line', { x1: pad, x2: W - pad, y1: y, y2: y, stroke: 'var(--line-2)', 'stroke-width': 6, 'stroke-linecap': 'round' }));
      svg.appendChild(SV('line', { x1: pad, x2: X(today), y1: y, y2: y, stroke: 'var(--accent)', 'stroke-width': 6, 'stroke-linecap': 'round' }));
      const HC = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)', 'var(--s6)'];
      hm.forEach((x, i) => {
        const seg = SV('rect', { x: X(x.a), y: y - 5, width: Math.max(2, X(x.b) - X(x.a) - 1), height: 10, rx: 2, fill: HC[i % HC.length], style: 'cursor:pointer' });
        tip(seg, () => h('div', h('strong', '🌴 ' + x.name), h('div', md(x.a) + ' – ' + md(x.b))));
        seg.addEventListener('click', () => { UI.tipHide(); WP.go('honeymoon'); });
        svg.appendChild(seg);
      });
      // labels: two rows below the track; a label goes to the first row where it fits, else hover-only
      const rows = [[[X(today) - 4, X(today) + 64]], []];
      const place = (x, text) => {
        const wpx = text.length * 6.8 + 10;
        const x0 = U.clamp(x - wpx / 2, 2, W - wpx - 2);
        for (let r = 0; r < rows.length; r++) if (rows[r].every(([a, b]) => x0 + wpx + 6 < a || x0 - 6 > b)) { rows[r].push([x0, x0 + wpx]); return { r, cx: x0 + wpx / 2 }; }
        return null;
      };
      // wedding label first so it always shows
      const wl = place(X(w), '💍 ' + md(w));
      const ms = S().list('tasks').filter((t) => keys.has(t.id) || t.key).map((t) => ({ t, d: WP.taskDue(t) })).filter((x) => x.d && x.d >= start && x.d <= end).sort((a, b) => a.d - b.d);
      ms.forEach((x) => {
        const done = !isOpen(x.t), late = !done && x.d < today;
        const g = SV('g', { class: 'ms', tabindex: '0', role: 'button', 'aria-label': x.t.title });
        const dot = SV('circle', { cx: X(x.d), cy: y, r: 7.5, fill: done ? 'var(--good)' : late ? 'var(--s8)' : 'var(--surface)', stroke: done ? 'var(--good)' : late ? 'var(--s8)' : 'var(--accent)', 'stroke-width': 2.5 });
        g.appendChild(dot);
        if (done) g.appendChild(SV('text', { x: X(x.d), y: y + 3.5, 'text-anchor': 'middle', style: 'fill:#fff;font-size:9px;font-weight:700;pointer-events:none' }, '✓'));
        const lab = kw(x.t);
        const p = place(X(x.d), lab);
        let lead, txt;
        if (p) {
          const ly = p.r === 0 ? yL1 : yL2;
          lead = SV('line', { x1: X(x.d), x2: p.cx, y1: y + 9, y2: ly - 11, stroke: 'var(--axis)' });
          txt = SV('text', { x: p.cx, y: ly, 'text-anchor': 'middle', style: `font-size:11.5px;font-weight:600;fill:${late ? 'var(--bad-ink)' : done ? 'var(--muted)' : 'var(--ink)'}` }, lab);
          g.appendChild(lead); g.appendChild(txt);
        }
        tip(g, () => h('div', h('strong', x.t.title), h('div', U.fmtDate(x.d) + (done ? ' · done' : late ? ' · late' : ' · in ' + U.daysBetween(today, x.d) + ' days')), h('div.muted', 'Click to open · drag to reschedule')));
        // drag to reschedule
        let drag = null;
        g.addEventListener('pointerdown', (e) => { drag = { x0: e.clientX, moved: false }; g.setPointerCapture(e.pointerId); });
        g.addEventListener('pointermove', (e) => {
          if (!drag) return;
          const dx = (e.clientX - drag.x0) * (W / svg.getBoundingClientRect().width);
          if (Math.abs(dx) > 3) drag.moved = true;
          if (!drag.moved) return;
          const nx = U.clamp(X(x.d) + dx, pad, W - pad);
          dot.setAttribute('cx', nx);
          if (lead) lead.setAttribute('x1', nx);
          UI.tipShow(e, h('div', h('strong', lab), h('div', '→ ' + U.fmtDate(D(nx)))));
        });
        g.addEventListener('pointerup', (e) => {
          if (!drag) return;
          const moved = drag.moved;
          const dx = (e.clientX - drag.x0) * (W / svg.getBoundingClientRect().width);
          drag = null; UI.tipHide();
          if (!moved) { UI.record(taskCfg(), x.t); return; }
          const nd = D(U.clamp(X(x.d) + dx, pad, W - pad));
          S().patch('tasks', x.t.id, { due: U.iso(nd) });
          UI.toast(lab + ' moved to ' + md(nd));
        });
        g.addEventListener('keydown', (e) => { if (e.key === 'Enter') UI.record(taskCfg(), x.t); });
        svg.appendChild(g);
      });
      // wedding + today
      svg.appendChild(SV('circle', { cx: X(w), cy: y, r: 15, fill: 'var(--accent)', stroke: 'var(--surface)', 'stroke-width': 3 }));
      svg.appendChild(SV('text', { x: X(w), y: y + 5, 'text-anchor': 'middle', style: 'font-size:14px;pointer-events:none' }, '💍'));
      if (wl) svg.appendChild(SV('text', { x: wl.cx, y: wl.r === 0 ? yL1 : yL2, 'text-anchor': 'middle', style: 'font-size:12px;font-weight:700;fill:var(--accent)' }, '💍 ' + md(w)));
      svg.appendChild(SV('circle', { cx: X(today), cy: y, r: 6.5, fill: 'var(--ink)', stroke: 'var(--surface)', 'stroke-width': 2, class: 'road-now' }));
      svg.appendChild(SV('text', { x: X(today) + 2, y: yL1, style: 'font-size:11px;font-weight:700;fill:var(--ink)' }, 'Today'));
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
      const next = S().list('tasks').filter((t) => isOpen(t) && ((WP.DEFAULTS.keyTasks || []).includes(t.id) || t.key) && WP.taskDue(t) && WP.taskDue(t) >= U.today()).sort((a, b) => WP.taskDue(a) - WP.taskDue(b))[0];
      view.appendChild(h('section.ov-road',
        h('div.road-head', h('h3', 'Road to the wedding'),
          next ? h('span.road-next', 'Next: ', h('b', (WP.DEFAULTS.keyShort || {})[next.id] || next.title.slice(0, 30)), ' · ' + md(WP.taskDue(next)) + ' (in ' + U.daysBetween(U.today(), WP.taskDue(next)) + 'd)') : null,
          h('span.spacer'),
          h('span.road-legend', h('span', h('i.lg.done'), 'done'), h('span', h('i.lg.up'), 'upcoming'), h('span', h('i.lg.late'), 'late'), h('span', h('i.lg.trip'), 'trip'), h('span', '🌴 honeymoon'), h('span.muted', 'drag a dot to reschedule'))),
        journey()));
      view.appendChild(h('div.ov-grid',
        UI.card('Next 30 days', agenda(), { actions: [h('a.small.muted', { href: '#/timeline' }, 'Timeline →')] }),
        h('div.stack', { style: { gap: 'var(--gap)' } }, UI.card('Readiness', readiness(r)), UI.card('Live activity', feed(), { actions: [h('a.small.muted', { href: '#/history' }, '→')] }))));
    },
  };
})();
