/* Vendors & options: your shortlist (status, quotes, deposits) plus the researched catalog to pull candidates from. */
(function () {
  const WP = window.WP, U = WP.util, UI = WP.ui, C = WP.calc, h = U.h;
  const S = () => WP.store;
  const STATUS = [
    { value: 'idea', label: 'Idea' }, { value: 'contacted', label: 'Contacted' }, { value: 'quote', label: 'Quote received' },
    { value: 'visited', label: 'Visited / tried' }, { value: 'booked', label: 'Booked ✓' }, { value: 'rejected', label: 'Ruled out' },
  ];
  const f = { cat: '', status: '', q: '' };
  const catOptions = () => C.categories().map((c) => ({ value: c.id, label: c.en }));

  function filtered() {
    const q = f.q.toLowerCase();
    return S().list('vendors').filter((v) => (!f.cat || v.cat === f.cat) && (!f.status || v.status === f.status)
      && (!q || [v.name, v.notes, v.contact].some((x) => String(x || '').toLowerCase().includes(q))));
  }

  function tiles() {
    const all = S().list('vendors');
    const booked = all.filter((v) => v.status === 'booked');
    return UI.tiles([
      { label: 'Tracked', value: String(all.length), sub: STATUS.map((s) => `${all.filter((v) => v.status === s.value).length} ${s.label.toLowerCase()}`).filter((x) => !x.startsWith('0')).join(' · ') },
      { label: 'Booked', value: String(booked.length), accent: true },
      { label: 'Booked quotes', value: U.krw(U.sum(booked, (v) => v.quote)), sub: 'Turn on “Use booked vendor quotes” in the calculator to use these' },
      { label: 'Deposits', value: U.krw(U.sum(all, (v) => v.deposit)) },
    ]);
  }

  function catalogView() {
    const wrap = h('div');
    C.groups().forEach((g) => {
      const cats = C.categories().filter((c) => c.group === g.id);
      wrap.appendChild(h('h3', { style: { margin: '16px 0 6px', display: 'flex', alignItems: 'center', gap: '8px' } }, h('span.swatch', { style: { background: WP.groupColor(g.id) } }), g.en, h('span.muted.small', g.ko)));
      wrap.appendChild(h('div.table-wrap', h('table',
        h('thead', h('tr', h('th', 'Category'), h('th', 'Option'), h('th.num', 'Low'), h('th.num', 'Typical'), h('th.num', 'High'), h('th', 'Unit'), h('th', 'Basis'), h('th', ''))),
        h('tbody', cats.flatMap((c) => C.options(c.id).filter((o) => !o.isNone).map((o) => {
          const p = C.priceOf(o, 'typ', {});
          return h('tr',
            h('td.small', c.en),
            h('td', h('div', o.en), o.ko ? h('div.tiny.muted', o.ko) : null, o.venue ? h('span.badge', o.venue === 'snu' ? 'SNU only' : o.venue === 'sarang' ? 'SaRang only' : 'Other venue') : null),
            h('td.num.small', U.krw(p.low)), h('td.num', U.krw(p.v)), h('td.num.small', U.krw(p.high)),
            h('td.small.muted', C.unitLabel(o)),
            h('td', UI.conf(o.conf), ' ', UI.src(o.src), o.note ? h('div.tiny.muted', o.note) : null),
            h('td.actions', h('button.btn.sm', { type: 'button', title: 'Add to your vendor list', on: { click: () => { S().upsert('vendors', { id: U.uid('v-'), cat: c.id, name: o.en, status: 'idea', quote: Math.round(p.v * (o.unit === 'perGuest' ? 1 : 1)), notes: o.note || '', link: o.src && WP.DEFAULTS.sources[o.src[0]] ? WP.DEFAULTS.sources[o.src[0]].url : '' }); UI.toast('Added to your vendors'); } } }, 'Track')));
        }))))));
    });
    return wrap;
  }

  WP.pages.vendors = {
    render(view) {
      view.appendChild(UI.pageHead('Vendors & options', '업체 · 옵션 관리',
        'Your shortlist of studios, dress shops, photographers and more, with quotes and status. Mark a vendor “Booked” with its quote and the calculator can use the real number.',
        [h('button.btn.primary', { type: 'button', on: { click: () => S().upsert('vendors', { id: U.uid('v-'), cat: f.cat || 'studio', name: '', status: 'idea' }) } }, '+ Add vendor')]));
      const tilesEl = h('div', tiles());
      view.appendChild(tilesEl);
      const search = h('input', { type: 'search', placeholder: 'Search', value: f.q });
      const cfg = {
        collection: 'vendors', rows: filtered(),
        columns: [
          { key: 'cat', label: 'Category', type: 'select', options: catOptions, minWidth: '150px' },
          { key: 'name', label: 'Vendor / option', type: 'text', minWidth: '180px' },
          { key: 'status', label: 'Status', type: 'select', options: STATUS, minWidth: '130px' },
          { key: 'quote', label: 'Quote', type: 'money', num: true, sum: true, sumFmt: U.krw, minWidth: '110px' },
          { key: 'deposit', label: 'Deposit', type: 'money', num: true, sum: true, sumFmt: U.krw, minWidth: '100px' },
          { key: 'contact', label: 'Contact', type: 'text', minWidth: '130px', placeholder: 'phone / Kakao' },
          { key: 'link', label: 'Link', minWidth: '140px', render: (r, set) => { const i = UI.input('text', r.link, set, { placeholder: 'https://…' }); const a = r.link && /^https?:\/\//.test(r.link) ? h('a.small', { href: r.link, target: '_blank', rel: 'noopener' }, 'open ↗') : null; return h('span', { style: { display: 'flex', gap: '4px', alignItems: 'center' } }, i, a); } },
          { key: 'rating', label: '★', type: 'select', options: [{ value: '', label: '—' }, 1, 2, 3, 4, 5].map((x) => (typeof x === 'object' ? x : { value: String(x), label: '★'.repeat(x) })), width: '90px' },
          { key: 'notes', label: 'Notes', type: 'textarea', minWidth: '180px' },
        ],
        rowClass: (r) => (r.status === 'rejected' ? 'done' : ''),
        onChange: () => { U.clear(tilesEl).appendChild(tiles()); },
        empty: 'No vendors yet. Add one, or press “Track” in the catalog below.',
      };
      const table = UI.table(cfg);
      const refresh = () => { cfg.rows = filtered(); table.refresh(); };
      search.addEventListener('input', U.debounce(() => { f.q = search.value; refresh(); }, 150));
      view.appendChild(h('div.section',
        h('div.toolbar', search,
          UI.select([{ value: '', label: 'All categories' }].concat(catOptions()), f.cat, (v) => { f.cat = v; refresh(); }),
          UI.select([{ value: '', label: 'Any status' }].concat(STATUS), f.status, (v) => { f.status = v; refresh(); })),
        table));
      view.appendChild(h('div.section', UI.fold('vendor-catalog', 'Researched options & prices (Nov 2026)', h('div',
        h('p.small.ink2', { style: { marginTop: 0 } }, 'Every option the calculator offers, with its basis. “verified” = official price list or the Korea Consumer Agency’s 참가격 survey; “one source” = a single vendor page or article; “estimate” = blogs or inference. Re-check prices when you contact vendors; most change each season.'),
        catalogView()), { open: false })));
    },
  };
})();
