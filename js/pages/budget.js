/* Budget calculator: pick an option per category, see totals, range, 축의금 offset and who pays. */
(function () {
  const WP = window.WP, U = WP.util, UI = WP.ui, C = WP.calc, h = U.h;
  const S = () => WP.store;

  const PAYERS = [
    { value: 'couple', label: 'Couple (공동)' },
    { value: 'groom', label: 'Groom side (신랑측)' },
    { value: 'bride', label: 'Bride side (신부측)' },
    { value: 'half', label: 'Split 50:50' },
    { value: 'guests', label: 'By guest share (하객 비율)' },
  ];
  WP.PAYERS = PAYERS;

  function groupColor(gid) {
    const i = C.groups().findIndex((g) => g.id === gid);
    return UI.SERIES[i >= 0 ? i : 7];
  }
  WP.groupColor = groupColor;

  function priceText(opt, ov) {
    const p = C.priceOf(opt, 'typ', ov);
    const unit = opt.unit && opt.unit !== 'flat' ? ' / ' + C.unitLabel(opt).replace(/^per /, '') : '';
    if (p.quoted) return 'Quote: ' + U.krw(p.v) + unit;
    const usd = opt.cur === 'USD' ? ` ($${U.num(opt.typ).toLocaleString()})` : '';
    if (p.low !== p.high) return `${U.krw(p.low)}–${U.krw(p.high)}${unit} · typ. ${U.krw(p.v)}${usd}`;
    return U.krw(p.v) + unit + usd;
  }

  function optionCard(cat, opt, selected, sel, ov) {
    const multi = cat.type === 'multi';
    const quoted = ov['price:' + opt.id] != null && ov['price:' + opt.id] !== '';
    const input = h('input', { type: multi ? 'checkbox' : 'radio', name: 'cat-' + cat.id, checked: selected, 'aria-label': opt.en });
    const card = h('label.opt' + (selected ? '.on' : '') + (quoted ? '.quoted' : ''),
      input,
      h('span.o-name', opt.en),
      opt.ko ? h('span.o-ko', opt.ko) : null,
      h('span.o-price', priceText(opt, ov)),
      opt.note ? h('span.o-note', opt.note) : null,
      h('span.o-meta', UI.conf(opt.conf), opt.custom ? UI.badge('custom', 'info') : null, quoted ? UI.badge('your quote', 'info') : null, UI.src(opt.src)));
    input.addEventListener('change', () => {
      if (multi) {
        const cur = new Set(sel['cat:' + cat.id] || []);
        if (input.checked) cur.add(opt.id); else cur.delete(opt.id);
        S().setSel('cat:' + cat.id, Array.from(cur));
      } else S().setSel('cat:' + cat.id, opt.id);
    });
    return card;
  }

  function categoryCard(cat, item, sel, ov, venueId) {
    const avail = C.availableOptions(cat.id, venueId);
    const chosen = cat.type === 'multi' ? new Set(sel['cat:' + cat.id] || []) : new Set([sel['cat:' + cat.id]]);
    const summary = h('span', { style: { display: 'flex', alignItems: 'center', gap: '8px', flex: '1', minWidth: '0', flexWrap: 'wrap' } },
      h('span.swatch', { style: { background: groupColor(cat.group) } }),
      h('span.cat-title', cat.en), h('span.muted.small', cat.ko),
      item.usedBooked ? UI.badge('booked quote', 'good') : null,
      item.inactive ? UI.badge('in package', 'info') : null,
      h('span.cat-cost', item.amount ? U.money(item.amount) : h('span.muted', '—')));

    const body = h('div.cat-body');
    if (cat.desc) body.appendChild(h('p.small.ink2', { style: { marginTop: 0 } }, cat.desc));
    if (item.inactive) {
      body.appendChild(h('div.note-box.info.small', { style: { marginBottom: '10px' } }, cat.inactiveText || 'Covered by another choice, so it adds nothing right now.'));
    }
    body.appendChild(h('div.opts', avail.map((o) => optionCard(cat, o, chosen.has(o.id), sel, ov))));

    // per-option extras: quantity and your own quote
    const extras = h('div.cat-extra');
    if (item.inactive) { body.querySelector('.opts').style.opacity = '.55'; }
    item.lines.forEach((l) => {
      const o = l.opt;
      const bits = [h('strong.small', o.en + ':')];
      if (['perUnit', 'perTrip', 'perNight', 'perPerson', 'perCard'].includes(o.unit)) {
        bits.push(UI.field(o.unit === 'perCard' ? 'Cards (blank = from guest list)' : (o.qtyLabel || 'Quantity'), UI.input('number', sel['qty:' + o.id] != null ? sel['qty:' + o.id] : '', (v) => S().setSel('qty:' + o.id, v === null ? undefined : v), { min: '0', step: '1', placeholder: String(l.qty), style: { width: '110px' } })));
      }
      bits.push(UI.field('My quote' + (o.unit && o.unit !== 'flat' ? ' (per unit)' : ''), UI.moneyInput(ov['price:' + o.id], (v) => S().setKV('overrides', 'price:' + o.id, v == null ? undefined : v), { style: { width: '130px' } })));
      bits.push(h('span.small.muted', { style: { alignSelf: 'center' } }, `${U.krw(l.price)} × ${Math.round(l.qty).toLocaleString()} = ${U.krw(l.amount)}`));
      extras.appendChild(h('div', { style: { display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'flex-end', width: '100%' } }, bits));
    });
    extras.appendChild(UI.field('Who pays', UI.select(PAYERS, item.payer, (v) => S().setSel('payer:' + cat.id, v))));
    body.appendChild(extras);
    if (cat.tip) body.appendChild(h('p.tiny.muted', { style: { marginBottom: 0 } }, cat.tip));

    const d = UI.fold('cat-' + cat.id, summary, body, { cls: 'cat-card', open: false });
    return d;
  }

  function assumptions(sel, r) {
    const gl = r.gn;
    const set = (k) => (v) => S().setSel(k, v);
    const guestBox = h('div.form-grid',
      UI.field('Guest numbers from', UI.seg([{ value: 'list', label: 'Guest lists' }, { value: 'manual', label: 'Manual' }], sel.guestMode || 'list', set('guestMode'))),
      sel.guestMode === 'manual'
        ? [UI.field('Groom-side guests', UI.input('number', sel.manualGroom, set('manualGroom'), { min: '0', step: '10' })),
          UI.field('Bride-side guests', UI.input('number', sel.manualBride, set('manualBride'), { min: '0', step: '10' }))]
        : h('div.small.ink2', { style: { alignSelf: 'end' } }, `Expected from lists: groom ${Math.round(gl.listGroom.expected)}, bride ${Math.round(gl.listBride.expected)} (invited ${gl.listGroom.invited + gl.listBride.invited}).`),
      UI.field('Minimum guarantee (보증인원)', UI.input('number', sel.minGuests, set('minGuests'), { min: '0', step: '10', placeholder: gl.minGuests ? 'venue minimum ' + gl.minGuests : 'none published' }), 'Blank = the venue’s rule'));
    const giftBox = h('div.form-grid',
      UI.field('축의금 per envelope', UI.moneyInput(sel.giftAmount, set('giftAmount'))),
      UI.field('Guests per envelope', UI.input('number', sel.personsPerEnvelope, set('personsPerEnvelope'), { min: '1', step: '0.1' }), 'Couples/families share one'),
      UI.field('Non-attendees who send money (%)', UI.input('number', sel.remoteGiftRate, set('remoteGiftRate'), { min: '0', max: '100', step: '5' })),
      UI.field('Amount sent without attending', UI.moneyInput(sel.remoteGiftAmount, set('remoteGiftAmount'))),
      UI.field('Count parents’ guests’ gifts', UI.seg([{ value: true, label: 'Yes' }, { value: false, label: 'No' }], sel.includeParentsGifts !== false, set('includeParentsGifts')), 'Often kept by parents'));
    const fx = S().setting('fx');
    const fxInput = UI.input('number', fx, (v) => S().setSetting('fx', v), { min: '500', step: '1', style: { width: '110px' } });
    const fxBtn = h('button.btn.sm', { type: 'button', on: { click: () => WP.updateFx(fxBtn) } }, 'Update rate');
    const otherBox = h('div.form-grid',
      UI.field('Price level', UI.seg([{ value: 'low', label: 'Low' }, { value: 'typ', label: 'Typical' }, { value: 'high', label: 'High' }], sel.level || 'typ', set('level'))),
      UI.field('Contingency (%)', UI.input('number', sel.contingencyPct, set('contingencyPct'), { min: '0', max: '50', step: '1' }), '추가금 and surprises'),
      UI.field('KRW per USD', h('span', { style: { display: 'flex', gap: '6px' } }, fxInput, fxBtn), S().setting('fxDate') ? 'Rate from ' + S().setting('fxDate') : null),
      UI.field('Use booked vendor quotes', UI.seg([{ value: true, label: 'Yes' }, { value: false, label: 'No' }], !!sel.useBooked, set('useBooked')), 'Vendors marked Booked replace estimates'));
    return h('div.grid.cols-3',
      UI.card('Guests · 하객', guestBox, { h: 'h3' }),
      UI.card('Gift money · 축의금', giftBox, { h: 'h3' }),
      UI.card('Prices · 기준', otherBox, { h: 'h3' }));
  }

  WP.updateFx = async function (btn) {
    if (btn) btn.disabled = true;
    try {
      const res = await fetch('https://api.frankfurter.dev/v1/latest?from=USD&to=KRW', { cache: 'no-store' });
      const j = await res.json();
      const rate = j && j.rates && j.rates.KRW;
      if (!rate) throw new Error('no rate');
      S().setSetting('fx', Math.round(rate));
      S().setSetting('fxDate', j.date);
      UI.toast(`1 USD = ${Math.round(rate).toLocaleString()} KRW (ECB, ${j.date})`);
    } catch (e) {
      UI.toast('Could not fetch the rate. Type it in instead.', { err: true });
    } finally { if (btn) btn.disabled = false; }
  };

  function summaryPanel(r) {
    const g = r.gn;
    const groups = C.groups().map((gr) => ({ label: gr.en, value: r.byGroup[gr.id] || 0, color: groupColor(gr.id) })).filter((x) => x.value > 0);
    if (r.contingency) groups.push({ label: 'Contingency', value: r.contingency, color: 'var(--line-strong)' });
    const top = r.items.filter((i) => i.amount > 0).sort((a, b) => b.amount - a.amount).slice(0, 6);
    const warn = g.shortfall > 0 ? h('div.note-box.warn.small', { style: { margin: '8px 0' } }, `Expected guests (${g.total}) are below the minimum guarantee (${g.minGuests}). You pay for ${g.shortfall} meals nobody eats.`) : null;
    return h('div.calc-summary',
      h('div.card',
        h('div.small.ink2', 'Estimated total · 총 예상 비용'),
        h('div.sum-total', U.krw(r.total)),
        h('div.muted', U.showUSD() ? U.usd(r.total) + ' at ' + U.fx().toLocaleString() + ' KRW/USD' : ''),
        h('div.small.ink2', { style: { marginTop: '4px' } }, `Range ${U.krw(r.low)} – ${U.krw(r.high)} (low / high prices)`),
        warn,
        h('div.divider'),
        h('div.sum-row', h('span', 'Guests expected / billed'), h('span.v', `${g.total} / ${g.billed}`)),
        h('div.sum-row', h('span', 'Cost per attending guest'), h('span.v', U.krw(r.perGuest))),
        h('div.sum-row', h('span', '축의금 estimate'), h('span.v', '− ' + U.krw(r.gifts.total))),
        h('div.sum-row.big', h('strong', 'Net after 축의금'), h('span.v', U.money(r.net))),
        h('div.divider'),
        h('div.small', { style: { fontWeight: 600, marginBottom: '4px' } }, 'Who pays · 분담'),
        h('div.sum-row', h('span', 'Couple'), h('span.v', U.krw(r.byPayer.couple))),
        h('div.sum-row', h('span', 'Groom side'), h('span.v', U.krw(r.byPayer.groom))),
        h('div.sum-row', h('span', 'Bride side'), h('span.v', U.krw(r.byPayer.bride))),
        h('div.small.muted', `축의금: groom side ≈ ${U.krw(r.gifts.groom.total)}, bride side ≈ ${U.krw(r.gifts.bride.total)}`),
        h('div.divider'),
        h('div.small', { style: { fontWeight: 600 } }, 'By group'),
        UI.hbars(groups),
        h('div.small', { style: { fontWeight: 600, marginTop: '10px' } }, 'Biggest items'),
        h('ul.list', top.map((i) => h('li', h('span.swatch', { style: { background: groupColor(i.group) } }), h('span', i.cat.en), h('span.when.num', U.krw(i.amount))))),
        h('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '10px' } },
          h('button.btn.sm', { type: 'button', on: { click: () => copySummary(r) } }, 'Copy summary'),
          h('button.btn.sm', { type: 'button', on: { click: () => saveScenario() } }, 'Save as scenario'))));
  }

  function copySummary(r) {
    const lines = [`[결혼 예산] ${U.krw(r.total)} (${U.usd(r.total)}), 축의금 후 ${U.krw(r.net)}`, `하객 ${r.gn.total}명 / 보증 ${r.gn.billed}명`];
    r.items.filter((i) => i.amount > 0).forEach((i) => lines.push(`- ${i.cat.ko || i.cat.en}: ${i.lines.map((l) => l.opt.ko || l.opt.en).join(', ')} … ${U.krw(i.amount)}`));
    if (r.contingency) lines.push(`- 예비비: ${U.krw(r.contingency)}`);
    const text = lines.join('\n');
    (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(() => UI.toast('Copied. Paste it into KakaoTalk or email.'), () => UI.modal({ title: 'Summary', body: h('textarea', { rows: 12, value: text }), actions: [{ label: 'Close' }] }));
  }

  async function saveScenario() {
    const name = await UI.prompt('Save current choices as a scenario', { placeholder: 'e.g. SNU 17:00, mid-range 스드메', ok: 'Save' });
    if (name == null) return;
    S().upsert('scenarios', { id: U.uid('sc-'), name: name || 'Scenario', selection: S().selection(), notes: '' });
    UI.toast('Scenario saved. Compare it on Scenarios & combos.');
  }
  WP.saveScenario = saveScenario;

  WP.pages.budget = {
    render(view) {
      const sel = C.resolve(S().selection());
      const ov = S().overrides();
      const r = C.compute(sel, ov);
      const venueId = C.venueIdOf(sel);
      const scen = S().list('scenarios');
      const loadSel = UI.select([{ value: '', label: 'Load a scenario…' }].concat(scen.map((s) => ({ value: s.id, label: s.name }))), '', async (id) => {
        const sc = S().find('scenarios', id);
        if (sc && await UI.confirm(`Replace the current calculator choices with “${sc.name}”?`)) {
          Object.entries(C.fullSelection(sc.selection)).forEach(([k, v]) => S().setKV('selection', k, v, { silent: true }));
          S().changed('selection');
        } else WP.render();
      });
      view.appendChild(UI.pageHead('Budget calculator', '예산 계산기',
        'Choose one option per category. Prices are researched (Nov 2026) and editable: type your own quote on any option. Totals update immediately and are shared with your partner.',
        [loadSel, h('button.btn', { type: 'button', on: { click: saveScenario } }, 'Save as scenario'), h('button.btn', { type: 'button', on: { click: () => WP.go('scenarios') } }, 'Compare combinations →')]));
      view.appendChild(assumptions(sel, r));

      const left = h('div');
      C.groups().forEach((g) => {
        const cats = r.items.filter((i) => i.group === g.id);
        if (!cats.length) return;
        const sub = U.sum(cats, (i) => i.amount);
        left.appendChild(h('div.section', { style: { marginTop: '18px' } },
          h('h2', { style: { display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1.05rem', margin: '0 0 8px' } }, h('span.swatch', { style: { background: groupColor(g.id), width: '12px', height: '12px' } }), g.en, h('span.muted.small', g.ko), h('span.num', { style: { marginLeft: 'auto', fontSize: '.95rem' } }, U.krw(sub))),
          cats.map((i) => categoryCard(i.cat, i, sel, ov, venueId))));
        left.lastChild.querySelectorAll('details.card + details.card').forEach((d) => (d.style.marginTop = '8px'));
      });
      left.appendChild(h('div.section', h('button.btn', { type: 'button', on: { click: addCustomOption } }, '+ Add your own option')));
      view.appendChild(h('div.calc-layout', { style: { marginTop: 'var(--gap)' } }, left, summaryPanel(r)));
    },
  };

  async function addCustomOption() {
    const cats = C.categories();
    const f = { cat: cats[0].id, en: '', ko: '', typ: null, unit: 'flat', venue: '' };
    const body = h('div.form-grid',
      UI.field('Category', UI.select(cats.map((c) => ({ value: c.id, label: c.en + ' · ' + c.ko })), f.cat, (v) => (f.cat = v))),
      UI.field('Name', UI.input('text', '', (v) => (f.en = v), { placeholder: 'e.g. Studio XYZ basic' })),
      UI.field('Korean name (optional)', UI.input('text', '', (v) => (f.ko = v))),
      UI.field('Price (KRW, or $ for USD)', UI.moneyInput(null, (v) => (f.typ = v))),
      UI.field('Unit', UI.select([{ value: 'flat', label: 'Flat' }, { value: 'perGuest', label: 'Per billed guest' }, { value: 'perUnit', label: 'Per item (set quantity)' }, { value: 'perTrip', label: 'Per trip' }], 'flat', (v) => (f.unit = v))));
    UI.modal({
      title: 'Add your own option', body,
      actions: [{ label: 'Cancel' }, { label: 'Add', primary: true, onClick: () => {
        if (!f.en || f.typ == null) { UI.toast('Name and price are required', { err: true }); return false; }
        const rec = S().upsert('customOptions', { id: U.uid('co-'), cat: f.cat, en: f.en, ko: f.ko, low: f.typ, typ: f.typ, high: f.typ, unit: f.unit, conf: 'med', note: 'Added by ' + S().whoLabel(S().who()) });
        const cat = C.cat(f.cat);
        if (cat.type === 'multi') S().setSel('cat:' + cat.id, (S().sel('cat:' + cat.id) || []).concat(rec.id));
        else S().setSel('cat:' + cat.id, rec.id);
      } }],
    });
  }
})();
