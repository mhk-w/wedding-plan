/* Scenarios (saved choice sets) and the combination explorer (every combination of the options you tick). */
(function () {
  const WP = window.WP, U = WP.util, UI = WP.ui, C = WP.calc, h = U.h;
  const S = () => WP.store;
  let lastRun = null;

  function optName(catId, id) { const o = C.option(catId, id); return o ? o.en : '—'; }

  function scenariosSection() {
    const ov = S().overrides();
    const scen = S().list('scenarios').sort((a, b) => (a.order || 0) - (b.order || 0) || (a.createdAt || 0) - (b.createdAt || 0));
    const current = { id: '__current', name: 'Current calculator', selection: S().selection() };
    const all = [current].concat(scen);
    const results = all.map((s) => ({ s, r: C.compute(s.selection || {}, ov) }));

    const rows = results.map(({ s, r }) => ({
      label: s.name,
      total: r.total,
      parts: C.groups().map((g) => ({ key: g.id, label: g.en, value: r.byGroup[g.id] || 0, color: WP.groupColor(g.id) })).concat(r.contingency ? [{ key: 'cont', label: 'Contingency', value: r.contingency, color: 'var(--line-strong)' }] : []),
    }));

    const tbl = h('div.table-wrap', h('table',
      h('thead', h('tr', h('th', 'Scenario'), h('th', 'Venue'), h('th.num', 'Guests (billed)'), h('th.num', 'Total'), h('th.num', 'Range'), h('th.num', 'Net of 축의금'), h('th', 'Saved by'), h('th', ''))),
      h('tbody', results.map(({ s, r }) => {
        const isCur = s.id === '__current';
        const name = isCur ? h('strong', s.name) : UI.input('text', s.name, (v) => S().patch('scenarios', s.id, { name: v }), { 'aria-label': 'Scenario name', style: { width: '100%', minWidth: '160px' } });
        return h('tr',
          h('td' + (isCur ? '' : '.edit'), name, s.notes ? h('div.tiny.muted', s.notes) : null),
          h('td', optName('venue', r.sel['cat:venue'])),
          h('td.num', `${r.gn.total} (${r.gn.billed})`),
          h('td.num', h('strong', U.krw(r.total))),
          h('td.num.small.muted', U.krw(r.low) + '–' + U.krw(r.high)),
          h('td.num', U.krw(r.net)),
          h('td.small.muted', isCur ? '' : S().whoLabel(s.updatedBy) + (s.updatedAt ? ' · ' + U.ago(s.updatedAt) : '')),
          h('td.actions', isCur ? h('button.btn.sm', { type: 'button', on: { click: () => WP.saveScenario() } }, 'Save') : h('span.mini-actions',
            h('button.btn.sm', { type: 'button', on: { click: () => loadScenario(s) } }, 'Load'),
            h('button.btn.sm.ghost', { type: 'button', title: 'Duplicate', on: { click: () => S().upsert('scenarios', { id: U.uid('sc-'), name: s.name + ' (copy)', selection: U.clone(s.selection), notes: s.notes }) } }, '⧉'),
            h('button.btn.sm.ghost.danger', { type: 'button', title: 'Delete', on: { click: async () => { if (await UI.confirm(`Delete scenario “${s.name}”?`, { danger: true, ok: 'Delete' })) S().remove('scenarios', s.id); } } }, '✕'))));
      }))));

    // side-by-side by category
    const cats = C.categories();
    const cmp = h('div.table-wrap', h('table',
      h('thead', h('tr', h('th', 'Category'), results.map(({ s }) => h('th', { style: { minWidth: '150px' } }, s.name)))),
      h('tbody', cats.map((cat) => {
        const amounts = results.map(({ r }) => r.items.find((i) => i.cat.id === cat.id));
        const vals = amounts.map((i) => (i ? i.amount : 0));
        const allSame = vals.every((v) => v === vals[0]);
        return h('tr', h('td', h('span.swatch', { style: { background: WP.groupColor(cat.group), marginRight: '6px' } }), cat.en),
          amounts.map((i, k) => h('td' + (allSame ? '.muted' : ''), { style: { verticalAlign: 'top' } },
            h('div.small', i && i.lines.length ? i.lines.map((l) => l.opt.en).join(', ') : '—'),
            h('div.num', { style: { textAlign: 'left', fontWeight: !allSame && vals[k] === Math.max(...vals) ? 700 : 400 } }, i && i.amount ? U.krw(i.amount) : ''))));
      })),
      h('tfoot', h('tr', h('td', 'Total'), results.map(({ r }) => h('td.num', { style: { textAlign: 'left' } }, U.krw(r.total)))))));

    return h('div',
      UI.card('Saved scenarios · 저장된 시나리오', h('div',
        h('p.small.ink2', { style: { marginTop: 0 } }, 'Totals are recomputed live with the current guest lists and prices, so a scenario saved months ago stays comparable.'),
        tbl), { actions: [h('button.btn.sm.primary', { type: 'button', on: { click: () => WP.saveScenario() } }, 'Save current as scenario')] }),
      UI.card('Total by group', h('div', UI.legend(C.groups().map((g) => ({ label: g.en, color: WP.groupColor(g.id) }))), UI.stacks(rows)), { h: 'h3' }),
      UI.fold('scen-compare', 'Side-by-side by category', cmp, { open: false }));
  }

  async function loadScenario(s) {
    if (!(await UI.confirm(`Load “${s.name}” into the calculator? The current choices will be replaced (save them first if you want to keep them).`, { ok: 'Load' }))) return;
    Object.entries(C.fullSelection(s.selection)).forEach(([k, v]) => S().setKV('selection', k, v, { silent: true }));
    S().changed('selection');
    WP.go('budget');
  }

  /* ---------- combination explorer ---------- */
  function dimsPref() {
    const p = S().prefs().comboDims;
    if (p) return p;
    const d = {};
    ['venue', 'meal', 'studio', 'dress', 'makeup', 'snap', 'video'].forEach((id) => { const c = C.cat(id); if (c) d[id] = C.options(id).map((o) => o.id); });
    return d;
  }

  function explorerSection() {
    const dims = dimsPref();
    const singleCats = C.categories().filter((c) => c.type !== 'multi');
    const save = () => { S().prefs().comboDims = dims; U.lsSet('wp.prefs.v1', S().prefs()); countEl.textContent = countText(); };
    const countText = () => {
      const list = Object.entries(dims).filter(([, ids]) => ids && ids.length).map(([cat, ids]) => ({ cat, ids }));
      return `Up to ${C.countCombinations(list).toLocaleString()} combinations (fewer after pairing venue-specific menus with their venue).`;
    };
    const countEl = h('span.small.ink2');

    const picker = h('div.grid.auto', singleCats.map((cat) => {
      const on = !!dims[cat.id];
      const box = h('div.card', { style: { padding: '10px 12px' } });
      const head = h('label.inline', { style: { fontWeight: 600 } },
        UI.input('checkbox', on, (v) => { if (v) dims[cat.id] = C.options(cat.id).map((o) => o.id); else delete dims[cat.id]; save(); WP.render(); }),
        h('span.swatch', { style: { background: WP.groupColor(cat.group) } }), cat.en);
      box.appendChild(head);
      if (on) {
        box.appendChild(h('div', { style: { marginTop: '6px' } }, C.options(cat.id).map((o) => h('label.inline.small', { style: { display: 'flex', margin: '3px 0' } },
          UI.input('checkbox', dims[cat.id].includes(o.id), (v) => { const s = new Set(dims[cat.id]); if (v) s.add(o.id); else s.delete(o.id); dims[cat.id] = Array.from(s); save(); }),
          o.en, o.venue ? h('span.muted.tiny', '(' + o.venue + ')') : null))));
      } else box.appendChild(h('div.tiny.muted', 'Fixed at the calculator choice'));
      return box;
    }));
    countEl.textContent = countText();

    const maxBudget = h('input', { type: 'text', placeholder: 'e.g. 5000만', style: { width: '130px' }, value: S().prefs().comboMax ? Math.round(S().prefs().comboMax).toLocaleString() : '' });
    const sortSel = UI.select([{ value: 'total', label: 'Sort by total' }, { value: 'net', label: 'Sort by net of 축의금' }], S().prefs().comboSort || 'total', (v) => { S().prefs().comboSort = v; U.lsSet('wp.prefs.v1', S().prefs()); if (lastRun) showResults(); });
    const out = h('div');

    const run = () => {
      const list = Object.entries(dims).filter(([, ids]) => ids && ids.length).map(([cat, ids]) => ({ cat, ids }));
      if (!list.length) { UI.toast('Tick at least one category to vary', { err: true }); return; }
      const t0 = performance.now();
      const res = C.combinations(S().selection(), S().overrides(), list);
      lastRun = { list, res, ms: Math.round(performance.now() - t0) };
      showResults();
    };
    const showResults = () => {
      const { list, res, ms } = lastRun;
      const maxV = U.parseKRW(maxBudget.value);
      S().prefs().comboMax = maxV; U.lsSet('wp.prefs.v1', S().prefs());
      const key = S().prefs().comboSort || 'total';
      let rows = res.rows.slice().sort((a, b) => a[key] - b[key]);
      const all = rows.length;
      if (maxV) rows = rows.filter((r) => r.total <= maxV);
      const totals = res.rows.map((r) => r.total).sort((a, b) => a - b);
      const med = totals[Math.floor(totals.length / 2)] || 0;
      U.clear(out);
      out.appendChild(UI.tiles([
        { label: 'Combinations computed', value: all.toLocaleString(), sub: (res.truncated ? 'stopped at the 20,000 limit · ' : '') + ms + ' ms' },
        { label: 'Cheapest', value: U.krw(totals[0] || 0), sub: U.usd(totals[0] || 0) },
        { label: 'Median', value: U.krw(med), sub: U.usd(med) },
        { label: 'Most expensive', value: U.krw(totals[totals.length - 1] || 0), sub: U.usd(totals[totals.length - 1] || 0) },
        maxV ? { label: 'Within budget', value: rows.length.toLocaleString(), sub: 'of ' + all.toLocaleString() + ' under ' + U.krw(maxV), accent: true } : null,
      ]));
      const shown = rows.slice(0, 150);
      const varied = list.map((d) => d.cat);
      out.appendChild(h('div.table-wrap', { style: { marginTop: 'var(--gap)', maxHeight: '70vh', overflow: 'auto' } }, h('table',
        h('thead', h('tr', h('th.num', '#'), varied.map((c) => h('th', C.cat(c).en)), h('th.num', 'Billed'), h('th.num', 'Total'), h('th.num', 'Net'), h('th', ''))),
        h('tbody', shown.length ? shown.map((r, i) => {
          const resolved = C.resolve(r.sel);
          return h('tr',
            h('td.num.muted', i + 1),
            varied.map((c) => h('td.small', optName(c, resolved['cat:' + c]))),
            h('td.num', r.billed),
            h('td.num', h('strong', U.krw(r.total))),
            h('td.num', U.krw(r.net)),
            h('td.actions', h('span.mini-actions',
              h('button.btn.sm', { type: 'button', on: { click: () => useCombo(resolved) } }, 'Use'),
              h('button.btn.sm.ghost', { type: 'button', title: 'Save as scenario', on: { click: () => saveCombo(resolved, varied) } }, '＋'))));
        }) : h('tr', h('td', { colspan: varied.length + 5 }, UI.empty('No combination fits that budget.')))))));
      if (rows.length > shown.length) out.appendChild(h('p.small.muted', `Showing the first ${shown.length} of ${rows.length.toLocaleString()}. Tighten the budget or untick options to narrow it down.`));
    };
    maxBudget.addEventListener('change', () => { if (lastRun) showResults(); });

    const box = h('div',
      h('p.small.ink2', { style: { marginTop: 0 } }, 'Tick the categories to vary and the options to include. Every combination is priced with the current guest numbers and assumptions; categories you leave unticked stay at the calculator choice. Meal and flower options that belong to one venue are only paired with that venue.'),
      picker,
      h('div.toolbar', { style: { marginTop: '12px' } },
        h('button.btn.primary', { type: 'button', on: { click: run } }, 'Compute all combinations'),
        UI.field('Budget cap', maxBudget), sortSel, h('span.spacer'), countEl),
      out);
    if (lastRun) setTimeout(showResults, 0);
    return UI.card('Combination explorer · 모든 조합 비교', box);
  }

  async function useCombo(resolved) {
    if (!(await UI.confirm('Load this combination into the calculator?', { ok: 'Load' }))) return;
    Object.entries(resolved).filter(([k]) => k.startsWith('cat:')).forEach(([k, v]) => S().setKV('selection', k, v, { silent: true }));
    S().changed('selection');
    WP.go('budget');
  }
  async function saveCombo(resolved, varied) {
    const dflt = varied.map((c) => optName(c, resolved['cat:' + c])).join(' · ');
    const name = await UI.prompt('Save combination as scenario', { value: dflt });
    if (name == null) return;
    const selNow = S().selection();
    Object.entries(resolved).filter(([k]) => k.startsWith('cat:')).forEach(([k, v]) => (selNow[k] = v));
    S().upsert('scenarios', { id: U.uid('sc-'), name: name || dflt, selection: selNow });
    UI.toast('Saved as scenario');
  }

  WP.pages.scenarios = {
    render(view) {
      view.appendChild(UI.pageHead('Scenarios & combinations', '시나리오 · 조합 비교',
        'Save named choice sets, compare them side by side, or let the explorer price every combination of the options you are considering.'));
      view.appendChild(scenariosSection());
      view.appendChild(h('div.section', explorerSection()));
    },
  };
})();
