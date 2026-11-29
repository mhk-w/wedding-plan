/* Payments: deposits, balances and 추가금 with who paid; table, due-date calendar, and estimate vs committed. */
(function () {
  const WP = window.WP, U = WP.util, UI = WP.ui, C = WP.calc, h = U.h;
  const S = () => WP.store;
  const O = () => WP.OPT;
  const signed = (p) => (p.kind === 'refund' ? -1 : 1) * U.num(p.amount);
  const catOpts = () => C.categories().map((c) => ({ value: c.id, label: c.en, color: WP.GROUP_COLOR_TAG[c.group] || 'gray' }));

  const fields = () => [
    { key: 'item', label: 'What', type: 'text', minWidth: '200px', placeholder: 'e.g. Venue deposit' },
    { key: 'amount', label: 'Amount', type: 'money', width: '130px', sum: true, sumFmt: U.krw },
    { key: 'due', label: 'Due', type: 'date', width: '150px' },
    { key: 'status', label: 'Status', type: 'select', options: O().payStatus, width: '110px' },
    { key: 'kind', label: 'Type', type: 'select', options: O().payKind, width: '130px' },
    { key: 'payer', label: 'Paid by', type: 'select', options: O().payer, width: '140px' },
    { key: 'cat', label: 'Category', type: 'select', options: catOpts(), width: '160px' },
    { key: 'paidOn', label: 'Paid on', type: 'date', width: '150px', hiddenByDefault: true },
    { key: 'method', label: 'Method', type: 'text', width: '130px', hiddenByDefault: true },
    { key: 'notes', label: 'Notes', type: 'long' },
  ];

  WP.pages.payments = {
    render(view) {
      const all = S().list('payments');
      const paid = all.filter((p) => p.status === 'paid'), planned = all.filter((p) => p.status !== 'paid');
      const next = planned.filter((p) => p.due).sort((a, b) => (a.due < b.due ? -1 : 1))[0];
      const est = C.compute(S().selection(), S().overrides());
      const F = fields();
      const newRec = () => ({ id: U.uid('p-'), item: '', kind: 'deposit', payer: 'couple', status: 'planned', due: U.iso(U.addDays(U.today(), 30)) });
      const cfg = { collection: 'payments', fields: F, titleKey: 'item', rows: all, defaultSort: { key: 'due', dir: 1 }, rowClass: (r) => (r.status === 'paid' ? 'done' : ''), newRecord: newRec, empty: 'No payments yet.' };
      view.appendChild(UI.pageHead('💳', 'Payments', '지출', 'Amounts accept 150만, 1.2억 or $1,200.',
        [h('button.btn.primary', { type: 'button', on: { click: () => { const r = S().upsert('payments', newRec()); UI.record(cfg, r); } } }, '＋ New')]));
      view.appendChild(UI.kpis([
        { label: 'Paid', value: U.krw(U.sum(paid, signed)), accent: true },
        { label: 'Still to pay', value: U.krw(U.sum(planned, signed)), sub: planned.length + ' items' },
        { label: 'Next due', value: next ? U.krw(next.amount) : '—', sub: next ? `${next.item || ''} · ${U.fmtDate(next.due, { month: 'short', day: 'numeric' })}` : '' },
        { label: 'Committed vs estimate', value: Math.round(100 * U.sum(all, signed) / Math.max(1, est.total)) + '%', sub: 'of ' + U.krw(est.total) },
      ]));
      let current = UI.viewState('payments', 'table');
      const host = h('div');
      if (current === 'table') host.appendChild(UI.grid(cfg));
      else if (current === 'calendar') host.appendChild(UI.calendar({ id: 'payments', items: all.map((p) => ({ date: p.status === 'paid' ? p.paidOn || p.due : p.due, title: `${U.krw(p.amount)} ${p.item || ''}`, color: p.status === 'paid' ? 'green' : 'yellow', onClick: () => UI.record(cfg, p) })) }));
      else {
        const rows = est.items.map((i) => { const ps = all.filter((p) => p.cat === i.cat.id); return { cat: i.cat, est: i.amount, paid: U.sum(ps.filter((p) => p.status === 'paid'), signed), planned: U.sum(ps.filter((p) => p.status !== 'paid'), signed) }; }).filter((r) => r.est || r.paid || r.planned);
        host.appendChild(h('div.grid-wrap', h('table.grid',
          h('thead', h('tr', h('th', 'Category'), h('th.num', 'Estimate'), h('th.num', 'Paid'), h('th.num', 'Planned'), h('th.num', 'Left'))),
          h('tbody', rows.map((r) => h('tr', h('td', h('span.swatch', { style: { background: WP.groupColor(r.cat.group), marginRight: '6px' } }), r.cat.en), h('td.num', U.krw(r.est)), h('td.num', r.paid ? U.krw(r.paid) : ''), h('td.num', r.planned ? U.krw(r.planned) : ''), h('td.num' + (r.est - r.paid - r.planned < 0 ? '.overdue' : ''), U.krw(r.est - r.paid - r.planned))))))));
      }
      view.appendChild(h('div.block', UI.views('payments', [{ id: 'table', icon: '▦', label: 'Table' }, { id: 'calendar', icon: '📅', label: 'Calendar' }, { id: 'bycat', icon: '▤', label: 'vs. estimate' }], current, (v) => { current = v; WP.render(); }), host));
    },
  };
})();
