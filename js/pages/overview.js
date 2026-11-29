/* Overview: a live dashboard. Countdown to the ceremony (Seoul time), live sync status, clickable headline cards,
   the path to the wedding (tasks per month + trips), what is next, guests by side, venues, budget split, activity. */
(function () {
  const WP = window.WP, U = WP.util, UI = WP.ui, C = WP.calc, h = U.h;
  const S = () => WP.store;
  const O = () => WP.OPT;
  const timers = [];
  const every = (ms, el, fn) => { const t = setInterval(() => (document.body.contains(el) ? fn() : clearInterval(t)), ms); timers.push(t); };

  function weddingInstant() {
    const d = S().setting('weddingDate'); if (!d) return null;
    const [y, m, dd] = d.split('-').map(Number);
    const [hh, mm] = String(S().setting('weddingTime') || '12:00').split(':').map(Number);
    return new Date(Date.UTC(y, m - 1, dd, (hh || 0) - 9, mm || 0)); // ceremony time is Seoul time (UTC+9)
  }

  function hero(r) {
    const s = S().state.settings.v;
    const venue = C.option('venue', r.sel['cat:venue']);
    const cd = h('div.countdown', { 'aria-label': 'Countdown to the ceremony' });
    const tick = () => {
      const w = weddingInstant(); if (!w) return;
      let ms = Math.max(0, w - Date.now());
      const d = Math.floor(ms / 864e5); ms -= d * 864e5;
      const hr = Math.floor(ms / 36e5); ms -= hr * 36e5;
      const mi = Math.floor(ms / 6e4);
      U.clear(cd);
      [[d, 'days'], [hr, 'hours'], [mi, 'min']].forEach(([v, l]) => cd.appendChild(h('div.u', h('b', String(v)), h('span', l))));
    };
    tick();
    every(30000, cd, tick);
    return h('div.ov-hero',
      h('div',
        h('div.names', `${s.groomName || 'Groom'} & ${s.brideName || 'Bride'}`),
        h('div.meta', h('span', '💍 ' + U.fmtDate(s.weddingDate, { weekday: 'short', year: 'numeric', month: 'long', day: 'numeric' }) + (s.weddingTime ? ' · ' + s.weddingTime + ' KST' : '')),
          venue ? h('a.pill.c-' + (venue.venueId === 'sarang' ? 'purple' : 'blue'), { href: '#/venues', style: { textDecoration: 'none' } }, venue.venueId === 'sarang' ? 'SaRang 언약채플' : venue.venueId === 'snu' ? 'SNU Research Park' : 'Other venue') : null)),
      cd);
  }

  function livebar() {
    const el = h('div.livebar');
    const draw = () => {
      U.clear(el);
      const signed = S().prefs().signedIn && WP.sync.enabled();
      const last = S().recent(20).find((x) => x.by && x.by !== S().who());
      U.append(el, [
        h('span.live-dot' + (signed && WP.sync.status !== 'error' ? '' : '.off')),
        signed ? h('span', WP.sync.status === 'error' ? 'Sync problem: ' + WP.sync.message : 'Live · synced ' + (WP.sync.lastSync ? U.ago(WP.sync.lastSync) : 'now')) : h('span', 'Only in this browser · ', h('a', { href: '#', on: { click: (e) => { e.preventDefault(); WP.signIn(); } } }, 'sign in to share')),
        last ? h('span', '· ', h('b', S().whoLabel(last.by)), ' edited ' + (last.r ? (last.r.name || last.r.title || last.r.item || 'an item') : 'a setting') + ' ' + U.ago(last.ts)) : null,
      ]);
    };
    draw();
    every(10000, el, draw);
    return el;
  }

  function kcards(r) {
    const tasks = S().list('tasks');
    const open = tasks.filter((t) => t.status !== 'done' && t.status !== 'skip');
    const done = tasks.length - open.length;
    const overdue = open.filter((t) => WP.taskDue(t) && WP.taskDue(t) < U.today()).length;
    const paid = U.sum(S().list('payments').filter((p) => p.status === 'paid'), (p) => (p.kind === 'refund' ? -1 : 1) * U.num(p.amount));
    const nextTrip = S().list('trips').filter((t) => t.depart && U.parseDate(t.depart) >= U.today()).sort((a, b) => (a.depart < b.depart ? -1 : 1))[0];
    const card = (route, label, value, sub, extra, right) => h('button.kcard', { type: 'button', on: { click: () => WP.go(route) } }, h('div.k-label', h('span', label), right ? h('span', right) : null), h('div.k-value', value), sub ? h('div.k-sub', sub) : null, extra || null);
    const g = r.gn;
    return h('div.kcards',
      card('budget', 'Estimated total', U.krw(r.total), U.showUSD() ? U.usd(r.total) : `range ${U.krw(r.low)}–${U.krw(r.high)}`, WP.budgetSegbar(r, true), '→'),
      card('budget', 'After 축의금', U.krw(r.net), (U.showUSD() ? U.usd(r.net) + ' · ' : '') + 'gifts ≈ ' + U.krw(r.gifts.total)),
      card('guests-groom', 'Guests expected', String(g.total), `${g.groom} groom · ${g.bride} bride${g.billed > g.total ? ' · billed ' + g.billed : ''}`,
        h('div.segbar.thin', h('div', { style: { flex: String(g.groom || 1), background: 'var(--s1)' } }), h('div', { style: { flex: String(g.bride || 1), background: 'var(--s5)' } }))),
      card('timeline', 'Checklist', Math.round(100 * done / Math.max(1, tasks.length)) + '%', overdue ? h('span.overdue', overdue + ' overdue') : `${done} of ${tasks.length} done`, h('div.meter.accent', h('div', { style: { width: (100 * done / Math.max(1, tasks.length)) + '%' } }))),
      card('payments', 'Paid so far', U.krw(paid), Math.round(100 * paid / Math.max(1, r.total)) + '% of the estimate', h('div.meter', h('div', { style: { width: Math.min(100, 100 * paid / Math.max(1, r.total)) + '%' } }))),
      card('abroad', 'Next trip to Seoul', nextTrip ? U.fmtDate(nextTrip.depart, { month: 'short', day: 'numeric' }) : '—', nextTrip ? `in ${U.daysBetween(U.today(), U.parseDate(nextTrip.depart))} days · ${nextTrip.purpose || ''}` : 'Add trips on Trips & abroad'));
  }

  /* ---------- path to the wedding: tasks per month (stacked) + trips ---------- */
  function pathChart() {
    const wrap = h('div.path-chart.chart');
    const draw = () => {
      const w = U.parseDate(S().setting('weddingDate'));
      if (!w) return;
      const today = U.today();
      const months = [];
      for (let d = new Date(today.getFullYear(), today.getMonth(), 1); d <= new Date(w.getFullYear(), w.getMonth() + 1, 1); d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) months.push(d);
      const key = (d) => d.getFullYear() * 12 + d.getMonth();
      const tasks = S().list('tasks');
      const data = months.map((m) => {
        const k = key(m);
        const inM = tasks.filter((t) => { const d = WP.taskDue(t); return d && key(d) === k; });
        const isOpen = (t) => t.status !== 'done' && t.status !== 'skip';
        const over = k === key(today) ? tasks.filter((t) => isOpen(t) && WP.taskDue(t) && WP.taskDue(t) < today) : [];
        const open = inM.filter((t) => isOpen(t) && !over.includes(t));
        return { m, k, open, over, done: inM.filter((t) => !isOpen(t)) };
      });
      const W = Math.max(320, wrap.clientWidth || 700), H = 230;
      const pad = { l: 8, r: 8, t: 24, b: 54 };
      const cw = (W - pad.l - pad.r) / months.length;
      const max = Math.max(4, ...data.map((d) => d.open.length + d.over.length + d.done.length));
      const y = (v) => (H - pad.b) - (H - pad.t - pad.b) * v / max;
      const SV = U.svg;
      const svg = SV('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Tasks per month until the wedding' });
      svg.appendChild(SV('line', { x1: pad.l, x2: W - pad.r, y1: y(0), y2: y(0), class: 'base-line' }));
      const bw = Math.min(30, cw * 0.62);
      data.forEach((d, i) => {
        const x = pad.l + i * cw + (cw - bw) / 2;
        let base = 0;
        const seg = (n, fill) => { if (!n) return; const y0 = y(base), y1 = y(base + n); svg.appendChild(SV('rect', { x, y: y1, width: bw, height: Math.max(1, y0 - y1 - 2), rx: 3, fill })); base += n; };
        seg(d.done.length, 'var(--line-2)');
        seg(d.over.length, 'var(--s8)');
        seg(d.open.length, 'var(--s1)');
        const isW = d.k === key(w), isNow = d.k === key(today);
        if (isW) svg.appendChild(SV('text', { x: x + bw / 2, y: y(base) - 6, 'text-anchor': 'middle', style: 'font-size:15px' }, '💍'));
        else if (d.open.length + d.over.length) svg.appendChild(SV('text', { x: x + bw / 2, y: y(base) - 5, 'text-anchor': 'middle', class: 'axis-label' }, String(d.open.length + d.over.length)));
        const lab = d.m.toLocaleDateString('en-US', { month: 'short' });
        svg.appendChild(SV('text', { x: x + bw / 2, y: H - pad.b + 16, 'text-anchor': 'middle', class: 'axis-label', style: isNow || isW ? 'font-weight:700;fill:var(--ink)' : '' }, lab));
        if (d.m.getMonth() === 0 || i === 0) svg.appendChild(SV('text', { x: x + bw / 2, y: H - pad.b + 29, 'text-anchor': 'middle', class: 'axis-label' }, "'" + String(d.m.getFullYear()).slice(2)));
        const hit = SV('rect', { x: pad.l + i * cw, y: pad.t - 10, width: cw, height: H - pad.t - pad.b + 10, fill: 'transparent', style: 'cursor:pointer', tabindex: '0' });
        const tip = () => h('div', h('strong', U.fmtMonth(d.m)), h('div', `${d.open.length} upcoming${d.over.length ? ` · ${d.over.length} overdue` : ''} · ${d.done.length} done`),
          d.over.concat(d.open).slice(0, 6).map((t) => h('div.muted', '• ' + t.title.slice(0, 60))), d.open.length + d.over.length > 6 ? h('div.muted', '…') : null);
        hit.addEventListener('mousemove', (e) => UI.tipShow(e, tip()));
        hit.addEventListener('mouseleave', UI.tipHide);
        hit.addEventListener('click', () => { UI.tipHide(); const v = Object.assign({}, S().prefs().views || {}); v.timeline = 'months'; S().prefs().views = v; U.lsSet('wp.prefs.v1', S().prefs()); WP.go('timeline'); });
        svg.appendChild(hit);
      });
      // trips as bands under the axis
      const span0 = months[0], span1 = new Date(months[months.length - 1].getFullYear(), months[months.length - 1].getMonth() + 1, 1);
      const xAt = (d) => pad.l + (W - pad.l - pad.r) * U.clamp((d - span0) / (span1 - span0), 0, 1);
      S().list('trips').filter((t) => t.depart).forEach((t) => {
        const a = U.parseDate(t.depart), b = U.parseDate(t.return || t.depart);
        if (b < span0 || a > span1) return;
        const x0 = xAt(a), x1 = Math.max(x0 + 4, xAt(b));
        const band = SV('rect', { x: x0, y: H - 16, width: x1 - x0, height: 8, rx: 3, fill: 'var(--s3)' });
        band.addEventListener('mousemove', (e) => UI.tipShow(e, h('div', h('strong', '✈️ ' + (t.purpose || 'Trip')), h('div', U.fmtDate(a) + ' → ' + U.fmtDate(b)))));
        band.addEventListener('mouseleave', UI.tipHide);
        svg.appendChild(band);
      });
      U.clear(wrap).appendChild(svg);
    };
    new ResizeObserver(U.debounce(draw, 60)).observe(wrap);
    requestAnimationFrame(draw);
    return h('div', UI.legend([{ label: 'Upcoming', color: 'var(--s1)' }, { label: 'Overdue', color: 'var(--s8)' }, { label: 'Done', color: 'var(--line-2)' }, { label: 'Trips to Seoul', color: 'var(--s3)' }]), wrap, h('div.tiny.muted', 'Hover a month to see its tasks; click to open it on the Timeline.'));
  }

  function upNext() {
    const isOpen = (t) => t.status !== 'done' && t.status !== 'skip';
    const list = S().list('tasks').filter(isOpen).map((t) => ({ t, d: WP.taskDue(t) })).filter((x) => x.d).sort((a, b) => a.d - b.d).slice(0, 7);
    if (!list.length) return h('div.muted.small', 'All caught up 🎉');
    return h('ul.list', list.map(({ t, d }) => {
      const days = U.daysBetween(U.today(), d);
      return h('li',
        h('input', { type: 'checkbox', 'aria-label': 'Mark done', on: { change: () => { S().patch('tasks', t.id, { status: 'done' }); UI.toast('Done: ' + t.title.slice(0, 40)); } } }),
        h('div', { style: { flex: 1, minWidth: 0 } }, h('div', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, title: t.title }, t.title), h('div', { style: { display: 'flex', gap: '6px', marginTop: '2px' } }, UI.pill(O().taskCats, t.cat), UI.pill(O().owners, t.owner))),
        h('span.when' + (days < 0 ? '.overdue' : ''), days < 0 ? `${-days}d late` : days === 0 ? 'today' : days <= 30 ? `in ${days}d` : U.fmtDate(d, { month: 'short', day: 'numeric' })));
    }));
  }

  function guestsB2B() {
    const groups = O().guestGroups;
    const exp = (side, g) => U.sum(S().list('guests').filter((x) => x.side === side && (!g || x.group === g)), (x) => { const n = U.num(x.size, 1); const p = x.rsvp === 'yes' ? 1 : x.rsvp === 'no' ? 0 : U.clamp(U.num(x.prob, 70), 0, 100) / 100; return n * p; });
    const rows = groups.map((g) => ({ g, a: exp('groom', g.value), b: exp('bride', g.value) })).filter((x) => x.a + x.b > 0);
    const max = Math.max(1, ...rows.map((x) => Math.max(x.a, x.b)));
    const s = S().state.settings.v;
    return h('div.b2b',
      h('div.l.head', { style: { color: 'var(--ink)' } }, `${s.groomName || 'Groom'} · ${Math.round(exp('groom'))}`), h('div.lab.head', 'Group'), h('div.r.head', `${Math.round(exp('bride'))} · ${s.brideName || 'Bride'}`),
      rows.map((x) => [
        h('div.l', h('span.v', String(Math.round(x.a))), h('div.bar', { style: { width: (100 * x.a / max) + '%' } })),
        h('div.lab', { title: x.g.label }, x.g.label),
        h('div.r', h('div.bar', { style: { width: (100 * x.b / max) + '%' } }), h('span.v', String(Math.round(x.b))))]));
  }

  function venues() {
    return h('div', WP.DEFAULTS.venues.map((v) => {
      const st = S().kv('venueqa', 'status:' + v.id, 'considering');
      const photo = (v.photos || [])[0];
      const steps = (v.apply || []);
      const doneSteps = steps.filter((x) => S().kv('venueqa', 'step:' + v.id + ':' + x.id, false)).length;
      const nextStep = steps.find((x) => !S().kv('venueqa', 'step:' + v.id + ':' + x.id, false));
      return h('div.vcard',
        photo ? h('img.thumb', { src: photo.url, alt: v.name, loading: 'lazy', referrerpolicy: 'no-referrer', on: { error: (e) => e.target.replaceWith(h('div.thumb', v.id === 'sarang' ? '⛪' : '🏛️')) } }) : h('div.thumb', v.id === 'sarang' ? '⛪' : '🏛️'),
        h('div', { style: { minWidth: 0 } },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px' } }, h('a', { href: '#/venues', style: { fontWeight: 650, flex: 1, minWidth: 0, textDecoration: 'none' } }, v.name), UI.pillSelect(O().venueStatus, st, (x) => S().setKV('venueqa', 'status:' + v.id, x), { label: 'Status' })),
          steps.length ? h('div.tiny.muted', { style: { marginTop: '3px' } }, `Application ${doneSteps}/${steps.length}` + (nextStep ? ' · next: ' + nextStep.t : ' · all steps done')) : null,
          steps.length ? h('div.meter', h('div', { style: { width: (100 * doneSteps / steps.length) + '%', background: 'var(--s3)' } })) : null));
    }));
  }

  function budgetSplit(r) {
    const rows = C.groups().map((g) => ({ g, v: r.byGroup[g.id] || 0 })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v);
    const max = Math.max(1, ...rows.map((x) => x.v));
    return h('div.stack', { style: { gap: '8px' } }, rows.map((x) => h('a', { href: '#/budget', style: { textDecoration: 'none', display: 'grid', gridTemplateColumns: 'minmax(90px, 34%) minmax(0, 1fr) auto', gap: '10px', alignItems: 'center', fontSize: '.84rem' } },
      h('span', { style: { display: 'flex', alignItems: 'center', gap: '6px', overflow: 'hidden', whiteSpace: 'nowrap' } }, h('span.swatch', { style: { background: WP.groupColor(x.g.id) } }), x.g.en),
      h('div.hbar-track', h('div.hbar-fill', { style: { width: (100 * x.v / max) + '%', background: WP.groupColor(x.g.id) } })),
      U.money2(x.v))));
  }

  function payments() {
    const up = S().list('payments').filter((p) => p.status !== 'paid' && p.due).sort((a, b) => (a.due < b.due ? -1 : 1)).slice(0, 4);
    if (!up.length) return h('div.muted.small', 'No payments scheduled. Add deposits and balances on Payments.');
    return h('ul.list', up.map((p) => { const d = U.daysBetween(U.today(), U.parseDate(p.due)); return h('li', h('span', { style: { flex: 1 } }, p.item || 'Payment'), U.money2(p.amount), h('span.when' + (d < 0 ? '.overdue' : ''), d < 0 ? `${-d}d late` : `in ${d}d`)); }));
  }

  function feed() {
    const items = S().recent(8);
    if (!items.length) return h('div.muted.small', 'No changes yet.');
    const names = { guests: 'guest', vendors: 'vendor', tasks: 'task', trips: 'trip', payments: 'payment', notes: 'note', checklist: 'checklist', traditions: 'tradition', meetups: 'dinner', hmDest: 'destination', hmBook: 'booking', hmItin: 'itinerary', selection: 'budget', overrides: 'quote', settings: 'setting', venueqa: 'venue', prep: '상견례', scenarios: 'scenario' };
    const list = h('ul.list.feed', items.map((it) => {
      const who = S().whoLabel(it.by);
      const side = it.by === 'groom' || it.by === 'bride' ? it.by : ((S().list('accounts').find((a) => a.username === it.by) || {}).side || 'family');
      const what = it.r ? (it.r.deleted ? 'deleted a ' + (names[it.c] || 'row') : (names[it.c] || it.c) + ' · ' + (it.r.name || it.r.title || it.r.item || it.r.text || it.r.purpose || it.r.role || '')) : (names[it.c] || it.c) + ' · ' + String(it.key).replace(/^cat:|^price:|^sg\.|^skip:|^payer:/, '');
      return h('li', h('span.avatar.' + side, who.slice(0, 1).toUpperCase()), h('span', { style: { flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, h('b', who), ' ', what), h('span.when', { dataset: { ts: String(it.ts) } }, U.ago(it.ts)));
    }));
    every(30000, list, () => list.querySelectorAll('.when[data-ts]').forEach((el) => { el.textContent = U.ago(Number(el.dataset.ts)); }));
    return list;
  }

  WP.pages.overview = {
    render(view) {
      const r = C.compute(S().selection(), S().overrides());
      view.appendChild(hero(r));
      view.appendChild(livebar());
      const alerts = (WP.DEFAULTS.alerts || []).filter((a) => !a.until || U.parseDate(a.until) >= U.today());
      if (alerts.length) view.appendChild(h('div.callouts', { style: { marginBottom: '14px' } }, alerts.map((a) => UI.callout(a.icon || (a.level === 'warn' ? '⚠️' : '💡'), h('span', h('b', a.title), ' ', a.short || ''), a.level, a.text ? h('span', a.text, ' ', UI.src(a.src)) : null))));
      view.appendChild(kcards(r));
      view.appendChild(h('div.ov-grid',
        UI.card('Path to the wedding', pathChart(), { actions: [h('a.small.muted', { href: '#/timeline' }, 'Timeline →')] }),
        UI.card('Up next', upNext(), { actions: [h('a.small.muted', { href: '#/timeline' }, 'All →')] })));
      view.appendChild(h('div.ov-grid',
        UI.card('Guests by side', h('div', guestsB2B(), h('div.tiny.muted', { style: { marginTop: '8px' } }, 'Expected attendance (people × likelihood). Blue = groom side, pink = bride side.')), { actions: [h('a.small.muted', { href: '#/guests-groom' }, 'Guests →')] }),
        UI.card('Venues', venues(), { actions: [h('a.small.muted', { href: '#/venues' }, '→')] })));
      view.appendChild(h('div.ov-grid',
        UI.card('Where the money goes', budgetSplit(r), { actions: [h('a.small.muted', { href: '#/budget' }, 'Budget →')] }),
        h('div.stack', { style: { gap: 'var(--gap)' } },
          UI.card('Upcoming payments', payments(), { actions: [h('a.small.muted', { href: '#/payments' }, '→')] }),
          UI.card('Live activity', feed(), { actions: [h('a.small.muted', { href: '#/history' }, 'History →')] }))));
    },
  };
})();
