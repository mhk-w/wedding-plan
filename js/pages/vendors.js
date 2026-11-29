/* Vendors: pipeline board (idea → booked), table, and the researched catalog to pull candidates from. */
(function () {
  const WP = window.WP, U = WP.util, UI = WP.ui, C = WP.calc, h = U.h;
  const S = () => WP.store;
  const O = () => WP.OPT;

  const catOpts = () => C.categories().map((c) => ({ value: c.id, label: c.en, color: WP.GROUP_COLOR_TAG[c.group] || 'gray' }));
  const fields = () => [
    { key: 'name', label: 'Vendor', type: 'text', minWidth: '200px' },
    { key: 'cat', label: 'Category', type: 'select', options: catOpts(), width: '170px' },
    { key: 'status', label: 'Status', type: 'select', options: O().vendorStatus, width: '130px' },
    { key: 'quote', label: 'Quote', type: 'money', width: '120px', sum: true, sumFmt: U.krw },
    { key: 'deposit', label: 'Deposit', type: 'money', width: '110px', sum: true, sumFmt: U.krw },
    { key: 'rating', label: 'Rating', type: 'select', options: O().rating, width: '110px' },
    { key: 'contact', label: 'Contact', type: 'text', minWidth: '130px', hiddenByDefault: true },
    { key: 'link', label: 'Link', type: 'text', minWidth: '160px', hiddenByDefault: true },
    { key: 'notes', label: 'Notes', type: 'long' },
  ];

  function catalog() {
    return h('div.stack', C.groups().map((g) => UI.toggleBlock('cat-' + g.id, h('span.row-ctl', h('span.swatch', { style: { background: WP.groupColor(g.id) } }), g.en),
      h('div.grid-wrap', h('table.grid',
        h('thead', h('tr', h('th', 'Option'), h('th', 'Category'), h('th.num', 'Typical'), h('th.num', 'Range'), h('th', 'Basis'), h('th', ''))),
        h('tbody', C.categories().filter((c) => c.group === g.id).flatMap((c) => C.options(c.id).filter((o) => C.priceOf(o, 'typ', {}).v > 0).map((o) => {
          const p = C.priceOf(o, 'typ', {});
          return h('tr', h('td', { title: o.note || '' }, o.en), h('td.muted.small', c.en), h('td.num', U.krw(p.v)), h('td.num.muted.small', p.low !== p.high ? U.krw(p.low) + '–' + U.krw(p.high) : ''), h('td', UI.confLabel(o.conf), ' ', UI.src(o.src)),
            h('td', h('button.btn.ghost.sm', { type: 'button', on: { click: () => { S().upsert('vendors', { id: U.uid('v-'), cat: c.id, name: o.en, status: 'idea', quote: Math.round(p.v), notes: o.note || '' }); UI.toast('Added to your vendors'); } } }, '＋ Track')));
        }))))))));
  }

  WP.pages.vendors = {
    render(view) {
      const all = S().list('vendors');
      const booked = all.filter((v) => v.status === 'booked');
      const F = fields();
      const newRec = (extra) => Object.assign({ id: U.uid('v-'), name: '', cat: 'studio', status: 'idea' }, extra || {});
      const cfg = { collection: 'vendors', fields: F, rows: all, rowClass: (r) => (r.status === 'rejected' ? 'done' : ''), newRecord: () => newRec(), empty: 'No vendors yet. Use “＋ Track” in the catalog.' };
      view.appendChild(UI.pageHead('🛍️', 'Vendors', '업체', 'Shortlist, quotes and bookings. Booked quotes can replace estimates in the budget.',
        [h('button.btn.primary', { type: 'button', on: { click: () => { const r = S().upsert('vendors', newRec()); UI.record(cfg, r); } } }, '＋ New')]));
      view.appendChild(UI.kpis([
        { label: 'Tracked', value: String(all.length) },
        { label: 'Booked', value: String(booked.length), accent: true },
        { label: 'Booked quotes', value: U.krw(U.sum(booked, (v) => v.quote)) },
        { label: 'Deposits', value: U.krw(U.sum(all, (v) => v.deposit)) },
      ]));
      let current = UI.viewState('vendors', 'board');
      const host = h('div');
      if (current === 'board') host.appendChild(UI.board({ collection: 'vendors', rows: all, field: 'status', dflt: 'idea', options: O().vendorStatus, onOpen: (r) => UI.record(cfg, r), newRecord: (v) => newRec({ status: v }),
        cardProps: (r) => [UI.pill(catOpts(), r.cat), r.quote ? h('span', U.krw(r.quote)) : null, r.rating ? h('span', '★'.repeat(U.num(r.rating))) : null] }));
      else if (current === 'table') host.appendChild(UI.grid(cfg));
      else host.appendChild(catalog());
      view.appendChild(h('div.block', UI.views('vendors', [{ id: 'board', icon: '▥', label: 'Pipeline' }, { id: 'table', icon: '▦', label: 'Table' }, { id: 'catalog', icon: '📚', label: 'Researched options' }], current, (v) => { current = v; WP.render(); }), host));
    },
  };
})();
