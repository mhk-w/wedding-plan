/* Overview: countdown, headline numbers, what is due next, open decisions, activity. Widgets can be hidden and reordered per device. */
(function () {
  const WP = window.WP, U = WP.util, UI = WP.ui, C = WP.calc, h = U.h;
  const S = () => WP.store;

  const WIDGETS = [
    { id: 'tiles', label: 'Headline numbers' },
    { id: 'alerts', label: 'Time-critical alerts' },
    { id: 'next', label: 'Next milestones' },
    { id: 'decisions', label: 'Venue decisions' },
    { id: 'budget', label: 'Budget by group' },
    { id: 'payments', label: 'Upcoming payments' },
    { id: 'activity', label: 'Recent changes' },
  ];

  function order() {
    const p = S().prefs().dashWidgets;
    if (!p) return WIDGETS.map((w) => ({ id: w.id, on: true }));
    const known = new Set(p.map((x) => x.id));
    return p.filter((x) => WIDGETS.some((w) => w.id === x.id)).concat(WIDGETS.filter((w) => !known.has(w.id)).map((w) => ({ id: w.id, on: true })));
  }

  function customize() {
    const list = order();
    const body = h('div');
    const draw = () => {
      U.clear(body);
      list.forEach((x, i) => {
        const w = WIDGETS.find((y) => y.id === x.id);
        body.appendChild(h('div.check-row',
          h('label.inline', { style: { flex: '1' } }, UI.input('checkbox', x.on, (v) => { x.on = v; }), w.label),
          h('button.btn.sm.ghost', { type: 'button', disabled: i === 0, 'aria-label': 'Move up', on: { click: () => { list.splice(i - 1, 0, list.splice(i, 1)[0]); draw(); } } }, '↑'),
          h('button.btn.sm.ghost', { type: 'button', disabled: i === list.length - 1, 'aria-label': 'Move down', on: { click: () => { list.splice(i + 1, 0, list.splice(i, 1)[0]); draw(); } } }, '↓')));
      });
    };
    draw();
    UI.modal({ title: 'Customize overview (this device)', body, actions: [{ label: 'Reset', onClick: () => { S().setPref('dashWidgets', null); WP.render(); } }, { label: 'Save', primary: true, onClick: () => { S().setPref('dashWidgets', list); WP.render(); } }] });
  }

  const render = {
    tiles(r) {
      const tasks = S().list('tasks');
      const done = tasks.filter((t) => t.status === 'done' || t.status === 'skip').length;
      const target = U.num(S().setting('budgetTarget'), 0);
      const paid = U.sum(S().list('payments').filter((p) => p.status === 'paid'), (p) => (p.kind === 'refund' ? -1 : 1) * U.num(p.amount));
      const nextTrip = S().list('trips').filter((t) => t.depart && U.parseDate(t.depart) >= U.today()).sort((a, b) => (a.depart < b.depart ? -1 : 1))[0];
      return UI.tiles([
        { label: 'Estimated total', value: U.krw(r.total), sub: (U.showUSD() ? U.usd(r.total) + ' · ' : '') + 'net of 축의금 ' + U.krw(r.net), accent: true },
        target ? { label: 'vs. target budget', value: (r.total > target ? '+' : '−') + U.krw(Math.abs(r.total - target)), sub: (r.total > target ? 'over ' : 'under ') + U.krw(target) } : null,
        { label: 'Guests expected', value: String(r.gn.total), sub: `groom ${r.gn.groom} · bride ${r.gn.bride} · billed ${r.gn.billed}` },
        { label: 'Checklist', value: `${done}/${tasks.length}`, sub: h('div.progress', { style: { marginTop: '6px' } }, h('div', { style: { width: (tasks.length ? 100 * done / tasks.length : 0) + '%' } })) },
        { label: 'Paid so far', value: U.krw(paid), sub: Math.round(100 * paid / Math.max(1, r.total)) + '% of estimate' },
        { label: 'Next trip to Seoul', value: nextTrip ? U.fmtDate(nextTrip.depart, { month: 'short', day: 'numeric' }) : '—', sub: nextTrip ? (nextTrip.purpose || '') + ' · in ' + U.daysBetween(U.today(), U.parseDate(nextTrip.depart)) + ' days' : 'Add one on Trips & abroad' },
      ]);
    },
    alerts() {
      const items = (WP.DEFAULTS.alerts || []).filter((a) => !a.until || U.parseDate(a.until) >= U.today());
      if (!items.length) return null;
      return UI.card('Time-critical', h('div', { style: { display: 'grid', gap: '8px' } }, items.map((a) => h('div.note-box' + (a.level === 'warn' ? '.warn' : '.info') + '.small', h('strong', a.title + ' '), a.text, a.until ? h('span.muted', ` (relevant until ${U.fmtDate(a.until, { month: 'short', day: 'numeric', year: 'numeric' })})`) : null, ' ', UI.src(a.src)))), { h: 'h3' });
    },
    next() {
      const open = S().list('tasks').filter((t) => t.status !== 'done' && t.status !== 'skip').map((t) => ({ t, d: WP.taskDue(t) })).filter((x) => x.d).sort((a, b) => a.d - b.d).slice(0, 8);
      return UI.card('Next milestones', open.length ? h('ul.list', open.map(({ t, d }) => {
        const late = d < U.today();
        return h('li', h('input', { type: 'checkbox', 'aria-label': 'Mark done', on: { change: () => S().patch('tasks', t.id, { status: 'done' }) } }), h('span', t.title), h('span.when' + (late ? '.overdue' : ''), (late ? 'overdue · ' : '') + U.fmtDate(d, { month: 'short', day: 'numeric' })));
      })) : UI.empty('All caught up.'), { h: 'h3', actions: [h('a.small', { href: '#/timeline' }, 'All →')] });
    },
    decisions() {
      const v = WP.DEFAULTS.venues;
      const lab = { considering: 'Considering', eligibility: 'Checking eligibility', tour: 'Tour booked', toured: 'Toured', applied: 'Applied / lottery', contracted: 'Contracted ✓', rejected: 'Ruled out' };
      return UI.card('Venue decisions', h('ul.list', v.map((x) => {
        const st = S().kv('venueqa', 'status:' + x.id, 'considering');
        return h('li', h('span', x.name), h('span.when', UI.badge(lab[st] || st, st === 'contracted' ? 'good' : st === 'rejected' ? 'bad' : '')));
      })), { h: 'h3', actions: [h('a.small', { href: '#/venues' }, 'Venues →')] });
    },
    budget(r) {
      const rows = C.groups().map((g) => ({ label: g.en, value: r.byGroup[g.id] || 0, color: WP.groupColor(g.id) })).filter((x) => x.value > 0);
      return UI.card('Budget by group', h('div', UI.hbars(rows), h('p.tiny.muted', `Range ${U.krw(r.low)}–${U.krw(r.high)}. Change choices on the calculator.`)), { h: 'h3', actions: [h('a.small', { href: '#/budget' }, 'Calculator →')] });
    },
    payments() {
      const up = S().list('payments').filter((p) => p.status !== 'paid' && p.due).sort((a, b) => (a.due < b.due ? -1 : 1)).slice(0, 6);
      return UI.card('Upcoming payments', up.length ? h('ul.list', up.map((p) => h('li', h('span', p.item || '(payment)'), h('span.num', U.krw(p.amount)), h('span.when', U.fmtDate(p.due, { month: 'short', day: 'numeric' }))))) : UI.empty('Nothing scheduled.'), { h: 'h3', actions: [h('a.small', { href: '#/payments' }, 'Payments →')] });
    },
    activity() { return UI.card('Recent changes', WP.activity(10), { h: 'h3', actions: [h('a.small', { href: '#/history' }, 'History →')] }); },
  };

  WP.pages.overview = {
    render(view) {
      const s = S().state.settings.v;
      const r = C.compute(S().selection(), S().overrides());
      const dd = U.dday(s.weddingDate);
      const venueOpt = C.option('venue', r.sel['cat:venue']);
      view.appendChild(h('div.hero',
        h('div', h('div.names', `${s.groomName || 'Groom'} ♥ ${s.brideName || 'Bride'}`),
          h('div.when', U.fmtDate(s.weddingDate, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }) + (s.weddingTime ? ' · ' + s.weddingTime : '') + ' · Seoul'),
          h('div.small.ink2', 'Planning venue: ' + (venueOpt ? venueOpt.en : '—'))),
        h('div.count', h('div.big', U.ddayLabel(dd)), h('div.small.muted', dd > 0 ? Math.floor(dd / 7) + ' weeks to go' : ''))));
      const wrap = h('div.grid', { style: { gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))' } });
      order().filter((x) => x.on).forEach((x) => {
        const el = render[x.id](r);
        if (!el) return;
        if (x.id === 'tiles' || x.id === 'alerts') { view.appendChild(h('div', { style: { marginBottom: 'var(--gap)' } }, el)); return; }
        wrap.appendChild(el);
      });
      view.appendChild(wrap);
      view.appendChild(h('div', { style: { marginTop: 'var(--gap)', textAlign: 'right' } }, h('button.btn.sm.ghost', { type: 'button', on: { click: customize } }, 'Customize this page')));
    },
  };
})();
