/* Venues: two cards with the facts that matter, cost vs guest count, side-by-side table, tour checklist. */
(function () {
  const WP = window.WP, U = WP.util, UI = WP.ui, C = WP.calc, h = U.h;
  const S = () => WP.store;

  function venueCard(v) {
    const get = (k) => S().kv('venueqa', k + ':' + v.id, '');
    const set = (k) => (val) => S().setKV('venueqa', k + ':' + v.id, val, { silent: true });
    const notes = h('textarea', { rows: 3, placeholder: 'Impressions, who you spoke to, follow-ups…' });
    notes.value = get('notes');
    notes.addEventListener('change', () => set('notes')(notes.value));
    const photos = v.photos || [];
    return h('section.card',
      photos.length ? h('div.photos', { style: { marginBottom: '12px' } }, photos.slice(0, 3).map((p) => h('figure', h('a', { href: p.url, target: '_blank', rel: 'noopener' }, h('img', { src: p.url, alt: p.caption, loading: 'lazy', referrerpolicy: 'no-referrer', on: { error: (e) => e.target.closest('figure').remove() } })), h('figcaption', { title: p.caption }, p.caption)))) : null,
      h('div', { style: { display: 'flex', alignItems: 'flex-start', gap: '10px', marginBottom: '10px' } },
        h('div', { style: { flex: 1, minWidth: 0 } }, h('h2', { style: { fontSize: '1.15rem' } }, v.name), h('div.muted.small', v.ko)),
        UI.pillSelect(WP.OPT.venueStatus, get('status') || 'considering', (x) => S().setKV('venueqa', 'status:' + v.id, x), { label: 'Status' })),
      h('div.callouts', v.alerts.map((a) => UI.callout(a.level === 'warn' ? '⚠️' : '💡', h('span', h('b', a.title), ' ', a.short || ''), a.level, h('span', a.text, ' ', UI.src(a.src))))),
      h('div', { style: { marginTop: '12px' } }, UI.props(v.facts.map(([k, val, src]) => [k, h('span', val, src && src.length ? [' ', UI.src(src)] : null), true]))),
      h('div.stack', { style: { marginTop: '10px', gap: '2px' } },
        UI.toggleBlock('v-pc-' + v.id, 'Pros & cons', h('div.cols.cols-2', { style: { gap: '10px' } },
          h('div', h('div.small', { style: { fontWeight: 600, color: 'var(--good-ink)' } }, '👍 Pros'), h('ul.small.ink2', { style: { margin: '4px 0', paddingLeft: '18px' } }, v.pros.map((p) => h('li', p)))),
          h('div', h('div.small', { style: { fontWeight: 600, color: 'var(--bad-ink)' } }, '👎 Cons'), h('ul.small.ink2', { style: { margin: '4px 0', paddingLeft: '18px' } }, v.cons.map((p) => h('li', p)))))),
        UI.toggleBlock('v-our-' + v.id, 'Our notes', h('div.stack',
          UI.props([['Visit date', UI.input('date', get('tour'), set('tour'))], ['Target slot', UI.input('text', get('slot'), set('slot'), { placeholder: 'e.g. Sun 2027-11-28 15:00' })], ['Quoted total', UI.moneyInput(get('quote'), set('quote'))]]),
          notes), { open: !!get('notes') })),
      h('div.btn-row', { style: { marginTop: '10px' } }, v.links.map((l) => h('a.btn.ghost.sm', { href: l.url, target: '_blank', rel: 'noopener' }, l.label + ' ↗'))));
  }

  function applySteps(v) {
    const steps = v.apply || [];
    if (!steps.length) return null;
    const key = (st) => 'step:' + v.id + ':' + st.id;
    const done = steps.filter((st) => S().kv('venueqa', key(st), false)).length;
    return h('section.card',
      h('div.block-head', { style: { minHeight: 0, marginBottom: '6px' } }, h('h3', { style: { fontSize: '1rem' } }, v.short + ' · how to apply'), h('span.count', `${done}/${steps.length}`)),
      h('div.meter', { style: { marginTop: 0, marginBottom: '8px' } }, h('div', { style: { width: (100 * done / steps.length) + '%', background: 'var(--s3)' } })),
      h('div.steps-list', steps.map((st, i) => {
        const on = !!S().kv('venueqa', key(st), false);
        const row = h('div.step-item' + (on ? '.done' : ''), { role: 'checkbox', 'aria-checked': String(on), tabindex: '0', style: { cursor: 'pointer' } },
          h('span.n', on ? '✓' : String(i + 1)),
          h('div', h('div', h('span.t', st.t), st.when ? h('span.w', st.when) : null), st.d ? h('div.d', st.d, st.src ? [' ', UI.src(st.src)] : null) : null));
        const flip = () => S().setKV('venueqa', key(st), !on);
        row.addEventListener('click', (e) => { if (e.target.closest('a')) return; flip(); });
        row.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flip(); } });
        return row;
      })));
  }

  function costCurve() {
    const counts = [100, 150, 200, 250, 300, 350, 400];
    const series = WP.DEFAULTS.venueCurveOptions.map((r, i) => ({
      name: r.name, color: UI.SERIES[i],
      points: C.venueCostCurve(S().selection(), S().overrides(), r.opt, counts).map((p) => ({ x: p.n, y: p.v, note: p.billed > p.n ? `billed for ${p.billed} (minimum)` : '' })),
    }));
    return h('div',
      UI.legend(series.map((s) => ({ label: s.name, color: s.color }))),
      UI.lineChart({ series, xLabel: 'Attending guests', xUnit: ' guests', label: 'Venue cost by guest count', height: 260 }),
      h('div.tiny.muted', 'Rental + meals + flowers + venue extras. Flat parts = paying for the minimum guarantee.'),
      UI.toggleBlock('venue-curve-table', 'Table', h('div.grid-wrap', h('table.grid', h('thead', h('tr', h('th.num', 'Guests'), series.map((s) => h('th.num', s.name)))),
        h('tbody', counts.map((n, i) => h('tr', h('td.num', String(n)), series.map((s) => h('td.num', U.krw(s.points[i].y))))))))));
  }

  function compareTable(venues) {
    return h('div.grid-wrap', h('table.grid', { style: { whiteSpace: 'normal' } },
      h('thead', h('tr', h('th', ''), venues.map((v) => h('th', v.short || v.name)))),
      h('tbody', WP.DEFAULTS.venueCompare.map((r) => h('tr', h('td.muted', { style: { whiteSpace: 'normal', width: '170px' } }, r.label), venues.map((v) => h('td', { style: { whiteSpace: 'normal', padding: '6px 8px' } }, r[v.id] || '—')))))));
  }

  function tourChecklist(venues) {
    return h('div.grid-wrap', h('table.grid',
      h('thead', h('tr', h('th', 'Question'), venues.map((v) => h('th', v.short)))),
      h('tbody', WP.DEFAULTS.venueQuestions.map((q) => h('tr', h('td', { style: { whiteSpace: 'normal', minWidth: '220px', padding: '6px 8px' } }, q.q),
        venues.map((v) => { const k = 'q:' + q.id + ':' + v.id; return h('td.c-input', { style: { minWidth: '200px' } }, UI.input('text', S().kv('venueqa', k, ''), (x) => S().setKV('venueqa', k, x, { silent: true }), { placeholder: 'Answer', 'aria-label': q.q + ' (' + v.short + ')' })); }))))));
  }

  WP.pages.venues = {
    render(view) {
      const venues = WP.DEFAULTS.venues;
      view.appendChild(UI.pageHead('🏛️', 'Venues', '예식장', 'Eligibility and booking windows matter more than price here.'));
      view.appendChild(h('div.cols.cols-2', venues.map(venueCard)));
      if (venues.some((v) => (v.apply || []).length)) view.appendChild(UI.block('How to apply', h('div.cols.cols-2', venues.map(applySteps)), { actions: [h('span.tiny.muted', 'Tick steps as you go; progress shows on the Overview.')] }));
      view.appendChild(UI.block('Cost vs. guest count', h('div.card', costCurve())));
      view.appendChild(h('div.block.stack', { style: { gap: '4px' } },
        UI.toggleBlock('venue-compare', 'Side by side', compareTable(venues)),
        UI.toggleBlock('venue-tour', 'Tour checklist (answers are shared)', tourChecklist(venues))));
    },
  };
})();
