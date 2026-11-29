/* Honeymoon: pick a destination together (♥ votes), itinerary, bookings, packing list; linked to the budget. */
(function () {
  const WP = window.WP, U = WP.util, UI = WP.ui, C = WP.calc, h = U.h;
  const S = () => WP.store;
  const O = () => WP.OPT;

  const destFields = () => [
    { key: 'name', label: 'Destination', type: 'text' },
    { key: 'status', label: 'Status', type: 'select', options: O().hmStatus },
    { key: 'budget', label: 'Estimate (couple)', type: 'money' },
    { key: 'nights', label: 'Nights', type: 'number', min: '1' },
    { key: 'flight', label: 'Flight from Seoul', type: 'text', placeholder: 'e.g. ~7 h direct' },
    { key: 'season', label: 'Late November', type: 'text', placeholder: 'weather / season' },
    { key: 'groomLove', label: '♥ Groom', type: 'check' },
    { key: 'brideLove', label: '♥ Bride', type: 'check' },
    { key: 'notes', label: 'Notes', type: 'long' },
  ];
  const itinFields = () => [
    { key: 'place', label: 'Place', type: 'text', minWidth: '160px' },
    { key: 'day', label: 'Day', type: 'number', width: '70px', min: '1' },
    { key: 'date', label: 'Date', type: 'date', width: '150px' },
    { key: 'plan', label: 'Plan', type: 'text', minWidth: '240px' },
    { key: 'stay', label: 'Stay', type: 'text', minWidth: '150px' },
    { key: 'notes', label: 'Notes', type: 'long' },
  ];
  const bookFields = () => [
    { key: 'item', label: 'Booking', type: 'text', minWidth: '200px' },
    { key: 'type', label: 'Type', type: 'select', options: O().hmType, width: '120px' },
    { key: 'date', label: 'Date', type: 'date', width: '150px' },
    { key: 'cost', label: 'Cost', type: 'money', width: '130px', sum: true, sumFmt: U.krw },
    { key: 'status', label: 'Status', type: 'select', options: O().bookStatus, width: '120px' },
    { key: 'link', label: 'Link / ref', type: 'text', minWidth: '140px', hiddenByDefault: true },
    { key: 'notes', label: 'Notes', type: 'long' },
  ];

  function destCard(d, cfg) {
    const s = S().state.settings.v;
    const vote = (key, who) => h('button.chip', { type: 'button', style: d[key] ? { background: 'var(--c-pink-bg)', borderColor: 'transparent', color: 'var(--c-pink)' } : null, title: who + ' likes this',
      on: { click: (e) => { e.stopPropagation(); S().patch('hmDest', d.id, { [key]: !d[key] }); } } }, d[key] ? '♥' : '♡', ' ', who);
    return h('div.gcard.clickable' + (d.status === 'chosen' ? '.selected' : ''), { tabindex: '0', on: { click: () => UI.record(cfg, d), keydown: (e) => { if (e.key === 'Enter') UI.record(cfg, d); } } },
      h('div.g-title', h('span', { style: { flex: 1 } }, d.name || 'Untitled'), UI.pill(O().hmStatus, d.status)),
      h('div.g-big', d.budget ? U.krw(d.budget) : '—'),
      h('div.g-props', d.flight ? h('span', '✈️ ' + d.flight) : null, d.season ? h('span', '🌤 ' + d.season) : null, d.nights ? h('span', '🌙 ' + d.nights + ' nights') : null),
      h('div.g-foot', vote('groomLove', s.groomName || 'Groom'), vote('brideLove', s.brideName || 'Bride')));
  }

  WP.pages.honeymoon = {
    render(view) {
      const sel = C.resolve(S().selection());
      const r = C.compute(sel, S().overrides());
      const hmItem = r.items.find((i) => i.cat.id === 'honeymoon');
      const hmOpt = hmItem && hmItem.lines[0] ? hmItem.lines[0].opt : null;
      const dests = S().list('hmDest');
      const books = S().list('hmBook');
      const days = S().list('hmItin');
      const booked = U.sum(books.filter((b) => b.status !== 'todo'), (b) => b.cost);
      const itemized = U.sum(books, (b) => b.cost);
      const chosen = dests.find((d) => d.status === 'chosen');
      const dCfg = { collection: 'hmDest', fields: destFields(), rows: dests };
      const iCfg = { collection: 'hmItin', fields: itinFields(), titleKey: 'place', rows: days, defaultSort: { key: 'day', dir: 1 }, newRecord: () => ({ id: U.uid('hi-'), day: days.length + 1, place: '' }) };
      const bCfg = { collection: 'hmBook', fields: bookFields(), titleKey: 'item', rows: books, defaultSort: { key: 'date', dir: 1 }, newRecord: () => ({ id: U.uid('hb-'), item: '', type: 'hotel', status: 'todo' }) };

      view.appendChild(UI.pageHead('🌴', 'Honeymoon', '신혼여행', 'Choose together, then plan the days and bookings.'));
      view.appendChild(UI.kpis([
        { label: 'In the budget', value: hmItem ? U.krw(hmItem.amount) : '—', sub: hmOpt ? hmOpt.en : '' },
        { label: 'Itemized bookings', value: U.krw(itemized), sub: 'booked ' + U.krw(booked) },
        { label: 'Destination', value: chosen ? chosen.name : 'Not chosen', accent: !!chosen },
        { label: 'Days planned', value: String(days.length) },
      ]));
      if (itemized > 0 && hmOpt && Math.abs(itemized - hmItem.amount) > 1) {
        view.appendChild(h('div', { style: { marginTop: '10px' } }, UI.callout('🔗', h('span', `Bookings add up to ${U.krw(itemized)}. `, h('a', { href: '#', on: { click: (e) => { e.preventDefault(); S().setKV('overrides', 'price:' + hmOpt.id, itemized); UI.toast('Budget updated'); } } }, 'Use this in the budget')), 'info')));
      }
      view.appendChild(UI.block('Where to go', h('div.gallery', dests.map((d) => destCard(d, dCfg)),
        h('button.gcard.clickable', { type: 'button', style: { alignItems: 'center', justifyContent: 'center', color: 'var(--muted)', minHeight: '150px', borderStyle: 'dashed' }, on: { click: () => { const d = S().upsert('hmDest', { id: U.uid('hd-'), name: '', status: 'idea' }); UI.record(dCfg, d); } } }, '＋ Add destination')),
        { count: dests.length, actions: [h('span.tiny.muted', 'Costs: 2026 survey averages; Bali ~600–700만, Hawaii ~1,000만, Maldives/Europe 1,000만+')] }));
      view.appendChild(UI.block('Itinerary', UI.grid(iCfg), { count: days.length }));
      view.appendChild(UI.block('Bookings', UI.grid(bCfg), { count: books.length }));
      view.appendChild(UI.block('Packing & documents', h('div.card', UI.checklist({ list: 'hm-pack', placeholder: 'Item' }))));
    },
  };
})();
