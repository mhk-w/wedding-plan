/* Honeymoon: interactive map (route + hotels, food, spas, outlets, sights), route & days, flights on points,
   points balances (AMEX → Flying Blue, Chase UR → Hyatt), cash budget in €/CHF/$/₩, destinations, packing. */
(function () {
  const WP = window.WP, U = WP.util, UI = WP.ui, C = WP.calc, h = U.h;
  const S = () => WP.store;
  const O = () => WP.OPT;
  const o = (value, label, color) => ({ value, label, color });

  const CATS = [o('city', 'Stop', 'red'), o('hotel', 'Hotel', 'purple'), o('food', 'Food', 'orange'), o('spa', 'Spa', 'green'), o('outlet', 'Outlet', 'pink'), o('sight', 'Sight', 'blue')];
  const CAT_ICON = { city: '📍', hotel: '🏨', food: '🍝', spa: '♨️', outlet: '🛍️', sight: '🏔️' };
  const CAT_COLOR = { city: 'var(--s8)', hotel: 'var(--s7)', food: 'var(--s2)', spa: 'var(--s3)', outlet: 'var(--s5)', sight: 'var(--s1)' };
  const PSTATUS = [o('idea', 'Idea', 'gray'), o('shortlist', 'Shortlist', 'yellow'), o('booked', 'Booked', 'green'), o('done', 'Done', 'blue')];
  const PROGRAMS = [o('none', 'Cash', 'gray'), o('hyatt', 'Hyatt points', 'purple'), o('flyingblue', 'Flying Blue (AMEX)', 'blue'), o('virgin', 'Virgin (AMEX)', 'red')];
  const CURS = [o('EUR', '€', 'blue'), o('CHF', 'CHF', 'red'), o('USD', '$', 'green'), o('KRW', '₩', 'gray')];
  const CABINS = [o('business', 'Business', 'purple'), o('premium', 'Premium economy', 'blue'), o('economy', 'Economy', 'gray'), o('train', 'Train', 'green'), o('car', 'Car', 'yellow')];
  WP.HM = { CATS, PROGRAMS };

  const placeFields = () => [
    { key: 'name', label: 'Name', type: 'text', minWidth: '200px' },
    { key: 'cat', label: 'Type', type: 'select', options: CATS, width: '110px' },
    { key: 'city', label: 'City', type: 'text', width: '130px' },
    { key: 'pick', label: 'In plan', type: 'check', width: '72px', title: 'Counted in the route and budget' },
    { key: 'status', label: 'Status', type: 'select', options: PSTATUS, width: '120px' },
    { key: 'order', label: 'Stop #', type: 'number', width: '80px', title: 'Order of the stop on the route (stops only)' },
    { key: 'nights', label: 'Nights', type: 'number', width: '80px', min: '0' },
    { key: 'cost', label: 'Cost', type: 'number', width: '100px', title: 'Per night for hotels; total otherwise' },
    { key: 'cur', label: 'Cur.', type: 'select', options: CURS, width: '80px', dflt: 'EUR' },
    { key: 'points', label: 'Points', type: 'number', width: '100px', title: 'Per night for hotels' },
    { key: 'program', label: 'Paid with', type: 'select', options: PROGRAMS, width: '140px' },
    { key: 'dish', label: 'Must try / note', type: 'text', minWidth: '160px', hiddenByDefault: true },
    { key: 'lat', label: 'Lat', type: 'number', width: '90px', hiddenByDefault: true },
    { key: 'lon', label: 'Lon', type: 'number', width: '90px', hiddenByDefault: true },
    { key: 'link', label: 'Link', type: 'text', minWidth: '140px', hiddenByDefault: true },
    { key: 'notes', label: 'Notes', type: 'long' },
  ];
  const flightFields = () => [
    { key: 'item', label: 'Leg', type: 'text', minWidth: '180px', placeholder: 'ICN → CDG' },
    { key: 'date', label: 'Date', type: 'date', width: '150px' },
    { key: 'cabin', label: 'Cabin', type: 'select', options: CABINS, width: '140px' },
    { key: 'program', label: 'Paid with', type: 'select', options: PROGRAMS, width: '150px' },
    { key: 'points', label: 'Points / person', type: 'number', width: '120px' },
    { key: 'people', label: 'People', type: 'number', width: '80px', min: '1' },
    { key: 'cash', label: 'Taxes / cash', type: 'number', width: '110px', title: 'Total for everyone' },
    { key: 'cur', label: 'Cur.', type: 'select', options: CURS, width: '80px', dflt: 'EUR' },
    { key: 'status', label: 'Status', type: 'select', options: O().bookStatus, width: '110px' },
    { key: 'link', label: 'Ref / link', type: 'text', minWidth: '140px', hiddenByDefault: true },
    { key: 'notes', label: 'Notes', type: 'long' },
  ];
  const placeCfg = (rows) => ({ collection: 'hmPlaces', fields: placeFields(), rows, newRecord: () => ({ id: U.uid('hp-'), name: '', cat: 'food', status: 'idea', cur: 'EUR', program: 'none' }) });
  const flightCfg = (rows) => ({ collection: 'hmBook', fields: flightFields(), titleKey: 'item', rows, defaultSort: { key: 'date', dir: 1 }, newRecord: () => ({ id: U.uid('hb-'), item: '', type: 'flight', cabin: 'business', program: 'flyingblue', people: 2, cur: 'EUR', status: 'todo' }) });

  /* ---------- derived numbers ---------- */
  const prep = (k, d) => S().kv('prep', 'hm.' + k, d);
  function startDate() { const s = prep('start', ''); if (s) return U.parseDate(s); const w = U.parseDate(S().setting('weddingDate')); return w ? U.addDays(w, 1) : U.today(); }
  function stops() { return S().list('hmPlaces').filter((p) => p.cat === 'city' && p.pick !== false).sort((a, b) => U.num(a.order, 99) - U.num(b.order, 99)); }
  function route() {
    let d = startDate();
    return stops().map((s) => { const from = d; const n = U.num(s.nights, 0); d = U.addDays(d, n); const hotel = S().list('hmPlaces').find((p) => p.cat === 'hotel' && p.pick && (p.city || '').toLowerCase() === (s.city || s.name || '').toLowerCase()); return { s, from, to: d, n, hotel }; });
  }
  function totals() {
    const places = S().list('hmPlaces'), flights = S().list('hmBook').filter((b) => (b.type || 'flight') === 'flight');
    const t = { flights: 0, hotels: 0, transport: 0, food: 0, spa: 0, outlet: 0, sight: 0, amexPts: 0, hyattPts: 0 };
    flights.forEach((f) => { t.flights += U.toKRW(f.cash, f.cur || 'EUR'); if (f.program === 'flyingblue' || f.program === 'virgin') t.amexPts += U.num(f.points) * U.num(f.people, 2); if (f.program === 'none') t.flights += 0; });
    places.forEach((p) => {
      if (!p.pick) return;
      const n = U.num(p.nights, p.cat === 'hotel' ? 1 : 0);
      if (p.cat === 'hotel') { if (p.program === 'hyatt') t.hyattPts += U.num(p.points) * n; else t.hotels += U.toKRW(p.cost, p.cur || 'EUR') * Math.max(1, n); }
      else if (p.cat === 'city') t.transport += U.toKRW(p.cost, p.cur || 'EUR');
      else if (t[p.cat] != null) t[p.cat] += U.toKRW(p.cost, p.cur || 'EUR');
    });
    t.cash = t.flights + t.hotels + t.transport + t.food + t.spa + t.outlet + t.sight;
    t.nights = U.sum(stops(), (s) => U.num(s.nights, 0));
    return t;
  }
  WP.honeymoonTotals = totals;

  /* ---------- Leaflet (loaded on demand) ---------- */
  let leafletP = null;
  function loadLeaflet() {
    if (window.L) return Promise.resolve(window.L);
    if (leafletP) return leafletP;
    leafletP = new Promise((res, rej) => {
      document.head.appendChild(h('link', { rel: 'stylesheet', href: 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css' }));
      const sc = h('script', { src: 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js' });
      sc.onload = () => res(window.L); sc.onerror = () => rej(new Error('Map library failed to load'));
      document.head.appendChild(sc);
    });
    return leafletP;
  }
  let mapView = null; // remembered centre/zoom across re-renders
  const hidden = new Set();
  let addMode = false;

  function mapBlock() {
    const el = h('div.hm-map', { role: 'region', 'aria-label': 'Honeymoon map' }, h('div.empty', 'Loading map…'));
    const side = h('div.hm-side');
    const chips = h('div.chips', { style: { marginBottom: '8px' } }, CATS.map((c) => {
      const on = !hidden.has(c.value);
      const b = h('button.chip', { type: 'button', 'aria-pressed': String(on), style: on ? null : { opacity: .45 } }, h('span.swatch', { style: { background: CAT_COLOR[c.value] } }), CAT_ICON[c.value] + ' ' + ({ city: 'Stops', hotel: 'Hotels', food: 'Food', spa: 'Spas', outlet: 'Outlets', sight: 'Sights' }[c.value]));
      b.addEventListener('click', () => { if (hidden.has(c.value)) hidden.delete(c.value); else hidden.add(c.value); WP.render(); });
      return b;
    }));
    const search = h('input.search', { type: 'search', placeholder: 'Find a place to add (e.g. “Buca Mario Florence”)', style: { width: '320px', maxWidth: '100%' } });
    const addBtn = h('button.btn.sm' + (addMode ? '.primary' : ''), { type: 'button', on: { click: () => { addMode = !addMode; WP.render(); } } }, addMode ? 'Click the map to drop a pin…' : '📍 Add by clicking the map');
    search.addEventListener('keydown', async (e) => {
      if (e.key !== 'Enter' || !search.value.trim()) return;
      try {
        const res = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&q=' + encodeURIComponent(search.value.trim()), { headers: { Accept: 'application/json' } });
        const j = await res.json();
        if (!j.length) return UI.toast('Not found; try adding the city name', { err: true });
        const rec = S().upsert('hmPlaces', { id: U.uid('hp-'), name: search.value.trim(), cat: 'food', status: 'idea', cur: 'EUR', program: 'none', lat: +(+j[0].lat).toFixed(5), lon: +(+j[0].lon).toFixed(5), city: (j[0].display_name || '').split(',').slice(-4, -3)[0] || '' }, { silent: true });
        mapView = { center: [rec.lat, rec.lon], zoom: 14 };
        UI.record(placeCfg([]), rec);
      } catch (err) { UI.toast('Search failed', { err: true }); }
    });

    // itinerary: stops in order, with that stop's days underneath; flights at the start and end
    const r = route();
    const days = S().list('hmItin').slice().sort((a, b) => (a.date < b.date ? -1 : 1));
    const flights = S().list('hmBook').filter((b) => (b.type || 'flight') === 'flight').sort((a, b) => (a.date < b.date ? -1 : 1));
    const flightRow = (f) => h('div.hm-flight', h('span', '✈️'), h('span', { style: { flex: 1, minWidth: 0 } }, h('div', { style: { fontWeight: 600, fontSize: '.86rem' } }, f.item), h('div.tiny.muted', `${f.date ? U.fmtDate(f.date, { month: 'short', day: 'numeric' }) + ' · ' : ''}${UI.pill ? (CABINS.find((c) => c.value === f.cabin) || {}).label || '' : ''}${f.points ? ' · ' + U.num(f.points).toLocaleString() + ' mi × ' + U.num(f.people, 2) : ''}`)));
    const firstDay = r.length ? U.iso(r[0].from) : '';
    U.append(side, [
      h('div', { style: { display: 'flex', alignItems: 'baseline', gap: '8px', marginBottom: '8px' } }, h('div', { style: { fontWeight: 700 } }, 'Itinerary'), h('span.tiny.muted', `${U.sum(r, (x) => x.n)} nights · ${r.length ? U.fmtDate(r[0].from, { month: 'short', day: 'numeric' }) + ' – ' + U.fmtDate(r[r.length - 1].to, { month: 'short', day: 'numeric' }) : ''}`)),
      flights.filter((f) => !firstDay || f.date <= firstDay).map(flightRow),
      r.length ? h('div.stack', { style: { gap: '6px' } }, r.map((x, i) => {
        const inStop = days.filter((d) => d.date >= U.iso(x.from) && d.date < U.iso(x.to));
        return h('div.hm-stopwrap',
          h('button.hm-stop', { type: 'button', on: { click: () => focus(x.s) } },
            h('span.hm-num', String(i + 1)),
            h('span', { style: { minWidth: 0, flex: 1, textAlign: 'left' } }, h('div', { style: { fontWeight: 650 } }, x.s.name), h('div.tiny.muted', `${U.fmtDate(x.from, { month: 'short', day: 'numeric' })}${x.n ? ' – ' + U.fmtDate(x.to, { month: 'short', day: 'numeric' }) + ' · ' + x.n + ' night' + (x.n > 1 ? 's' : '') : ''}`), x.hotel ? h('div.tiny', '🏨 ' + x.hotel.name) : null),
            h('span.hm-reorder', h('span', { title: 'Move up', on: { click: (e) => { e.stopPropagation(); move(x.s, -1); } } }, '▲'), h('span', { title: 'Move down', on: { click: (e) => { e.stopPropagation(); move(x.s, 1); } } }, '▼'))),
          inStop.length ? h('div.hm-days', inStop.map((d) => h('div.hm-day', { tabindex: '0', on: { click: () => UI.record(dayCfg(), d) } }, h('span.hm-date', U.fmtDate(d.date, { month: 'short', day: 'numeric' })), h('span', d.plan || d.place, d.food ? h('span.muted', ' · 🍽 ' + d.food) : null)))) : null);
      })) : h('div.muted.small', 'Add stops (type “Stop”) to draw the route.'),
      flights.filter((f) => firstDay && f.date > firstDay).map(flightRow),
      optionalStops(),
      h('div.divider'),
      budgetMini(),
    ]);

    let map = null;
    const markers = {};
    function focus(p) { if (map && p.lat != null) { map.flyTo([p.lat, p.lon], Math.max(map.getZoom(), 12)); markers[p.id] && markers[p.id].openPopup(); } }
    function move(stop, dir) {
      const list = stops();
      const i = list.findIndex((x) => x.id === stop.id), j = i + dir;
      if (j < 0 || j >= list.length) return;
      list.forEach((x, k) => { if (U.num(x.order, 99) !== k + 1) S().patch('hmPlaces', x.id, { order: k + 1 }, { silent: true }); });
      S().patch('hmPlaces', list[i].id, { order: j + 1 }, { silent: true });
      S().patch('hmPlaces', list[j].id, { order: i + 1 });
    }

    loadLeaflet().then((L) => {
      U.clear(el);
      map = L.map(el, { zoomControl: true, scrollWheelZoom: true });
      const esri = (path, attr) => L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/' + path + '/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16, attribution: attr || 'Tiles © Esri' });
      const layers = {
        'Light grey': L.layerGroup([esri('Canvas/World_Light_Gray_Base', 'Tiles © Esri — Esri, HERE, Garmin, © OpenStreetMap'), esri('Canvas/World_Light_Gray_Reference', '')]),
        'Dark grey': L.layerGroup([esri('Canvas/World_Dark_Gray_Base', 'Tiles © Esri — Esri, HERE, Garmin, © OpenStreetMap'), esri('Canvas/World_Dark_Gray_Reference', '')]),
        'OpenStreetMap': L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap contributors' }),
        'OSM Humanitarian': L.tileLayer('https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap contributors, tiles HOT / OSM France' }),
        'Streets (Esri)': esri('World_Street_Map'),
        'Terrain': L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', { maxZoom: 17, attribution: '© OpenStreetMap, SRTM · © OpenTopoMap (CC-BY-SA)' }),
        'Satellite': L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, attribution: 'Imagery © Esri' }),
      };
      const pick = S().prefs().hmLayer && layers[S().prefs().hmLayer] ? S().prefs().hmLayer : 'Light grey';
      layers[pick].addTo(map);
      L.control.layers(layers, null, { position: 'topright' }).addTo(map);
      map.on('baselayerchange', (e) => { S().prefs().hmLayer = e.name; U.lsSet('wp.prefs.v1', S().prefs()); });
      const pts = S().list('hmPlaces').filter((p) => p.lat != null && p.lon != null && p.lat !== '' && !hidden.has(p.cat));
      // route line through the stops in order
      const rl = route().map((x) => x.s).filter((s) => s.lat != null);
      if (rl.length > 1) L.polyline(rl.map((s) => [s.lat, s.lon]), { color: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#a03f59', weight: 3, dashArray: '6 6', opacity: .9 }).addTo(map);
      const stopNo = new Map(route().map((x, i) => [x.s.id, i + 1]));
      pts.forEach((p) => {
        const isStop = p.cat === 'city';
        const html = isStop && stopNo.has(p.id) ? `<div class="mk stop">${stopNo.get(p.id)}</div>` : `<div class="mk ${p.pick ? 'on' : ''}" style="--mk:${CAT_COLOR[p.cat] || 'var(--s1)'}">${CAT_ICON[p.cat] || '•'}</div>`;
        const icon = L.divIcon({ html, className: 'mk-wrap', iconSize: isStop ? [28, 28] : [26, 26], iconAnchor: isStop ? [14, 14] : [13, 13], popupAnchor: [0, -12] });
        const m = L.marker([p.lat, p.lon], { icon, title: p.name, keyboard: true }).addTo(map);
        m.bindPopup(() => popup(p), { maxWidth: 280 });
        markers[p.id] = m;
      });
      if (mapView) map.setView(mapView.center, mapView.zoom);
      else if (rl.length > 1) map.fitBounds(L.latLngBounds(rl.map((p) => [p.lat, p.lon])).pad(0.12));
      else if (pts.length) map.fitBounds(L.latLngBounds(pts.map((p) => [p.lat, p.lon])).pad(0.15));
      else map.setView([46.3, 9.5], 6);
      map.on('moveend', () => { mapView = { center: map.getCenter(), zoom: map.getZoom() }; });
      map.on('click', (e) => {
        if (!addMode) return;
        addMode = false;
        const rec = S().upsert('hmPlaces', { id: U.uid('hp-'), name: '', cat: 'sight', status: 'idea', cur: 'EUR', program: 'none', lat: +e.latlng.lat.toFixed(5), lon: +e.latlng.lng.toFixed(5) }, { silent: true });
        UI.record(placeCfg([]), rec);
      });
      setTimeout(() => map.invalidateSize(), 50);
    }, (err) => { U.clear(el).appendChild(UI.empty(err.message)); });

    return h('div',
      h('div.toolbar', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center', marginBottom: '8px' } }, search, addBtn, h('span.spacer'), h('button.btn.ghost.sm', { type: 'button', on: { click: () => { mapView = null; WP.render(); } } }, 'Fit all')),
      chips,
      h('div.hm-layout', el, side));
  }

  /* towns along the way that are not in the plan yet: one click adds them (1 night by default) */
  function optionalStops() {
    const opt = S().list('hmPlaces').filter((p) => p.cat === 'city' && p.pick === false).sort((a, b) => U.num(a.order, 99) - U.num(b.order, 99));
    if (!opt.length) return null;
    return h('div', { style: { marginTop: '10px' } },
      h('div.small', { style: { fontWeight: 650, margin: '4px 0 6px' } }, 'Add a stop along the way'),
      h('div.stack', { style: { gap: '4px' } }, opt.map((p) => h('div.hm-opt',
        h('div', { style: { minWidth: 0, flex: 1 } }, h('div', { style: { fontWeight: 600, fontSize: '.85rem' } }, p.name), p.dish ? h('div.tiny.muted', { style: { lineHeight: 1.3 } }, p.dish) : null),
        h('button.btn.sm', { type: 'button', title: 'Add to the route', on: { click: () => { S().patch('hmPlaces', p.id, { pick: true, nights: U.num(p.nights, 1) || 1 }); UI.toast(p.name + ' added · dates after it shift by ' + (U.num(p.nights, 1) || 1) + ' night(s)'); } } }, '＋')))));
  }

  function popup(p) {
    const n = U.num(p.nights, 0);
    const lines = [];
    if (p.cat === 'hotel') lines.push(p.program === 'hyatt' ? `${U.num(p.points).toLocaleString()} Hyatt pts/night` : p.cost ? `${U.fmtCur(p.cost, p.cur || 'EUR')}/night` : '');
    else if (p.cost) lines.push(U.fmtCur(p.cost, p.cur || 'EUR') + (p.cat === 'city' ? ' to get here' : ''));
    if (n) lines.push(n + ' night' + (n > 1 ? 's' : ''));
    return h('div.mk-pop',
      h('div', { style: { display: 'flex', gap: '6px', alignItems: 'center', marginBottom: '4px' } }, UI.pill(CATS, p.cat), UI.pill(PSTATUS, p.status || 'idea'), p.pick ? UI.tag('in plan', 'green') : null),
      h('div', { style: { fontWeight: 700, fontSize: '.95rem' } }, p.name || 'Untitled'),
      p.city ? h('div.tiny.muted', p.city) : null,
      lines.filter(Boolean).length ? h('div.small', lines.filter(Boolean).join(' · ')) : null,
      p.dish ? h('div.small', '⭐ ' + p.dish) : null,
      p.notes ? h('div.tiny.muted', { style: { marginTop: '4px', whiteSpace: 'pre-line' } }, String(p.notes).slice(0, 180)) : null,
      h('div', { style: { display: 'flex', gap: '6px', marginTop: '8px' } },
        h('button.btn.sm', { type: 'button', on: { click: () => UI.record(placeCfg([]), p) } }, 'Edit'),
        h('button.btn.sm' + (p.pick ? '' : '.primary'), { type: 'button', on: { click: () => S().patch('hmPlaces', p.id, { pick: !p.pick }) } }, p.pick ? 'Remove from plan' : 'Add to plan'),
        p.link ? h('a.btn.ghost.sm', { href: p.link, target: '_blank', rel: 'noopener' }, '↗') : null));
  }

  function budgetMini() {
    const t = totals();
    const rows = [['✈️ Flight taxes', t.flights], ['🏨 Hotels (cash)', t.hotels], ['🚆 Trains / car', t.transport], ['🍝 Food', t.food], ['♨️ Spas', t.spa], ['🛍️ Shopping', t.outlet], ['🏔️ Sights', t.sight]].filter((x) => x[1] > 0);
    return h('div',
      h('div.small', { style: { fontWeight: 650 } }, 'Cash budget'),
      h('div', { style: { margin: '2px 0 6px' } }, U.money2(t.cash, { cls: 'left' })),
      budgetLink(),
      rows.map(([l, v]) => h('div.sum-row', h('span.muted', l), h('span.v', U.krw(v)))),
      h('div.divider'),
      pointsMeter('AMEX → Flying Blue', t.amexPts, U.num(prep('amex', 200000)), U.num(prep('ur', 0)), 'var(--s1)'),
      pointsMeter('Chase UR → Hyatt', t.hyattPts, U.num(prep('hyatt', 0)) + U.num(prep('ur', 0)), 0, 'var(--s7)'));
  }
  /** what the Budget counts for the honeymoon (kept apart from the wedding), with a one-click link to this plan */
  function budgetLink() {
    const r = WP.calc.compute(S().selection(), S().overrides());
    const hm = r.items.find((i) => i.cat.id === 'honeymoon');
    const l = hm && hm.lines[0];
    if (l && l.opt.fromPlan && !l.quoted && !hm.skipped) return h('div.tiny.muted', { style: { marginBottom: '6px' } }, '✓ The Budget counts this, separate from the wedding');
    const why = !hm || hm.skipped ? 'left out' : !l ? 'nothing picked' : l.quoted ? 'your number' : l.opt.en;
    return h('div.tiny.muted', { style: { marginBottom: '6px' } }, `Budget counts ${U.krw(hm ? hm.wouldBe : 0)} (${why}) · `,
      h('a', { href: '#', on: { click: (e) => { e.preventDefault(); S().setKV('selection', 'skip:honeymoon', undefined, { silent: true }); S().setSel('cat:honeymoon', 'hm-plan'); UI.toast('The Budget now follows this plan'); } } }, 'Use this total'));
  }
  function pointsMeter(label, need, have, backup, color) {
    const pct = need ? Math.min(100, 100 * have / need) : 100;
    return h('div', { style: { marginTop: '8px' } },
      h('div.sum-row', h('span.small', label), h('span.v', `${Math.round(need).toLocaleString()} needed`)),
      h('div.meter', { style: { marginTop: '2px' } }, h('div', { style: { width: pct + '%', background: need > have ? 'var(--s8)' : color } })),
      h('div.tiny.muted', need > have ? `Short by ${Math.round(need - have).toLocaleString()}` : `${Math.round(have - need).toLocaleString()} to spare`));
  }

  const dayCfg = () => ({ collection: 'hmItin', fields: [
    { key: 'place', label: 'Where', type: 'text', minWidth: '140px' },
    { key: 'date', label: 'Date', type: 'date', width: '150px' },
    { key: 'plan', label: 'Plan', type: 'text', minWidth: '260px' },
    { key: 'food', label: 'Eat', type: 'text', minWidth: '160px' },
    { key: 'stay', label: 'Stay', type: 'text', minWidth: '140px' },
    { key: 'notes', label: 'Notes', type: 'long' },
  ], titleKey: 'place' });

  /* ---------- views ---------- */
  function routeView() {
    const r = route();
    const iCfg = { collection: 'hmItin', fields: [
      { key: 'place', label: 'Where', type: 'text', minWidth: '140px' },
      { key: 'date', label: 'Date', type: 'date', width: '150px' },
      { key: 'plan', label: 'Plan', type: 'text', minWidth: '260px' },
      { key: 'food', label: 'Eat', type: 'text', minWidth: '160px' },
      { key: 'stay', label: 'Stay', type: 'text', minWidth: '140px' },
      { key: 'notes', label: 'Notes', type: 'long' },
    ], titleKey: 'place', rows: S().list('hmItin'), defaultSort: { key: 'date', dir: 1 }, newRecord: () => ({ id: U.uid('hi-'), place: '', date: U.iso(startDate()) }) };
    return h('div.stack', { style: { gap: 'var(--gap)' } },
      h('div.card', UI.props([
        ['Leave Seoul', UI.input('date', U.iso(startDate()), (v) => S().setKV('prep', 'hm.start', v))],
        ['Nights in Europe', h('span', String(U.sum(r, (x) => x.n)))],
        ['Back home', h('span', r.length ? U.fmtDate(r[r.length - 1].to, { weekday: 'short', month: 'short', day: 'numeric' }) : '—')],
      ])),
      UI.block('Stops', h('div.grid-wrap', h('table.grid',
        h('thead', h('tr', h('th', '#'), h('th', 'Stop'), h('th', 'Dates'), h('th.num', 'Nights'), h('th', 'Hotel'), h('th', 'Getting there'))),
        h('tbody', r.length ? r.map((x, i) => h('tr', h('td.rownum', String(i + 1)), h('td', h('a', { href: '#', on: { click: (e) => { e.preventDefault(); UI.record(placeCfg([]), x.s); } } }, x.s.name)), h('td.small', `${U.fmtDate(x.from, { month: 'short', day: 'numeric' })} – ${U.fmtDate(x.to, { month: 'short', day: 'numeric' })}`), h('td.num', String(x.n)), h('td.small', x.hotel ? x.hotel.name : h('span.muted', 'pick a hotel in Places')), h('td.small.muted', x.s.dish || (x.s.cost ? U.fmtCur(x.s.cost, x.s.cur) : ''))))
          : h('tr', h('td', { colspan: 6 }, UI.empty('No stops yet.'))))))),
      UI.block('Day by day', UI.grid(iCfg)));
  }

  function flightsView() {
    const flights = S().list('hmBook').filter((b) => (b.type || 'flight') === 'flight');
    const t = totals();
    const set = (k) => (v) => S().setKV('prep', 'hm.' + k, v);
    return h('div.stack', { style: { gap: 'var(--gap)' } },
      h('div.cols.cols-2',
        UI.card('Points balances', UI.props([
          ['AMEX Membership Rewards', UI.input('number', prep('amex', 200000), set('amex'), { step: '1000' })],
          ['Chase Ultimate Rewards', UI.input('number', prep('ur', ''), set('ur'), { step: '1000', placeholder: 'balance' })],
          ['World of Hyatt', UI.input('number', prep('hyatt', ''), set('hyatt'), { step: '1000', placeholder: 'already in Hyatt' })],
        ])),
        UI.card('Needed for this plan', h('div', pointsMeter('Flights (AMEX → Flying Blue / Virgin)', t.amexPts, U.num(prep('amex', 200000)), 0, 'var(--s1)'), pointsMeter('Hotels (UR → Hyatt)', t.hyattPts, U.num(prep('hyatt', 0)) + U.num(prep('ur', 0)), 0, 'var(--s7)'),
          h('div.tiny.muted', { style: { marginTop: '8px' } }, 'AMEX and Chase both transfer 1:1 to Flying Blue; Chase transfers 1:1 to Hyatt. Transfer only when the award seat is in front of you.')))),
      (WP.DEFAULTS.hmTips || []).length ? h('div.callouts', WP.DEFAULTS.hmTips.map((x) => UI.callout(x.icon || '💡', h('span', h('b', x.title), ' ', x.short || ''), x.kind || 'info', x.text ? h('span', x.text, ' ', UI.src(x.src)) : null))) : null,
      UI.block('Flights & legs', UI.grid(flightCfg(flights)), { count: flights.length }));
  }

  function placesView() {
    const all = S().list('hmPlaces');
    const cfg = Object.assign(placeCfg(all), { groupBy: (r) => r.cat || 'sight', groupOrder: (keys) => CATS.map((c) => c.value).filter((k) => keys.includes(k)), groupLabel: (k) => h('span', CAT_ICON[k] + ' ', UI.pill(CATS, k)), rowClass: (r) => (r.pick ? '' : 'done') });
    const picker = UI.columnPicker('hmPlaceCols', placeFields(), (hid) => { cfg.hidden = hid; grid.refresh(); });
    cfg.hidden = picker.hidden;
    const grid = UI.grid(cfg);
    return h('div', h('div.toolbar', { style: { display: 'flex', justifyContent: 'flex-end', marginBottom: '6px' } }, picker.btn), grid, h('div.tiny.muted', { style: { marginTop: '6px' } }, 'Greyed rows are ideas not yet in the plan. Tick “In plan” to count them in the route and budget.'));
  }

  function destView() {
    const s = S().state.settings.v;
    const dests = S().list('hmDest');
    const dCfg = { collection: 'hmDest', fields: [
      { key: 'name', label: 'Destination', type: 'text' }, { key: 'status', label: 'Status', type: 'select', options: O().hmStatus },
      { key: 'budget', label: 'Estimate (couple)', type: 'money' }, { key: 'nights', label: 'Nights', type: 'number' },
      { key: 'flight', label: 'Flight from Seoul', type: 'text' }, { key: 'season', label: 'Late November', type: 'text' },
      { key: 'groomLove', label: '♥ Groom', type: 'check' }, { key: 'brideLove', label: '♥ Bride', type: 'check' }, { key: 'notes', label: 'Notes', type: 'long' }], rows: dests };
    const vote = (d, key, who) => h('button.chip', { type: 'button', style: d[key] ? { background: 'var(--c-pink-bg)', borderColor: 'transparent', color: 'var(--c-pink)' } : null, on: { click: (e) => { e.stopPropagation(); S().patch('hmDest', d.id, { [key]: !d[key] }); } } }, d[key] ? '♥' : '♡', ' ', who);
    return h('div.gallery', dests.map((d) => h('div.gcard.clickable' + (d.status === 'chosen' ? '.selected' : ''), { on: { click: () => UI.record(dCfg, d) } },
      h('div.g-title', h('span', { style: { flex: 1 } }, d.name), UI.pill(O().hmStatus, d.status)),
      h('div.g-big', d.budget ? U.krw(d.budget) : '—'),
      h('div.g-props', d.flight ? h('span', '✈️ ' + d.flight) : null, d.season ? h('span', '🌤 ' + d.season) : null),
      h('div.g-foot', vote(d, 'groomLove', s.groomName || 'Groom'), vote(d, 'brideLove', s.brideName || 'Bride')))));
  }

  WP.pages.honeymoon = {
    render(view) {
      const t = totals();
      const sel = C.resolve(S().selection());
      const r = C.compute(sel, S().overrides());
      const hmItem = r.items.find((i) => i.cat.id === 'honeymoon');
      const hmOpt = hmItem && hmItem.lines[0] ? hmItem.lines[0].opt : null;
      const rt = route();
      view.appendChild(UI.pageHead('🌴', 'Honeymoon', '신혼여행', 'Italy & Switzerland: route, hotels on Hyatt points, flights on Flying Blue, food, spas and outlets.'));
      view.appendChild(h('div.kcards', { style: { gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))' } },
        h('div.kcard', h('div.k-label', 'Route'), h('div.k-value', `${t.nights} nights`), h('div.k-sub', { title: rt.map((x) => x.s.name).join(' → ') }, rt.map((x) => x.s.name.split(' ')[0]).join(' → '))),
        h('div.kcard', h('div.k-label', 'Cash budget'), h('div.k-value', U.krw(t.cash)), h('div.k-sub', U.showUSD() ? U.usd(t.cash) + ' · €' + Math.round(t.cash / U.rate('EUR')).toLocaleString() : '')),
        h('div.kcard', h('div.k-label', 'Flying Blue miles'), h('div.k-value', Math.round(t.amexPts).toLocaleString()), h('div.k-sub', `of ${U.num(prep('amex', 200000)).toLocaleString()} AMEX points`), h('div.meter', h('div', { style: { width: Math.min(100, 100 * t.amexPts / Math.max(1, U.num(prep('amex', 200000)))) + '%', background: t.amexPts > U.num(prep('amex', 200000)) ? 'var(--s8)' : 'var(--s1)' } }))),
        h('div.kcard', h('div.k-label', 'Hyatt points'), h('div.k-value', Math.round(t.hyattPts).toLocaleString()), h('div.k-sub', 'from Chase UR (1:1)')),
        h('div.kcard', h('div.k-label', 'In the Budget'), h('div.k-value', hmItem ? U.krw(hmItem.amount) : '—'), h('div.k-sub', 'apart from the wedding' + (hmOpt && !hmOpt.fromPlan ? ' · ' + hmOpt.en : '')))));
      if (t.cash > 0 && hmOpt && Math.abs(t.cash - hmItem.amount) > 10000) view.appendChild(h('div', { style: { marginTop: '10px' } }, UI.callout('🔗', h('span', `This plan’s cash cost is ${U.krw(t.cash)}. `, h('a', { href: '#', on: { click: (e) => { e.preventDefault(); S().setKV('overrides', 'price:' + hmOpt.id, Math.round(t.cash)); UI.toast('Budget updated'); } } }, 'Use it in the wedding budget')), 'info')));
      let current = UI.viewState('honeymoon', 'overview');
      if (current === 'map') current = 'overview';
      const host = h('div');
      if (current === 'overview') host.appendChild(mapBlock());
      else if (current === 'route') host.appendChild(routeView());
      else if (current === 'flights') host.appendChild(flightsView());
      else if (current === 'places') host.appendChild(placesView());
      else if (current === 'dest') host.appendChild(destView());
      else host.appendChild(h('div.card', UI.checklist({ list: 'hm-pack', placeholder: 'Item' })));
      view.appendChild(h('div.block', UI.views('honeymoon', [{ id: 'overview', icon: '🗺️', label: 'Overview' }, { id: 'route', icon: '📅', label: 'Route & days' }, { id: 'flights', icon: '✈️', label: 'Flights & points' }, { id: 'places', icon: '⭐', label: 'Places' }, { id: 'dest', icon: '🌍', label: 'Destinations' }, { id: 'pack', icon: '🧳', label: 'Packing' }], current, (v) => { current = v; WP.render(); }), host));
    },
  };
})();
