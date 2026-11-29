/* Venues: researched facts, side-by-side comparison, cost vs guest count, tour checklist, decision status. */
(function () {
  const WP = window.WP, U = WP.util, UI = WP.ui, C = WP.calc, h = U.h;
  const S = () => WP.store;
  const STATUS = [
    { value: 'considering', label: 'Considering' },
    { value: 'eligibility', label: 'Checking eligibility' },
    { value: 'tour', label: 'Tour booked' },
    { value: 'toured', label: 'Toured' },
    { value: 'applied', label: 'Applied / in lottery' },
    { value: 'contracted', label: 'Contracted ✓' },
    { value: 'rejected', label: 'Ruled out' },
  ];

  function venueCard(v) {
    const qa = (k) => S().kv('venueqa', k + ':' + v.id, '');
    const setQa = (k) => (val) => S().setKV('venueqa', k + ':' + v.id, val);
    const status = qa('status') || 'considering';
    return h('section.card',
      h('div.card-head', h('h2', v.name), h('span.muted', v.ko),
        h('div.actions', UI.select(STATUS, status, setQa('status'), { 'aria-label': 'Decision status' }))),
      v.alerts && v.alerts.length ? h('div', { style: { display: 'grid', gap: '6px', marginBottom: '10px' } }, v.alerts.map((a) => h('div.note-box' + (a.level === 'warn' ? '.warn' : '.info') + '.small', h('strong', a.title + ' '), a.text, ' ', UI.src(a.src)))) : null,
      h('dl.kv', v.facts.map(([k, val, src]) => [h('dt', k), h('dd', val, src ? [' ', UI.src(src)] : null)])),
      h('div.grid.cols-2', { style: { marginTop: '12px' } },
        h('div', h('h3', { style: { fontSize: '.92rem', margin: '0 0 4px' } }, 'Pros'), h('ul.small.ink2', { style: { margin: 0, paddingLeft: '18px' } }, v.pros.map((p) => h('li', p)))),
        h('div', h('h3', { style: { fontSize: '.92rem', margin: '0 0 4px' } }, 'Cons / watch-outs'), h('ul.small.ink2', { style: { margin: 0, paddingLeft: '18px' } }, v.cons.map((p) => h('li', p))))),
      h('div.form-grid', { style: { marginTop: '12px' } },
        UI.field('Tour / visit date', UI.input('date', qa('tour'), setQa('tour'))),
        UI.field('Target date & slot', UI.input('text', qa('slot'), setQa('slot'), { placeholder: 'e.g. Sun 2027-11-28 15:00' })),
        UI.field('Quoted total', UI.moneyInput(qa('quote'), setQa('quote')))),
      UI.field('Notes', (() => { const t = h('textarea', { rows: 2, placeholder: 'Impressions, people you talked to, follow-ups…' }); t.value = qa('notes'); t.addEventListener('change', () => setQa('notes')(t.value)); return t; })()),
      h('div.small', { style: { marginTop: '8px', display: 'flex', gap: '12px', flexWrap: 'wrap' } }, v.links.map((l) => h('a', { href: l.url, target: '_blank', rel: 'noopener' }, l.label + ' ↗'))));
  }

  function compareTable(venues) {
    const rows = WP.DEFAULTS.venueCompare;
    return h('div.table-wrap', h('table',
      h('thead', h('tr', h('th', ''), venues.map((v) => h('th', v.name)))),
      h('tbody', rows.map((r) => h('tr', h('td', h('strong.small', r.label)), venues.map((v) => h('td.small', r[v.id] || '—')))))));
  }

  function costCurve() {
    const base = S().selection();
    const ov = S().overrides();
    const counts = [100, 150, 200, 250, 300, 350, 400];
    const reps = WP.DEFAULTS.venueCurveOptions; // [{opt, name}]
    const series = reps.map((r, i) => ({
      name: r.name, color: UI.SERIES[i],
      points: C.venueCostCurve(base, ov, r.opt, counts).map((p) => ({ x: p.n, y: p.v, note: p.billed > p.n ? `billed for ${p.billed} (minimum guarantee)` : '' })),
    }));
    return h('div',
      h('p.small.ink2', { style: { marginTop: 0 } }, 'Venue-side cost only: rental or package, meals at your chosen menu for that venue, flowers and venue extras. The flat stretch on the SNU lines is the minimum guarantee: below it you pay for meals nobody eats.'),
      UI.legend(series.map((s) => ({ label: s.name, color: s.color }))),
      UI.lineChart({ series, xLabel: 'Attending guests', xUnit: ' guests', label: 'Venue cost by guest count', height: 280 }),
      h('details', { style: { marginTop: '8px' } }, h('summary.small', 'Table view'),
        h('div.table-wrap', { style: { marginTop: '6px' } }, h('table', h('thead', h('tr', h('th.num', 'Guests'), series.map((s) => h('th.num', s.name)))),
          h('tbody', counts.map((n, i) => h('tr', h('td.num', n), series.map((s) => h('td.num', U.krw(s.points[i].y))))))))));
  }

  function tourChecklist(venues) {
    const qs = WP.DEFAULTS.venueQuestions;
    const grid = h('div.qa-grid', h('div.h', 'Question'), venues.map((v) => h('div.h', v.short || v.name)));
    qs.forEach((q) => {
      grid.appendChild(h('div', q.q, q.why ? h('div.tiny.muted', q.why) : null));
      venues.forEach((v) => {
        const key = 'q:' + q.id + ':' + v.id;
        grid.appendChild(h('div', UI.input('text', S().kv('venueqa', key, ''), (val) => S().setKV('venueqa', key, val, { silent: true }), { placeholder: (v.short || v.name) + ': answer', 'aria-label': q.q + ' (' + v.name + ')' })));
      });
    });
    return grid;
  }

  WP.pages.venues = {
    render(view) {
      const venues = WP.DEFAULTS.venues;
      view.appendChild(UI.pageHead('Venues', '예식장 비교', 'The two candidates, with official prices and rules gathered in November 2026. Both have eligibility rules and booking windows that matter more than price.'));
      view.appendChild(h('div.grid.cols-2', venues.map(venueCard)));
      view.appendChild(h('div.section', UI.card('Venue cost vs. guest count', costCurve())));
      view.appendChild(h('div.section', UI.fold('venue-compare', 'Side-by-side comparison', compareTable(venues))));
      view.appendChild(h('div.section', UI.fold('venue-tour', 'Venue tour checklist · 투어 체크리스트', h('div', h('p.small.ink2', { style: { marginTop: 0 } }, 'Questions worth asking on a visit or call (parents can ask on your behalf). Answers are shared.'), tourChecklist(venues)), { open: false })));
    },
  };
})();
