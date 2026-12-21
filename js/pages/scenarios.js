/* Scenarios: saved choice sets as cards, a side-by-side comparison, and an explorer that prices every combination. */
(function () {
  const WP = window.WP, U = WP.util, UI = WP.ui, C = WP.calc, h = U.h;
  const S = () => WP.store;
  let lastRun = null;

  const optName = (catId, id) => { const o = C.option(catId, id); return o ? o.en : '—'; };
  const parts = (r) => C.weddingGroups().map((g) => ({ label: g.en, value: r.byGroup[g.id] || 0, color: WP.groupColor(g.id) }));

  async function loadScenario(s) {
    if (!(await UI.confirm(`Load “${s.name}” into the budget? Current choices are replaced.`, { ok: 'Load' }))) return;
    Object.entries(C.fullSelection(s.selection)).forEach(([k, v]) => S().setKV('selection', k, v, { silent: true }));
    S().changed('selection');
    WP.go('budget');
  }

  function card(s, r, current) {
    const venue = C.option('venue', r.sel['cat:venue']);
    const actions = current
      ? [h('button.btn.sm.primary', { type: 'button', on: { click: () => WP.saveScenario() } }, 'Save as scenario')]
      : [h('button.btn.sm', { type: 'button', on: { click: () => loadScenario(s) } }, 'Load'),
        h('button.btn.ghost.sm', { type: 'button', title: 'Rename', on: { click: async () => { const n = await UI.prompt('Rename scenario', { value: s.name }); if (n) S().patch('scenarios', s.id, { name: n }); } } }, '✎'),
        h('button.btn.ghost.sm', { type: 'button', title: 'Duplicate', on: { click: () => S().upsert('scenarios', { id: U.uid('sc-'), name: s.name + ' (copy)', selection: U.clone(s.selection) }) } }, '⧉'),
        h('button.btn.ghost.sm.danger', { type: 'button', title: 'Delete', on: { click: async () => { if (await UI.confirm(`Delete “${s.name}”?`, { danger: true, ok: 'Delete' })) S().remove('scenarios', s.id); } } }, '✕')];
    return h('div.gcard' + (current ? '.selected' : ''),
      h('div.g-title', current ? '● ' : '', s.name),
      h('div.g-props', venue ? UI.tag(venue.venueId === 'snu' ? 'SNU' : venue.venueId === 'sarang' ? 'SaRang' : 'Other', venue.venueId === 'snu' ? 'blue' : venue.venueId === 'sarang' ? 'purple' : 'gray') : null, h('span', venue ? venue.en.replace(/^.*· /, '') : '')),
      h('div', h('div.g-big', U.krw(r.wedding.total)), h('div.tiny.muted', `wedding · after 축의금 ${U.krw(r.net)} · ${r.gn.billed} billed`), h('div.tiny.muted', `+ honeymoon ${U.krw(r.honeymoon.total)}`)),
      UI.stackbar(parts(r)),
      h('div.g-foot', actions));
  }

  function compareTable(results) {
    return h('div.grid-wrap', h('table.grid',
      h('thead', h('tr', h('th', 'Category'), results.map(({ s }) => h('th', { style: { minWidth: '150px' } }, s.name)))),
      h('tbody', C.categories().map((cat) => {
        const items = results.map(({ r }) => r.items.find((i) => i.cat.id === cat.id));
        const vals = items.map((i) => (i ? i.amount : 0));
        const same = vals.every((v) => v === vals[0]);
        return h('tr' + (same ? '.done' : ''), h('td', h('span.swatch', { style: { background: WP.groupColor(cat.group), marginRight: '6px' } }), cat.en),
          items.map((i) => h('td', { title: i && i.lines.length ? i.lines.map((l) => l.opt.en).join(', ') : '' }, i && i.amount ? U.krw(i.amount) : '—', i && i.lines.length === 1 ? h('span.muted.tiny', { style: { marginLeft: '6px' } }, i.lines[0].opt.en.slice(0, 22)) : null)));
      })),
      h('tfoot',
        h('tr', h('td', '💍 Wedding'), results.map(({ r }) => h('td', { style: { fontWeight: 700 } }, U.krw(r.wedding.total)))),
        h('tr', h('td', '🌴 Honeymoon'), results.map(({ r }) => h('td', U.krw(r.honeymoon.total)))),
        h('tr', h('td.muted', 'Wedding + honeymoon'), results.map(({ r }) => h('td.muted', U.krw(r.total)))))));
  }

  /* ---------- explorer ---------- */
  function dimsPref() {
    const p = S().prefs().comboDims;
    if (p) return p;
    const d = {};
    ['venue', 'meal', 'sdm', 'snap', 'video'].forEach((id) => { if (C.cat(id)) d[id] = C.options(id).map((o) => o.id); });
    return d;
  }
  function explorer() {
    const dims = dimsPref();
    const save = () => { S().prefs().comboDims = dims; U.lsSet('wp.prefs.v1', S().prefs()); };
    const out = h('div');
    const catChips = h('div.chips', C.categories().filter((c) => c.type !== 'multi').map((cat) => {
      const on = !!dims[cat.id];
      return h('button.chip', { type: 'button', style: on ? { background: 'var(--accent-soft)', borderColor: 'var(--accent)' } : null, on: { click: () => { if (on) delete dims[cat.id]; else dims[cat.id] = C.options(cat.id).map((o) => o.id); save(); WP.render(); } } }, on ? '✓ ' : '', cat.en);
    }));
    const optBlocks = h('div.cols.cols-3', { style: { marginTop: '10px' } }, Object.keys(dims).filter((id) => C.cat(id)).map((id) => h('div.card', { style: { padding: '10px 12px' } },
      h('div.small', { style: { fontWeight: 650, marginBottom: '4px' } }, C.cat(id).en),
      C.options(id).map((o) => h('label.inline.small', { style: { display: 'flex', margin: '3px 0' } },
        UI.input('checkbox', dims[id].includes(o.id), (v) => { const s = new Set(dims[id]); if (v) s.add(o.id); else s.delete(o.id); dims[id] = Array.from(s); save(); }), o.en)))));
    const maxBudget = h('input', { type: 'text', placeholder: 'Budget cap, e.g. 5000만', style: { width: '190px' }, value: S().prefs().comboMax ? Math.round(S().prefs().comboMax).toLocaleString() : '' });
    const run = () => {
      const list = Object.entries(dims).filter(([id, ids]) => C.cat(id) && ids.length).map(([cat, ids]) => ({ cat, ids }));
      if (!list.length) return UI.toast('Pick at least one category', { err: true });
      lastRun = { list, res: C.combinations(S().selection(), S().overrides(), list) };
      show();
    };
    const show = () => {
      const { list, res } = lastRun;
      const cap = U.parseKRW(maxBudget.value);
      S().prefs().comboMax = cap; U.lsSet('wp.prefs.v1', S().prefs());
      let rows = res.rows.slice().sort((a, b) => a.total - b.total);
      const totals = rows.map((r) => r.total);
      if (cap) rows = rows.filter((r) => r.total <= cap);
      U.clear(out);
      out.appendChild(h('div', { style: { margin: '14px 0' } }, UI.kpis([
        { label: 'Combinations', value: res.rows.length.toLocaleString() },
        { label: 'Cheapest', value: U.krw(totals[0] || 0) },
        { label: 'Median', value: U.krw(totals[Math.floor(totals.length / 2)] || 0) },
        { label: 'Most expensive', value: U.krw(totals[totals.length - 1] || 0) },
        cap ? { label: 'Under your cap', value: rows.length.toLocaleString(), accent: true } : null,
      ])));
      const varied = list.map((d) => d.cat);
      out.appendChild(h('div.grid-wrap', { style: { maxHeight: '60vh' } }, h('table.grid',
        h('thead', h('tr', h('th', { style: { width: '44px' } }, '#'), varied.map((c) => h('th', C.cat(c).en)), h('th.num', 'Total'), h('th.num', { title: 'Wedding total minus 축의금 (the honeymoon is not included)' }, 'Wedding after 축의금'), h('th', ''))),
        h('tbody', rows.slice(0, 150).map((r, i) => {
          const res2 = C.resolve(r.sel);
          return h('tr', h('td.rownum', String(i + 1)), varied.map((c) => h('td.small', optName(c, res2['cat:' + c]))), h('td.num', h('strong', U.krw(r.total))), h('td.num.muted', U.krw(r.net)),
            h('td', h('button.btn.ghost.sm', { type: 'button', on: { click: async () => { if (await UI.confirm('Use this combination in the budget?', { ok: 'Use' })) { Object.entries(res2).filter(([k]) => k.startsWith('cat:')).forEach(([k, v]) => S().setKV('selection', k, v, { silent: true })); S().changed('selection'); WP.go('budget'); } } } }, 'Use')));
        })))));
      if (rows.length > 150) out.appendChild(h('div.tiny.muted', { style: { marginTop: '6px' } }, `Showing the cheapest 150 of ${rows.length.toLocaleString()}.`));
    };
    maxBudget.addEventListener('change', () => lastRun && show());
    if (lastRun) setTimeout(show, 0);
    return h('div',
      h('div.small.muted', { style: { marginBottom: '6px' } }, 'Categories to vary'), catChips, optBlocks,
      h('div.btn-row', { style: { marginTop: '12px' } }, h('button.btn.primary', { type: 'button', on: { click: run } }, 'Price every combination'), maxBudget),
      out);
  }

  WP.pages.scenarios = {
    render(view) {
      const ov = S().overrides();
      const scen = S().list('scenarios').sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
      const current = { id: '__current', name: 'Current budget', selection: S().selection() };
      const results = [current].concat(scen).map((s) => ({ s, r: C.compute(s.selection || {}, ov) }));
      view.appendChild(UI.pageHead('⚖️', 'Scenarios', '시나리오 비교', 'Saved versions of the budget, recalculated live with today’s guests and prices.', [h('button.btn.primary', { type: 'button', on: { click: () => WP.saveScenario() } }, 'Save current')]));
      view.appendChild(UI.legend(C.groups().map((g) => ({ label: g.en, color: WP.groupColor(g.id) }))));
      view.appendChild(h('div.gallery', results.map(({ s, r }) => card(s, r, s.id === '__current'))));
      view.appendChild(h('div.block', UI.toggleBlock('scen-compare', 'Compare by category', compareTable(results))));
      view.appendChild(UI.block('Explore every combination', explorer()));
    },
  };
})();
