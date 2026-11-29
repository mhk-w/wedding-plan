/* Overview: countdown, headline numbers, alerts, what is next. */
(function () {
  const WP = window.WP, U = WP.util, UI = WP.ui, C = WP.calc, h = U.h;
  const S = () => WP.store;

  WP.pages.overview = {
    render(view) {
      const s = S().state.settings.v;
      const r = C.compute(S().selection(), S().overrides());
      const dd = U.dday(s.weddingDate);
      const venueOpt = C.option('venue', r.sel['cat:venue']);
      const tasks = S().list('tasks');
      const done = tasks.filter((t) => t.status === 'done' || t.status === 'skip').length;
      const paid = U.sum(S().list('payments').filter((p) => p.status === 'paid'), (p) => (p.kind === 'refund' ? -1 : 1) * U.num(p.amount));
      const nextTrip = S().list('trips').filter((t) => t.depart && U.parseDate(t.depart) >= U.today()).sort((a, b) => (a.depart < b.depart ? -1 : 1))[0];

      view.appendChild(h('div.hero',
        h('div', h('div.names', `${s.groomName || 'Groom'} & ${s.brideName || 'Bride'}`),
          h('div.when', U.fmtDate(s.weddingDate, { weekday: 'short', year: 'numeric', month: 'long', day: 'numeric' }) + (s.weddingTime ? ' · ' + s.weddingTime : '') + ' · Seoul')),
        h('div.count', h('div.big', U.ddayLabel(dd)), h('div.small.muted', dd > 0 ? Math.floor(dd / 7) + ' weeks' : ''))));

      const alerts = (WP.DEFAULTS.alerts || []).filter((a) => !a.until || U.parseDate(a.until) >= U.today());
      if (alerts.length) view.appendChild(h('div.callouts', { style: { marginBottom: 'var(--gap)' } }, alerts.map((a) => UI.callout(a.icon || (a.level === 'warn' ? '⚠️' : '💡'), h('span', h('b', a.title), ' ', a.short || ''), a.level, a.text ? h('span', a.text, ' ', UI.src(a.src)) : null))));

      view.appendChild(UI.kpis([
        { label: 'Estimated total', value: U.krw(r.total), sub: U.showUSD() ? U.usd(r.total) : '', accent: true },
        { label: 'After 축의금', value: U.krw(r.net), sub: 'gifts ≈ ' + U.krw(r.gifts.total) },
        { label: 'Guests expected', value: String(r.gn.total), sub: `${r.gn.groom} groom · ${r.gn.bride} bride` },
        { label: 'Checklist', value: Math.round(100 * done / Math.max(1, tasks.length)) + '%', sub: `${done} of ${tasks.length} done` },
        { label: 'Paid', value: U.krw(paid), sub: Math.round(100 * paid / Math.max(1, r.total)) + '% of estimate' },
        { label: 'Next trip', value: nextTrip ? U.fmtDate(nextTrip.depart, { month: 'short', day: 'numeric' }) : '—', sub: nextTrip ? 'in ' + U.daysBetween(U.today(), U.parseDate(nextTrip.depart)) + ' days' : '' },
      ]));

      // up next
      const open = tasks.filter((t) => t.status !== 'done' && t.status !== 'skip').map((t) => ({ t, d: WP.taskDue(t) })).filter((x) => x.d).sort((a, b) => a.d - b.d).slice(0, 7);
      const upNext = h('ul.list', open.length ? open.map(({ t, d }) => {
        const late = d < U.today();
        return h('li', h('input', { type: 'checkbox', 'aria-label': 'Done', on: { change: () => S().patch('tasks', t.id, { status: 'done' }) } }),
          h('span', { style: { flex: 1, minWidth: 0 } }, t.title),
          UI.pill(WP.TASK_CATS, t.cat),
          h('span.when' + (late ? '.overdue' : ''), late ? 'overdue' : U.fmtDate(d, { month: 'short', day: 'numeric' })));
      }) : h('li.muted', 'All caught up'));

      // venues
      const venues = h('div.stack', WP.DEFAULTS.venues.map((v) => h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px' } },
        h('span', { style: { flex: 1 } }, v.name), UI.pill(WP.VENUE_STATUS, S().kv('venueqa', 'status:' + v.id, 'considering')))));

      const groups = C.groups().map((g) => ({ label: g.en, value: r.byGroup[g.id] || 0, color: WP.groupColor(g.id) })).filter((x) => x.value > 0);
      const pays = S().list('payments').filter((p) => p.status !== 'paid' && p.due).sort((a, b) => (a.due < b.due ? -1 : 1)).slice(0, 5);

      view.appendChild(h('div.cols.cols-21', { style: { marginTop: 'var(--gap)' } },
        UI.card('Up next', upNext, { actions: [h('a.small.muted', { href: '#/timeline' }, 'Timeline →')] }),
        h('div.stack', { style: { gap: 'var(--gap)' } },
          UI.card('Venue decision', h('div.stack', venues, h('div.tiny.muted', 'Planning with: ' + (venueOpt ? venueOpt.en : '—'))), { actions: [h('a.small.muted', { href: '#/venues' }, '→')] }),
          UI.card('Budget by group', UI.hbars(groups), { actions: [h('a.small.muted', { href: '#/budget' }, '→')] }))));
      view.appendChild(h('div.cols.cols-2', { style: { marginTop: 'var(--gap)' } },
        UI.card('Upcoming payments', pays.length ? h('ul.list', pays.map((p) => h('li', h('span', { style: { flex: 1 } }, p.item || 'Payment'), h('span.num', U.krw(p.amount)), h('span.when', U.fmtDate(p.due, { month: 'short', day: 'numeric' }))))) : h('div.muted.small', 'Nothing due'), { actions: [h('a.small.muted', { href: '#/payments' }, '→')] }),
        UI.card('Recent changes', WP.activity(7), { actions: [h('a.small.muted', { href: '#/history' }, '→')] })));
    },
  };
})();
