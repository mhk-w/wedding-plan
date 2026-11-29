/* Payments: what has actually been paid or is due, by whom, against the calculator estimate. */
(function () {
  const WP = window.WP, U = WP.util, UI = WP.ui, C = WP.calc, h = U.h;
  const S = () => WP.store;
  const KIND = [{ value: 'deposit', label: 'Deposit · 계약금' }, { value: 'balance', label: 'Balance · 잔금' }, { value: 'full', label: 'Full payment' }, { value: 'extra', label: 'Extra · 추가금' }, { value: 'refund', label: 'Refund' }];
  const PAYER = [{ value: 'couple', label: 'Couple' }, { value: 'groom', label: 'Groom' }, { value: 'bride', label: 'Bride' }, { value: 'groomParents', label: "Groom's parents" }, { value: 'brideParents', label: "Bride's parents" }];
  const STATUS = [{ value: 'planned', label: 'Planned' }, { value: 'paid', label: 'Paid ✓' }];
  const signed = (p) => (p.kind === 'refund' ? -1 : 1) * U.num(p.amount);

  function summary() {
    const all = S().list('payments');
    const paid = all.filter((p) => p.status === 'paid');
    const planned = all.filter((p) => p.status !== 'paid');
    const next = planned.filter((p) => p.due).sort((a, b) => (a.due < b.due ? -1 : 1))[0];
    const est = C.compute(S().selection(), S().overrides());
    const side = (keys) => U.sum(paid.filter((p) => keys.includes(p.payer || 'couple')), signed);
    return h('div',
      UI.tiles([
        { label: 'Paid so far', value: U.krw(U.sum(paid, signed)), sub: U.usd(U.sum(paid, signed)), accent: true },
        { label: 'Planned / due', value: U.krw(U.sum(planned, signed)), sub: planned.length + ' payments' },
        { label: 'Next due', value: next ? U.krw(next.amount) : '—', sub: next ? `${next.item || ''} · ${U.fmtDate(next.due)}` : 'Nothing scheduled' },
        { label: 'Calculator estimate', value: U.krw(est.total), sub: 'Paid + planned = ' + Math.round(100 * U.sum(all, signed) / Math.max(1, est.total)) + '% of it' },
        { label: 'Paid by side', value: h('span.small', `Groom side ${U.krw(side(['groom', 'groomParents']))}`), sub: `Bride side ${U.krw(side(['bride', 'brideParents']))} · couple ${U.krw(side(['couple']))}` },
      ]),
      byCategory(all, est));
  }

  function byCategory(all, est) {
    const rows = est.items.map((i) => {
      const ps = all.filter((p) => p.cat === i.cat.id);
      return { cat: i.cat, est: i.amount, paid: U.sum(ps.filter((p) => p.status === 'paid'), signed), planned: U.sum(ps.filter((p) => p.status !== 'paid'), signed) };
    }).filter((r) => r.est || r.paid || r.planned);
    return UI.fold('pay-bycat', 'Estimate vs. committed, by category', h('div.table-wrap', h('table',
      h('thead', h('tr', h('th', 'Category'), h('th.num', 'Estimate'), h('th.num', 'Paid'), h('th.num', 'Planned'), h('th.num', 'Left to commit'))),
      h('tbody', rows.map((r) => h('tr', h('td', h('span.swatch', { style: { background: WP.groupColor(r.cat.group), marginRight: '6px' } }), r.cat.en),
        h('td.num', U.krw(r.est)), h('td.num', r.paid ? U.krw(r.paid) : ''), h('td.num', r.planned ? U.krw(r.planned) : ''),
        h('td.num' + (r.est - r.paid - r.planned < 0 ? '.overdue' : ''), U.krw(r.est - r.paid - r.planned))))))), { open: false });
  }

  WP.pages.payments = {
    render(view) {
      view.appendChild(UI.pageHead('Payments', '지출 관리',
        'Every deposit, balance and 추가금, with who paid. Amounts accept 150만, 1.2억 or $1,200 (converted at the current rate).',
        [h('button.btn.primary', { type: 'button', on: { click: () => S().upsert('payments', { id: U.uid('p-'), item: '', kind: 'deposit', payer: 'couple', status: 'planned', due: U.iso(U.addDays(U.today(), 30)) }) } }, '+ Add payment')]));
      const sumEl = h('div', summary());
      view.appendChild(sumEl);
      const cfg = {
        collection: 'payments', rows: S().list('payments'),
        defaultSort: { key: 'due', dir: 1 },
        columns: [
          { key: 'due', label: 'Due', type: 'date', width: '150px' },
          { key: 'item', label: 'What', type: 'text', minWidth: '180px', placeholder: 'e.g. Venue 계약금' },
          { key: 'cat', label: 'Category', type: 'select', options: () => [{ value: '', label: '—' }].concat(C.categories().map((c) => ({ value: c.id, label: c.en }))), minWidth: '140px' },
          { key: 'kind', label: 'Type', type: 'select', options: KIND, minWidth: '130px' },
          { key: 'amount', label: 'Amount', type: 'money', num: true, sum: true, sumFmt: U.krw, minWidth: '120px' },
          { key: 'payer', label: 'Paid by', type: 'select', options: PAYER, minWidth: '130px' },
          { key: 'status', label: 'Status', type: 'select', options: STATUS, width: '110px' },
          { key: 'paidOn', label: 'Paid on', type: 'date', width: '150px' },
          { key: 'method', label: 'Method', type: 'text', placeholder: 'card / Wise / 계좌이체', minWidth: '120px' },
          { key: 'notes', label: 'Notes', type: 'textarea', minWidth: '160px' },
        ],
        rowClass: (r) => (r.status === 'paid' ? 'done' : r.due && U.parseDate(r.due) < U.today() ? '' : ''),
        onChange: () => { U.clear(sumEl).appendChild(summary()); },
        empty: 'No payments yet.',
      };
      view.appendChild(h('div.section', UI.table(cfg)));
      view.appendChild(h('p.tiny.muted', 'Tip: when you sign a contract, add both the deposit (paid) and the balance (planned, with its due date) so the next-due tile warns you in time.'));
    },
  };
})();
