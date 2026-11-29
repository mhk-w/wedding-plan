/* Budget: one compact line per category (Airtable-style sheet). Click a line for options, sources and your own quote. */
(function () {
  const WP = window.WP, U = WP.util, UI = WP.ui, C = WP.calc, h = U.h;
  const S = () => WP.store;

  function groupColor(gid) { const i = C.groups().findIndex((g) => g.id === gid); return UI.SERIES[i >= 0 ? i : 7]; }
  WP.groupColor = groupColor;
  WP.PAYERS = WP.PAYER_OPTS;

  const unitShort = (o) => ({ perGuest: '/guest', perAttendee: '/guest', perCard: '/card', perTrip: '/trip', perNight: '/night', perPerson: '/person', perUnit: '/each' }[o.unit] || '');
  function priceText(o, ov) {
    const p = C.priceOf(o, 'typ', ov);
    if (p.quoted) return U.krw(p.v) + unitShort(o);
    return (p.low !== p.high ? U.krw(p.low) + '–' + U.krw(p.high) : U.krw(p.v)) + unitShort(o);
  }

  /* ---------- category drawer ---------- */
  function openCat(catId) {
    const cat = C.cat(catId);
    const body = h('div');
    const draw = () => {
      const sel = C.resolve(S().selection());
      const ov = S().overrides();
      const r = C.compute(sel, ov);
      const item = r.items.find((i) => i.cat.id === catId);
      const avail = C.availableOptions(catId, C.venueIdOf(sel));
      const chosen = new Set(cat.type === 'multi' ? sel['cat:' + catId] || [] : [sel['cat:' + catId]]);
      const set = (k, v) => { S().setKV('selection', k, v, { silent: true }); draw(); };
      U.clear(body);
      U.append(body, [
        h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' } }, h('span.swatch', { style: { background: groupColor(cat.group), width: '12px', height: '12px' } }), h('span.muted.small', C.group(cat.group).en)),
        h('div.drawer-title', { style: { marginBottom: '2px' } }, cat.en, ' ', h('span.muted', { style: { fontSize: '1rem', fontWeight: 500 } }, cat.ko)),
        h('div.sum-total', { style: { fontSize: '1.5rem', margin: '6px 0 2px' } }, item.amount ? U.krw(item.amount) : '—'),
        item.inactive ? UI.callout('📦', cat.inactiveText || 'Covered by your package.', 'info') : null,
        cat.desc ? h('p.small.ink2', cat.desc) : null,
        h('h3', cat.type === 'multi' ? 'Options (pick any)' : 'Options (pick one)'),
        h('div.opts', avail.map((o) => {
          const on = chosen.has(o.id);
          const quoted = ov['price:' + o.id] != null;
          const input = h('input', { type: cat.type === 'multi' ? 'checkbox' : 'radio', name: 'opt-' + catId, checked: on, 'aria-label': o.en });
          input.addEventListener('change', () => {
            if (cat.type === 'multi') { const cur = new Set(sel['cat:' + catId] || []); if (input.checked) cur.add(o.id); else cur.delete(o.id); set('cat:' + catId, Array.from(cur)); }
            else set('cat:' + catId, o.id);
          });
          return h('label.opt' + (on ? '.on' : ''), input,
            h('span.o-name', o.en, o.ko ? h('span.muted', { style: { fontWeight: 400, marginLeft: '6px', fontSize: '.82rem' } }, o.ko) : null),
            h('span.o-price', priceText(o, ov)),
            h('span.o-sub', UI.confLabel(o.conf), quoted ? UI.tag('your quote', 'blue') : null, o.custom ? UI.tag('custom', 'purple') : null, UI.src(o.src)),
            o.note ? h('span.o-sub', o.note) : null);
        })),
        item.lines.length ? h('h3', 'Your numbers') : null,
        item.lines.length ? UI.props(item.lines.flatMap((l) => {
          const o = l.opt;
          const rows = [];
          if (['perUnit', 'perTrip', 'perNight', 'perPerson', 'perCard'].includes(o.unit)) rows.push([o.qtyLabel || 'Quantity', UI.input('number', sel['qty:' + o.id] != null ? sel['qty:' + o.id] : '', (v) => set('qty:' + o.id, v === null ? undefined : v), { min: '0', step: '1', placeholder: String(l.qty), style: { width: '120px' } })]);
          rows.push([item.lines.length > 1 ? 'Quote · ' + o.en : 'Your quote', UI.moneyInput(ov['price:' + o.id], (v) => { S().setKV('overrides', 'price:' + o.id, v == null ? undefined : v, { silent: true }); draw(); }, { style: { width: '160px' }, placeholder: 'typical ' + U.krw(C.priceOf(o, 'typ', {}).v) })]);
          return rows;
        })) : null,
        h('h3', 'Who pays'),
        UI.pillSelect(WP.PAYER_OPTS, item.payer, (v) => set('payer:' + catId, v)),
        cat.tip ? h('p.tiny.muted', cat.tip) : null,
      ]);
    };
    draw();
    UI.drawer({ body, onClose: () => WP.render() });
  }

  /* ---------- assumptions drawer ---------- */
  function openAssumptions() {
    const body = h('div');
    const draw = () => {
      const sel = C.resolve(S().selection());
      const r = C.compute(sel, S().overrides());
      const set = (k) => (v) => { S().setKV('selection', k, v, { silent: true }); draw(); };
      const fxBtn = h('button.btn.sm', { type: 'button', on: { click: () => WP.updateFx(fxBtn).then(draw) } }, 'Update');
      U.clear(body);
      U.append(body, [
        h('div.drawer-title', 'Assumptions'),
        h('h3', '👥 Guests'),
        UI.props([
          ['Numbers from', UI.seg([{ value: 'list', label: 'Guest lists' }, { value: 'manual', label: 'Manual' }], sel.guestMode || 'list', set('guestMode'))],
          sel.guestMode === 'manual' ? ['Groom side', UI.input('number', sel.manualGroom, set('manualGroom'), { min: '0', step: '10' })] : ['From lists', h('span', `${Math.round(r.gn.listGroom.expected)} groom · ${Math.round(r.gn.listBride.expected)} bride`)],
          sel.guestMode === 'manual' ? ['Bride side', UI.input('number', sel.manualBride, set('manualBride'), { min: '0', step: '10' })] : null,
          ['Minimum (보증인원)', UI.input('number', sel.minGuests, set('minGuests'), { min: '0', step: '10', placeholder: r.gn.minGuests ? 'venue: ' + r.gn.minGuests : 'none' })],
        ]),
        h('h3', '🧧 Gift money (축의금)'),
        UI.props([
          ['Per envelope', UI.moneyInput(sel.giftAmount, set('giftAmount'))],
          ['Guests per envelope', UI.input('number', sel.personsPerEnvelope, set('personsPerEnvelope'), { min: '1', step: '0.1' })],
          ['Non-attendees who send (%)', UI.input('number', sel.remoteGiftRate, set('remoteGiftRate'), { min: '0', max: '100', step: '5' })],
          ['Sent without attending', UI.moneyInput(sel.remoteGiftAmount, set('remoteGiftAmount'))],
          ['Count parents’ guests', UI.toggle(sel.includeParentsGifts !== false, set('includeParentsGifts'))],
        ]),
        h('h3', '💵 Prices'),
        UI.props([
          ['Price level', UI.seg([{ value: 'low', label: 'Low' }, { value: 'typ', label: 'Typical' }, { value: 'high', label: 'High' }], sel.level || 'typ', set('level'))],
          ['Contingency (%)', UI.input('number', sel.contingencyPct, set('contingencyPct'), { min: '0', max: '50', step: '1' })],
          ['KRW per USD', h('span.row-ctl', UI.input('number', S().setting('fx'), (v) => { S().setKV('settings', 'fx', v, { silent: true }); draw(); }, { min: '500', step: '1', style: { width: '100px' } }), fxBtn)],
          ['Use booked vendor quotes', UI.toggle(!!sel.useBooked, set('useBooked'))],
        ]),
        h('p.tiny.muted', 'Gift defaults: about 10만 per envelope when attending, 5만 when not (2025–26 surveys).'),
      ]);
    };
    draw();
    UI.drawer({ body, onClose: () => WP.render() });
  }

  WP.updateFx = async function (btn) {
    if (btn) btn.disabled = true;
    try {
      const j = await (await fetch('https://api.frankfurter.dev/v1/latest?from=USD&to=KRW', { cache: 'no-store' })).json();
      if (!j.rates || !j.rates.KRW) throw new Error('no rate');
      S().setKV('settings', 'fx', Math.round(j.rates.KRW), { silent: true });
      S().setKV('settings', 'fxDate', j.date, { silent: true });
      UI.toast(`$1 = ${Math.round(j.rates.KRW).toLocaleString()}원 (${j.date})`);
    } catch (e) { UI.toast('Could not fetch the rate', { err: true }); }
    finally { if (btn) btn.disabled = false; }
  };

  /* ---------- sheet ---------- */
  function sheet(r) {
    const tbody = h('tbody');
    C.groups().forEach((g) => {
      const items = r.items.filter((i) => i.group === g.id);
      if (!items.length) return;
      const key = 'grp:budget:' + g.id;
      const coll = (S().prefs().collapsed || {})[key];
      const grp = h('tr.grp' + (coll ? '' : '.open'), h('td', { colspan: 6 }, h('span.caret', '▸'), h('span.swatch', { style: { background: groupColor(g.id), marginRight: '8px' } }), g.en, h('span.grp-meta', g.ko), h('span', { style: { float: 'right' } }, U.krw(U.sum(items, (i) => i.amount)))));
      grp.addEventListener('click', () => { const c = Object.assign({}, S().prefs().collapsed || {}); c[key] = !coll; S().prefs().collapsed = c; U.lsSet('wp.prefs.v1', S().prefs()); WP.render(); });
      tbody.appendChild(grp);
      if (coll) return;
      items.forEach((i) => {
        const cat = i.cat;
        const avail = C.availableOptions(cat.id, C.venueIdOf(r.sel));
        let choice;
        if (i.inactive) choice = UI.tag('in package', 'blue');
        else if (cat.type === 'multi') {
          const n = (r.sel['cat:' + cat.id] || []).length;
          choice = h('button.chip', { type: 'button', on: { click: () => openCat(cat.id) } }, n ? h('b', n + ' selected') : 'None', ' ▾');
        } else {
          choice = UI.select(avail.map((o) => ({ value: o.id, label: o.en })), r.sel['cat:' + cat.id], (v) => S().setSel('cat:' + cat.id, v), { 'aria-label': cat.en, style: { width: '100%', border: 0, background: 'transparent', height: 'calc(var(--row-h) - 1px)' } });
        }
        const l0 = i.lines[0];
        const qtyText = l0 && l0.opt.unit && l0.opt.unit !== 'flat' ? Math.round(l0.qty).toLocaleString() + (l0.opt.unit === 'perGuest' || l0.opt.unit === 'perAttendee' ? ' guests' : '') : '';
        const quoted = i.lines.some((l) => l.quoted) || i.usedBooked;
        tbody.appendChild(h('tr' + (i.amount ? '' : '.done'),
          h('td.rownum', h('span.n', ''), h('button.open-btn', { type: 'button', 'aria-label': 'Open ' + cat.en, on: { click: () => openCat(cat.id) } }, '↗')),
          h('td.ellip', { style: { cursor: 'pointer' }, title: cat.en + ' · ' + cat.ko, on: { click: () => openCat(cat.id) } }, h('span', { style: { fontWeight: 500 } }, cat.en), h('span.muted.tiny', { style: { marginLeft: '6px' } }, cat.ko)),
          h('td' + (cat.type === 'multi' || i.inactive ? '.ellip' : '.c-input'), choice),
          h('td.num.muted.small', qtyText),
          h('td.num', { style: { fontWeight: 600 } }, i.amount ? U.krw(i.amount) : '—', quoted ? h('span.pill.c-blue', { style: { marginLeft: '6px', height: '18px', fontSize: '.7rem' } }, i.usedBooked ? 'booked' : 'quote') : null),
          h('td.c-pill', UI.pillSelect(WP.PAYER_OPTS, i.payer, (v) => S().setSel('payer:' + cat.id, v), { label: 'Who pays' }))));
      });
    });
    if (r.contingency) tbody.appendChild(h('tr', h('td'), h('td', 'Contingency'), h('td.muted.small', (r.sel.contingencyPct || 0) + '% buffer for 추가금'), h('td'), h('td.num', { style: { fontWeight: 600 } }, U.krw(r.contingency)), h('td')));
    return h('div.grid-wrap', h('table.grid.sheet',
      h('colgroup', h('col', { style: { width: '40px' } }), h('col'), h('col', { style: { width: '30%' } }), h('col', { style: { width: '74px' } }), h('col', { style: { width: '112px' } }), h('col', { style: { width: '122px' } })),
      h('thead', h('tr', h('th'), h('th', h('span.ftype', 'Aa'), 'Item'), h('th', h('span.ftype', '◉'), 'Choice'), h('th.num', h('span.ftype', '#'), 'Qty'), h('th.num', h('span.ftype', '₩'), 'Amount'), h('th', h('span.ftype', '◉'), 'Who pays'))),
      tbody,
      h('tfoot', h('tr', h('td'), h('td', 'Total'), h('td'), h('td'), h('td.num', { style: { fontWeight: 700, color: 'var(--ink)' } }, U.krw(r.total)), h('td')))));
  }

  function summary(r) {
    const g = r.gn;
    const groups = C.groups().map((x) => ({ label: x.en, value: r.byGroup[x.id] || 0, color: groupColor(x.id) })).filter((x) => x.value > 0);
    return h('div.sum-panel',
      h('div.card',
        h('div.small.muted', 'Estimated total'),
        h('div.sum-total', U.krw(r.total)),
        h('div.small.muted', (U.showUSD() ? U.usd(r.total) + ' · ' : '') + 'range ' + U.krw(r.low) + '–' + U.krw(r.high)),
        g.shortfall > 0 ? h('div', { style: { marginTop: '8px' } }, UI.callout('⚠️', `Paying for ${g.shortfall} empty seats (minimum ${g.minGuests})`, 'warn')) : null,
        h('div.divider'),
        h('div.sum-row', h('span.muted', 'Guests expected / billed'), h('span.v', `${g.total} / ${g.billed}`)),
        h('div.sum-row', h('span.muted', 'Per attending guest'), h('span.v', U.krw(r.perGuest))),
        h('div.sum-row', h('span.muted', '축의금 (estimate)'), h('span.v', '− ' + U.krw(r.gifts.total))),
        h('div.sum-row', { style: { fontSize: '1rem', marginTop: '4px' } }, h('strong', 'Net cost'), h('span.v', U.krw(r.net)))),
      h('div.card',
        h('div.small', { style: { fontWeight: 650, marginBottom: '4px' } }, 'Who pays'),
        h('div.sum-row', h('span', h('span.pill.c-purple', 'Couple')), h('span.v', U.krw(r.byPayer.couple))),
        h('div.sum-row', h('span', h('span.pill.c-blue', 'Groom side')), h('span.v', U.krw(r.byPayer.groom))),
        h('div.sum-row', h('span', h('span.pill.c-pink', 'Bride side')), h('span.v', U.krw(r.byPayer.bride))),
        h('div.tiny.muted', { style: { marginTop: '4px' } }, `축의금: groom side ≈ ${U.krw(r.gifts.groom.total)}, bride side ≈ ${U.krw(r.gifts.bride.total)}`)),
      h('div.card', h('div.small', { style: { fontWeight: 650, marginBottom: '6px' } }, 'By group'), UI.hbars(groups)),
      h('div.btn-row', h('button.btn.sm', { type: 'button', on: { click: () => copySummary(r) } }, 'Copy summary'), h('a.btn.sm', { href: '#/scenarios' }, 'Compare scenarios →')));
  }

  function copySummary(r) {
    const lines = [`[결혼 예산] ${U.krw(r.total)} (${U.usd(r.total)}) · 축의금 후 ${U.krw(r.net)}`, `하객 ${r.gn.total}명 / 보증 ${r.gn.billed}명`];
    r.items.filter((i) => i.amount > 0).forEach((i) => lines.push(`- ${i.cat.ko || i.cat.en}: ${i.lines.map((l) => l.opt.ko || l.opt.en).join(', ')} … ${U.krw(i.amount)}`));
    const text = lines.join('\n');
    (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(() => UI.toast('Copied for KakaoTalk'), () => UI.toast('Copy failed', { err: true }));
  }

  async function saveScenario() {
    const name = await UI.prompt('Save as scenario', { placeholder: 'e.g. SNU 17:00, mid-range 스드메' });
    if (name == null) return;
    S().upsert('scenarios', { id: U.uid('sc-'), name: name || 'Scenario', selection: S().selection(), notes: '' });
    UI.toast('Saved. Compare it on Scenarios.');
  }
  WP.saveScenario = saveScenario;
  WP.openBudgetCat = openCat;

  async function addCustomOption() {
    const cats = C.categories();
    const f = { cat: cats[0].id, en: '', typ: null, unit: 'flat' };
    UI.modal({
      title: 'Add your own option', width: '440px',
      body: h('div.stack',
        UI.field('Category', UI.select(cats.map((c) => ({ value: c.id, label: c.en })), f.cat, (v) => (f.cat = v))),
        UI.field('Name', UI.input('text', '', (v) => (f.en = v), { placeholder: 'e.g. Studio XYZ basic' })),
        UI.field('Price (KRW, or $ for USD)', UI.moneyInput(null, (v) => (f.typ = v))),
        UI.field('Unit', UI.select([{ value: 'flat', label: 'Flat' }, { value: 'perGuest', label: 'Per billed guest' }, { value: 'perUnit', label: 'Per item' }, { value: 'perTrip', label: 'Per trip' }], 'flat', (v) => (f.unit = v)))),
      actions: [{ label: 'Cancel' }, { label: 'Add', primary: true, onClick: () => {
        if (!f.en || f.typ == null) { UI.toast('Name and price are required', { err: true }); return false; }
        const rec = S().upsert('customOptions', { id: U.uid('co-'), cat: f.cat, en: f.en, low: f.typ, typ: f.typ, high: f.typ, unit: f.unit, conf: 'med', note: 'Added by ' + S().whoLabel(S().who()) });
        const cat = C.cat(f.cat);
        S().setSel('cat:' + cat.id, cat.type === 'multi' ? (S().sel('cat:' + cat.id) || []).concat(rec.id) : rec.id);
      } }],
    });
  }

  WP.pages.budget = {
    render(view) {
      const sel = C.resolve(S().selection());
      const r = C.compute(sel, S().overrides());
      const scen = S().list('scenarios');
      const load = UI.select([{ value: '', label: 'Load scenario…' }].concat(scen.map((s) => ({ value: s.id, label: s.name }))), '', async (id) => {
        const sc = S().find('scenarios', id);
        if (sc && (await UI.confirm(`Replace the current choices with “${sc.name}”?`))) { Object.entries(C.fullSelection(sc.selection)).forEach(([k, v]) => S().setKV('selection', k, v, { silent: true })); S().changed('selection'); }
        else WP.render();
      }, { style: { width: '170px' } });
      view.appendChild(UI.pageHead('💰', 'Budget', '예산', 'One line per category. Click a line for options, sources and your own quote.',
        [load, h('button.btn', { type: 'button', on: { click: saveScenario } }, 'Save as scenario')]));
      const g = r.gn;
      view.appendChild(h('div.chips', { style: { marginBottom: '14px' } },
        h('button.chip', { type: 'button', on: { click: openAssumptions } }, '👥 ', h('b', String(g.total)), ' guests', g.billed > g.total ? ` · billed ${g.billed}` : ''),
        h('button.chip', { type: 'button', on: { click: openAssumptions } }, '💵 ', h('b', { low: 'Low', typ: 'Typical', high: 'High' }[sel.level || 'typ']), ' prices'),
        h('button.chip', { type: 'button', on: { click: openAssumptions } }, '🧧 ', h('b', U.krw(sel.giftAmount)), ' per envelope'),
        h('button.chip', { type: 'button', on: { click: openAssumptions } }, '🛟 ', h('b', (sel.contingencyPct || 0) + '%'), ' buffer'),
        h('button.chip', { type: 'button', on: { click: openAssumptions } }, '💱 $1 = ', h('b', U.num(S().setting('fx'), 0).toLocaleString() + '원')),
        sel.useBooked ? h('button.chip', { type: 'button', on: { click: openAssumptions } }, '📌 ', h('b', 'booked quotes on')) : null));
      view.appendChild(h('div.budget-layout', h('div', sheet(r), h('div', { style: { marginTop: '8px' } }, h('button.btn.ghost.sm', { type: 'button', on: { click: addCustomOption } }, '＋ Add your own option'))), summary(r)));
    },
  };
})();
