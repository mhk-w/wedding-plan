/* Trips & abroad: trips to Seoul, clocks for vendor hours, and researched notes on paperwork, visas, phones and money. */
(function () {
  const WP = window.WP, U = WP.util, UI = WP.ui, h = U.h;
  const S = () => WP.store;
  const WHO = [{ value: 'both', label: 'Both' }, { value: 'groom', label: 'Groom' }, { value: 'bride', label: 'Bride' }];
  const STATUS = [{ value: 'idea', label: 'Idea' }, { value: 'planned', label: 'Dates set' }, { value: 'booked', label: 'Booked ✓' }, { value: 'done', label: 'Done' }];

  function clocks() {
    const zones = [['Seoul', 'Asia/Seoul'], ['San Francisco', 'America/Los_Angeles'], ['Chicago', 'America/Chicago']];
    const el = h('div.tiles');
    const draw = () => {
      U.clear(el);
      const now = new Date();
      zones.forEach(([name, tz]) => {
        const t = now.toLocaleTimeString('en-US', { timeZone: tz, hour: '2-digit', minute: '2-digit' });
        const d = now.toLocaleDateString('en-US', { timeZone: tz, weekday: 'short', month: 'short', day: 'numeric' });
        el.appendChild(h('div.tile', h('div.label', name), h('div.value', t), h('div.sub', d)));
      });
      // vendor business hours 10:00–19:00 KST in each US zone
      const fmt = (tz, hKST) => { const base = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), hKST - 9, 0)); return base.toLocaleTimeString('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit' }); };
      el.appendChild(h('div.tile', h('div.label', 'Korean vendor hours (10:00–19:00 KST)'), h('div.value', { style: { fontSize: '1.05rem' } }, `${fmt('America/Los_Angeles', 10)}–${fmt('America/Los_Angeles', 19)} PT`), h('div.sub', `${fmt('America/Chicago', 10)}–${fmt('America/Chicago', 19)} CT, the previous evening`)));
    };
    draw();
    const t = setInterval(() => { if (!document.body.contains(el)) clearInterval(t); else draw(); }, 30000);
    return el;
  }

  function infoCards() {
    return h('div.grid.cols-2', WP.DEFAULTS.info.map((c) => UI.fold('info-' + c.id, h('span', h('strong', c.title), c.ko ? h('span.muted.small', { style: { marginLeft: '6px' } }, c.ko) : null),
      h('div.prose.small', c.lead ? h('p', { style: { marginTop: 0 } }, c.lead) : null,
        h('ul', c.items.map((it) => h('li', it.t, it.src ? [' ', UI.src(it.src)] : null, it.inferred ? h('span.badge.warn', { style: { marginLeft: '4px' } }, 'inferred') : null))),
        c.action ? h('div.note-box.info', c.action) : null), { open: false })));
  }

  WP.pages.abroad = {
    render(view) {
      const s = S().state.settings.v;
      view.appendChild(UI.pageHead('Trips & abroad', '해외 준비',
        `Planning from ${s.groomCity || 'San Francisco'} and ${s.brideCity || 'Chicago'}: trips to Seoul, time zones, and what to sort out for registration, visas, phones and money. Visa points are general; confirm with your international offices before booking.`,
        [h('button.btn.primary', { type: 'button', on: { click: () => S().upsert('trips', { id: U.uid('tr-'), who: 'both', purpose: '', status: 'idea' }) } }, '+ Add trip')]));
      view.appendChild(clocks());
      const trips = S().list('trips');
      const cost = U.sum(trips, (t) => t.cost);
      view.appendChild(h('div.section', UI.card('Trips to Seoul', h('div',
        h('p.small.ink2', { style: { marginTop: 0 } }, 'Each trip is another US re-entry: check travel signatures and visa stamps before booking. Typical round-trip economy fares (Kayak, Nov 2026): SFO–ICN about $700–1,200; ORD–ICN nonstop about $1,300–1,800 (Korean Air is the only nonstop), one-stop from about $800.'),
        UI.table({
          collection: 'trips', rows: trips, defaultSort: { key: 'depart', dir: 1 },
          columns: [
            { key: 'purpose', label: 'Purpose', type: 'text', minWidth: '200px' },
            { key: 'who', label: 'Who', type: 'select', options: WHO, width: '100px' },
            { key: 'depart', label: 'Leave US', type: 'date', width: '150px' },
            { key: 'return', label: 'Back in US', type: 'date', width: '150px' },
            { key: 'days', label: 'Days', num: true, get: (r) => (r.depart && r.return ? U.daysBetween(U.parseDate(r.depart), U.parseDate(r.return)) : ''), width: '60px' },
            { key: 'flights', label: 'Flights', type: 'text', minWidth: '140px', placeholder: 'e.g. KE24 / KE38' },
            { key: 'cost', label: 'Cost', type: 'money', num: true, sum: true, sumFmt: U.krw, minWidth: '110px' },
            { key: 'status', label: 'Status', type: 'select', options: STATUS, width: '110px' },
            { key: 'notes', label: 'To do on this trip', type: 'textarea', minWidth: '220px' },
          ],
          empty: 'No trips yet.',
        }),
        cost ? h('p.small.muted', 'Trip costs total ' + U.moneyText(cost) + '. The calculator’s Flights category is a separate estimate; type your real fares there as a quote once booked.') : null))));
      view.appendChild(h('div.section', h('h2', 'Paperwork, visas, phones & money'), infoCards()));
    },
  };
})();
