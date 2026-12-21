/* Budget: totals and who-pays on top, then one card per group with a clean line per category.
   Every choice looks the same (name + price basis); click it for options, sources, photos and your own quote. */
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
  function qtyText(item) {
    const l = item.lines[0];
    if (!l || !l.opt.unit || l.opt.unit === 'flat') return '';
    const n = Math.round(l.qty).toLocaleString();
    return { perGuest: n + ' guests', perAttendee: n + ' guests', perCard: n + ' cards', perTrip: '× ' + n + ' trips', perNight: '× ' + n + ' nights', perPerson: '× ' + n + ' people', perUnit: '× ' + n }[l.opt.unit] || n;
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
        h('div.drawer-title', { style: { marginBottom: '6px' } }, cat.en, ' ', h('span.muted', { style: { fontSize: '1rem', fontWeight: 500 } }, cat.ko || '')),
        cat.custom ? h('div.btn-row', { style: { marginBottom: '8px' } }, UI.tag('your own line', 'purple'),
          h('button.btn.ghost.sm', { type: 'button', on: { click: () => lineDialog(cat.group, cat, draw) } }, '✎ Rename / move'),
          h('button.btn.ghost.sm.danger', { type: 'button', on: { click: () => deleteLine(cat) } }, 'Delete line')) : null,
        h('div', { style: { display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' } },
          U.money2(item.skipped ? item.wouldBe : item.amount, { cls: 'big left' }),
          h('label.inline.small', UI.toggle(!item.skipped, (v) => set('skip:' + catId, v ? undefined : true), 'Include in budget'), item.skipped ? 'Ignored in totals' : 'Included in totals')),
        item.inactive ? h('div', { style: { marginTop: '10px' } }, UI.callout('📦', cat.inactiveText || 'Covered by your package.', 'info')) : null,
        cat.desc ? h('p.small.ink2', cat.desc) : null,
        C.isSeparate(cat.group) ? h('div.btn-row', { style: { marginBottom: '8px' } }, UI.tag('separate from the wedding', 'red'), cat.id === 'honeymoon' ? h('a.btn.ghost.sm', { href: '#/honeymoon' }, 'Open the Honeymoon page →') : null) : null,
        (cat.imgs || []).filter((x) => !x.venue || x.venue === C.venueIdOf(sel)).length ? h('div.cat-photos', cat.imgs.filter((x) => !x.venue || x.venue === C.venueIdOf(sel)).map((x) => h('figure', h('a', { href: x.url, target: '_blank', rel: 'noopener' }, h('img', { src: x.url, alt: x.caption, loading: 'lazy', referrerpolicy: 'no-referrer', on: { error: (e) => e.target.closest('figure').remove() } })), h('figcaption', x.caption, x.src ? [' ', UI.src(x.src)] : null)))) : null,
        h('h3', cat.type === 'multi' ? 'Options · pick any' : 'Options · pick one'),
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
            h('span.o-price', priceText(o, ov), U.showUSD() ? h('div.tiny.muted', { style: { textAlign: 'right', fontWeight: 400 } }, U.usd(C.priceOf(o, 'typ', ov).v) + unitShort(o)) : null),
            h('span.o-sub', o.custom ? null : UI.confLabel(o.conf), quoted ? UI.tag('your quote', 'blue') : null, o.custom ? UI.tag('added by you', 'purple') : null, UI.src(o.src),
              o.custom ? h('span', { style: { marginLeft: 'auto', display: 'inline-flex', gap: '2px' } },
                h('button.btn.ghost.sm', { type: 'button', title: 'Edit option', on: { click: (e) => { e.preventDefault(); e.stopPropagation(); optionDialog(catId, o, draw); } } }, '✎'),
                h('button.btn.ghost.sm.danger', { type: 'button', title: 'Delete option', on: { click: async (e) => { e.preventDefault(); e.stopPropagation(); if (await UI.confirm(`Delete the option “${o.en}”?`, { danger: true, ok: 'Delete' })) { S().remove('customOptions', o.id); draw(); } } } }, '✕')) : null),
            o.note ? h('span.o-sub', o.note) : null,
            o.img ? h('img.o-img', { src: o.img, alt: o.en, loading: 'lazy', referrerpolicy: 'no-referrer', on: { error: (e) => e.target.remove() } }) : null);
        })),
        h('button.todo-add', { type: 'button', style: { marginTop: '6px' }, on: { click: () => optionDialog(catId, null, draw) } }, '＋ Add an option'),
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

  /* ---------- your own options and lines ---------- */
  const UNITS = [{ value: 'flat', label: 'Flat amount' }, { value: 'perGuest', label: 'Per billed guest' }, { value: 'perPerson', label: 'Per person' }, { value: 'perUnit', label: 'Per item' }, { value: 'perTrip', label: 'Per trip' }, { value: 'perNight', label: 'Per night' }];
  const needsQty = (u) => ['perPerson', 'perUnit', 'perTrip', 'perNight'].includes(u);

  /** add or edit an option in a category (catId); after() redraws the caller */
  function optionDialog(catId, existing, after) {
    const cat = C.cat(catId);
    const f = existing ? { en: existing.en, ko: existing.ko || '', typ: existing.typ, unit: existing.unit || 'flat', qty: existing.qty || 1, note: existing.note || '' } : { en: '', ko: '', typ: null, unit: 'flat', qty: 1, note: '' };
    const qtyField = UI.field('Quantity', UI.input('number', f.qty, (v) => (f.qty = v), { min: '0', step: '1' }));
    qtyField.style.display = needsQty(f.unit) ? '' : 'none';
    UI.modal({
      title: (existing ? 'Edit option · ' : 'Add an option · ') + cat.en, width: '460px',
      body: h('div.stack',
        UI.field('Name', UI.input('text', f.en, (v) => (f.en = v), { placeholder: 'e.g. Studio XYZ basic, or the quote you got' })),
        UI.field('Korean name (optional)', UI.input('text', f.ko, (v) => (f.ko = v))),
        UI.field('Price', UI.moneyInput(f.typ, (v) => (f.typ = v), { placeholder: 'e.g. 150만, $1,200, €850, CHF 120' })),
        UI.field('Unit', UI.select(UNITS, f.unit, (v) => { f.unit = v; qtyField.style.display = needsQty(v) ? '' : 'none'; })),
        qtyField,
        UI.field('Note (optional)', UI.input('text', f.note, (v) => (f.note = v), { placeholder: 'What’s included, contact, link…' }))),
      actions: [{ label: 'Cancel' }, { label: existing ? 'Save' : 'Add', primary: true, onClick: () => {
        if (!f.en.trim() || f.typ == null) { UI.toast('Name and price are required', { err: true }); return false; }
        const rec = { en: f.en.trim(), ko: f.ko.trim(), low: f.typ, typ: f.typ, high: f.typ, unit: f.unit, qty: needsQty(f.unit) ? U.num(f.qty, 1) : undefined, note: f.note.trim() };
        if (existing) S().patch('customOptions', existing.id, rec, { silent: true });
        else {
          const o = S().upsert('customOptions', Object.assign({ id: U.uid('co-'), cat: catId }, rec), { silent: true });
          S().setKV('selection', 'cat:' + catId, cat.type === 'multi' ? (S().sel('cat:' + catId) || []).concat(o.id) : o.id, { silent: true });
        }
        after ? after() : WP.render();
      } }],
    });
  }

  /** add (or rename/move) a budget line; a new line can start with its first price */
  function lineDialog(groupId, existing, after) {
    const f = existing ? { en: existing.en, ko: existing.ko || '', group: existing.group || 'other', payer: existing.payer || 'couple', type: existing.type || 'single' } : { en: '', ko: '', group: groupId || 'other', payer: 'couple', type: 'single', amount: null, unit: 'flat', qty: 1 };
    const qtyField = UI.field('Quantity', UI.input('number', 1, (v) => (f.qty = v), { min: '0', step: '1' }));
    qtyField.style.display = 'none';
    UI.modal({
      title: existing ? 'Rename or move line' : 'Add a cost line', width: '480px',
      body: h('div.stack',
        UI.field('Line name', UI.input('text', f.en, (v) => (f.en = v), { placeholder: 'e.g. Wedding car, Hair trial, Pre-wedding dinner' })),
        UI.field('Korean name (optional)', UI.input('text', f.ko, (v) => (f.ko = v), { placeholder: '예: 웨딩카' })),
        UI.field('Group', UI.select(C.groups().map((g) => ({ value: g.id, label: g.en + ' · ' + g.ko })), f.group, (v) => (f.group = v))),
        existing ? null : UI.field('Amount (optional, you can add options later)', UI.moneyInput(null, (v) => (f.amount = v), { placeholder: 'e.g. 50만, $300, €120' })),
        existing ? null : UI.field('Unit', UI.select(UNITS, 'flat', (v) => { f.unit = v; qtyField.style.display = needsQty(v) ? '' : 'none'; })),
        existing ? null : qtyField,
        UI.field('Who pays', UI.select(WP.PAYER_OPTS, f.payer, (v) => (f.payer = v))),
        UI.field('Options', UI.seg([{ value: 'single', label: 'Pick one' }, { value: 'multi', label: 'Pick any (add-ons)' }], f.type, (v) => (f.type = v)))),
      actions: [{ label: 'Cancel' }, { label: existing ? 'Save' : 'Add line', primary: true, onClick: () => {
        if (!f.en.trim()) { UI.toast('Give the line a name', { err: true }); return false; }
        if (existing) { S().patch('customCats', existing.id, { en: f.en.trim(), ko: f.ko.trim(), group: f.group, payer: f.payer, type: f.type }, { silent: true }); after ? after() : WP.render(); return; }
        const cc = S().upsert('customCats', { id: U.uid('cc-'), en: f.en.trim(), ko: f.ko.trim(), group: f.group, payer: f.payer, type: f.type }, { silent: true });
        if (f.amount != null) {
          const o = S().upsert('customOptions', { id: U.uid('co-'), cat: cc.id, en: f.en.trim(), low: f.amount, typ: f.amount, high: f.amount, unit: f.unit, qty: needsQty(f.unit) ? U.num(f.qty, 1) : undefined, note: 'Added by ' + S().whoLabel(S().who()) }, { silent: true });
          S().setKV('selection', 'cat:' + cc.id, f.type === 'multi' ? [o.id] : o.id, { silent: true });
        }
        S().changed('customCats');
        UI.toast('Line added to ' + C.group(f.group).en);
        if (f.amount == null) setTimeout(() => openCat(cc.id), 50);
      } }],
    });
  }

  async function deleteLine(cat) {
    if (!(await UI.confirm(`Delete the line “${cat.en}” and its options?`, { danger: true, ok: 'Delete' }))) return;
    S().list('customOptions').filter((o) => o.cat === cat.id).forEach((o) => S().remove('customOptions', o.id));
    ['cat:', 'payer:', 'skip:'].forEach((k) => S().setKV('selection', k + cat.id, undefined, { silent: true }));
    S().remove('customCats', cat.id);
    UI.closeDrawers();
    UI.toast('Line deleted');
  }
  WP.addBudgetLine = lineDialog;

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
          ['Show USD', UI.toggle(S().setting('showUSD') !== false, (v) => { S().setKV('settings', 'showUSD', v, { silent: true }); draw(); })],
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
      const j = await (await fetch('https://api.frankfurter.dev/v1/latest?from=KRW&to=USD,EUR,CHF', { cache: 'no-store' })).json();
      if (!j.rates || !j.rates.USD) throw new Error('no rate');
      const inv = (x) => Math.round(1 / x);
      S().setKV('settings', 'fx', inv(j.rates.USD), { silent: true });
      S().setKV('settings', 'fxEUR', inv(j.rates.EUR), { silent: true });
      S().setKV('settings', 'fxCHF', inv(j.rates.CHF), { silent: true });
      S().setKV('settings', 'fxDate', j.date, { silent: true });
      UI.toast(`$1 = ${inv(j.rates.USD).toLocaleString()}원 · €1 = ${inv(j.rates.EUR).toLocaleString()}원 · CHF 1 = ${inv(j.rates.CHF).toLocaleString()}원 (${j.date})`);
    } catch (e) { UI.toast('Could not fetch the rate', { err: true }); }
    finally { if (btn) btn.disabled = false; }
  };

  /* ---------- top: totals, split, who pays ---------- */
  function segbar(r, thin) {
    const parts = C.weddingGroups().map((g) => ({ g, v: r.byGroup[g.id] || 0 })).filter((x) => x.v > 0);
    const tot = U.sum(parts, (x) => x.v) || 1;
    return h('div.segbar' + (thin ? '.thin' : ''), parts.map((x) => {
      const pct = Math.round(100 * x.v / tot);
      const seg = h('div', { style: { flex: String(x.v), background: groupColor(x.g.id) }, tabindex: thin ? null : '0' }, !thin && pct >= 8 ? pct + '%' : '');
      UI.tip(seg, () => h('div', h('strong', x.g.en), h('div', U.moneyText(x.v)), h('div.muted', pct + '% of the wedding')));
      return seg;
    }));
  }
  WP.budgetSegbar = segbar;

  function topCards(r) {
    const g = r.gn, W = r.wedding, H = r.honeymoon;
    const skipped = r.items.filter((i) => i.skipped);
    const payRow = (label, color, v) => h('div.sum-row', { style: { alignItems: 'center' } }, h('span.pill.c-' + color, label), U.money2(v));
    const hm = H.items.find((i) => i.cat.id === 'honeymoon');
    const hmOpt = hm && hm.lines[0] && hm.lines[0].opt;
    const hmT = WP.honeymoonTotals ? WP.honeymoonTotals() : null;
    const hmSource = !hm ? '' : hm.skipped ? 'Left out of the totals' : !hmOpt ? 'Nothing picked' : hm.lines[0].quoted ? 'Your number' : hmOpt.fromPlan ? 'From the Honeymoon page' : 'Estimate · ' + hmOpt.en;
    const extraHm = H.items.filter((i) => i.cat.id !== 'honeymoon' && i.amount > 0);
    return h('div.budget-top',
      h('div.card.bt-main',
        h('div.card-label', '💍 Wedding'),
        U.money2(W.total, { cls: 'big left' }),
        h('div.tiny.muted', `range ${U.krw(W.low)}–${U.krw(W.high)}` + (W.contingency ? ` · incl. ${r.sel.contingencyPct}% buffer` : '')),
        segbar(r),
        UI.legend(C.weddingGroups().filter((x) => r.byGroup[x.id] > 0).map((x) => ({ label: x.en, color: groupColor(x.id) })))),
      h('div.card.bt-hm',
        h('div.card-label', '🌴 Honeymoon'),
        U.money2(H.total, { cls: 'big left' }),
        h('div.tiny.muted', hmSource + (extraHm.length ? ` · plus ${extraHm.length} line${extraHm.length > 1 ? 's' : ''} you added` : '')),
        hmT ? h('div.tiny.muted', `Cash only · ${hmT.nights} nights, ${Math.round(hmT.amexPts / 1000)}k miles + ${Math.round(hmT.hyattPts / 1000)}k Hyatt pts on points`) : null,
        h('div.divider'),
        h('div.sum-row', h('span.muted', 'Both together'), h('span.v', U.krw(r.total))),
        h('div.btn-row', { style: { marginTop: '6px' } },
          h('a.btn.ghost.sm', { href: '#/honeymoon' }, 'Plan it →'),
          hm && hmOpt && !hmOpt.fromPlan && !hm.lines[0].quoted ? h('button.btn.ghost.sm', { type: 'button', title: 'Use the itemized total from the Honeymoon page', on: { click: () => S().setSel('cat:honeymoon', 'hm-plan') } }, 'Use the plan’s total') : null)),
      h('div.card',
        h('div.card-label', 'Wedding after 축의금'),
        U.money2(r.net, { cls: 'big left' }),
        h('div.divider'),
        h('div.sum-row', h('span.muted', '축의금 estimate'), h('span.v', '− ' + U.krw(r.gifts.total))),
        h('div.sum-row', h('span.muted', 'Guests expected / billed'), h('span.v', `${g.total} / ${g.billed}`)),
        h('div.sum-row', h('span.muted', 'Wedding per guest'), h('span.v', U.krw(r.perGuest)))),
      h('div.card',
        h('div.card-label', 'Who pays for the wedding'),
        h('div.stack', { style: { gap: '6px', marginTop: '6px' } }, payRow('Couple', 'purple', W.byPayer.couple), payRow('Groom side', 'blue', W.byPayer.groom), payRow('Bride side', 'pink', W.byPayer.bride)),
        h('div.tiny.muted', { style: { marginTop: '8px' } }, `축의금 · groom side ≈ ${U.krw(r.gifts.groom.total)}, bride side ≈ ${U.krw(r.gifts.bride.total)}`),
        H.total ? h('div.tiny.muted', { style: { marginTop: '4px' } }, 'Honeymoon · ' + ['couple', 'groom', 'bride'].filter((k) => H.byPayer[k] > 0).map((k) => ({ couple: 'couple', groom: 'groom side', bride: 'bride side' }[k] + ' ' + U.krw(H.byPayer[k]))).join(', ')) : null,
        skipped.length ? h('div.tiny.muted', { style: { marginTop: '4px' } }, `${skipped.length} row${skipped.length > 1 ? 's' : ''} ignored (${U.krw(U.sum(skipped, (i) => i.wouldBe))})`) : null));
  }

  /* ---------- sections ---------- */
  function choiceCell(i, r) {
    const cat = i.cat;
    if (i.inactive) return h('button.choice.muted', { type: 'button', on: { click: () => openCat(cat.id) } }, h('span.c-main', h('span.c-name', 'Included in 스드메 package')), h('span.chev', '›'));
    let name, sub;
    if (!i.lines.length) { name = cat.type === 'multi' ? 'None selected' : '—'; sub = h('span', cat.type === 'multi' ? 'Click to add upgrades' : ''); }
    else if (i.lines.length === 1) {
      const o = i.lines[0].opt;
      name = o.en;
      sub = h('span', UI.conf(o.custom ? null : o.conf), i.lines[0].quoted ? 'your quote' : priceText(o, S().overrides()));
    } else { name = i.lines.map((l) => l.opt.en).join(', '); sub = h('span', i.lines.length + ' selected'); }
    return h('button.choice' + (!i.lines.length ? '.muted' : ''), { type: 'button', title: name, on: { click: () => openCat(cat.id) } }, h('span.c-main', h('span.c-name', name), h('span.c-sub', sub)), h('span.chev', '›'));
  }

  function section(g, items, r) {
    const key = 'grp:budget:' + g.id;
    const coll = (S().prefs().collapsed || {})[key];
    const sub = U.sum(items, (i) => i.amount);
    const head = h('div.bsec-head', { role: 'button', tabindex: '0', 'aria-expanded': String(!coll) },
      h('span.caret', '▸'), h('span.gbar', { style: { background: groupColor(g.id) } }),
      h('div', h('h3', g.en, ' ', h('span.ko', g.ko)), h('div.tiny.muted', `${items.filter((i) => i.amount > 0).length} of ${items.length} ${items.length === 1 ? 'line' : 'lines'} · ` + (g.separate ? 'not part of the wedding total' : `${Math.round(100 * sub / Math.max(1, r.wedding.subtotal))}% of the wedding`))),
      h('span.right', U.money2(sub)));
    const toggle = () => { const c = Object.assign({}, S().prefs().collapsed || {}); c[key] = !coll; S().prefs().collapsed = c; U.lsSet('wp.prefs.v1', S().prefs()); WP.render(); };
    head.addEventListener('click', toggle);
    head.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
    const table = coll ? null : h('table.grid.sheet',
      h('colgroup', h('col', { style: { width: '52px' } }), h('col', { style: { width: '24%' } }), h('col'), h('col', { style: { width: '104px' } }), h('col', { style: { width: '130px' } }), h('col', { style: { width: '132px' } })),
      h('thead', h('tr', h('th', { title: 'Include in totals' }, '✓'), h('th', 'Item'), h('th', 'Choice'), h('th', { style: { textAlign: 'right' } }, 'Quantity'), h('th', { style: { textAlign: 'right' } }, 'Amount'), h('th', 'Who pays'))),
      h('tbody', items.map((i) => {
        const cat = i.cat;
        const quoted = i.lines.some((l) => l.quoted) || i.usedBooked;
        return h('tr' + (i.skipped ? '.skipped' : ''),
          h('td', h('div.inc', h('input', { type: 'checkbox', checked: !i.skipped, title: i.skipped ? 'Ignored in totals: tick to include' : 'Included: untick to ignore', 'aria-label': 'Include ' + cat.en, on: { change: (e) => S().setSel('skip:' + cat.id, e.target.checked ? undefined : true) } }))),
          h('td', h('div.cell-item', { on: { click: () => openCat(cat.id) } }, h('span.nm', cat.en, cat.custom ? h('span.pill.c-purple', { style: { height: '16px', fontSize: '.64rem', marginLeft: '6px', verticalAlign: 'middle' } }, 'yours') : null), h('span.ko', cat.ko || ''))),
          h('td', { style: { padding: '0 4px' } }, choiceCell(i, r)),
          h('td.num.muted.small', qtyText(i)),
          h('td.num', (i.amount || i.wouldBe) ? U.money2(i.skipped ? i.wouldBe : i.amount) : h('span.muted', '—'), quoted ? h('div', h('span.pill.c-blue', { style: { height: '17px', fontSize: '.68rem' } }, i.usedBooked ? 'booked' : 'quote')) : null),
          h('td.c-pill', UI.pillSelect(WP.PAYER_OPTS, i.payer, (v) => S().setSel('payer:' + cat.id, v), { label: 'Who pays' })));
      }).concat([h('tr.add-row', { on: { click: () => lineDialog(g.id) } }, h('td', { colspan: 6 }, '＋ Add a line to ' + g.en))])));
    return h('section.bsec' + (coll ? '' : '.open'), head, table ? h('div', { style: { overflowX: 'auto' } }, table) : null);
  }

  function copySummary(r) {
    const row = (i) => `- ${i.cat.ko || i.cat.en}: ${i.lines.map((l) => l.opt.ko || l.opt.en).join(', ')} … ${U.krw(i.amount)}`;
    const lines = [`[결혼식 예산] ${U.krw(r.wedding.total)} (${U.usd(r.wedding.total)}) · 축의금 후 ${U.krw(r.net)}`, `하객 ${r.gn.total}명 / 보증 ${r.gn.billed}명`];
    r.wedding.items.filter((i) => i.amount > 0).forEach((i) => lines.push(row(i)));
    if (r.honeymoon.total) { lines.push('', `[신혼여행] ${U.krw(r.honeymoon.total)} (${U.usd(r.honeymoon.total)})`); r.honeymoon.items.filter((i) => i.amount > 0).forEach((i) => lines.push(row(i))); lines.push('', `합계 ${U.krw(r.total)}`); }
    (navigator.clipboard ? navigator.clipboard.writeText(lines.join('\n')) : Promise.reject()).then(() => UI.toast('Copied for KakaoTalk'), () => UI.toast('Copy failed', { err: true }));
  }

  async function saveScenario() {
    const name = await UI.prompt('Save as scenario', { placeholder: 'e.g. SNU 17:00, mid-range 스드메' });
    if (name == null) return;
    S().upsert('scenarios', { id: U.uid('sc-'), name: name || 'Scenario', selection: S().selection(), notes: '' });
    UI.toast('Saved. Compare it on Scenarios.');
  }
  WP.saveScenario = saveScenario;
  WP.openBudgetCat = openCat;

  function addCustomOption() {
    let cat = C.categories()[0].id;
    UI.modal({
      title: 'Add an option to…', width: '420px',
      body: UI.field('Category', UI.select(C.categories().map((c) => ({ value: c.id, label: C.group(c.group).en + ' › ' + c.en })), cat, (v) => (cat = v))),
      actions: [{ label: 'Cancel' }, { label: 'Next', primary: true, onClick: () => { setTimeout(() => optionDialog(cat, null, () => WP.render()), 0); } }],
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
      view.appendChild(UI.pageHead('💰', 'Budget', '예산', 'Totals first, then one line per item. Click any line for options, sources and your own quote.',
        [load, h('button.btn', { type: 'button', on: { click: () => lineDialog('other') } }, '＋ Add a line'), h('button.btn', { type: 'button', on: { click: saveScenario } }, 'Save as scenario'), h('button.btn.ghost', { type: 'button', on: { click: () => copySummary(r) } }, 'Copy summary')]));
      view.appendChild(topCards(r));
      const g = r.gn;
      view.appendChild(h('div.chips', { style: { margin: '4px 0 16px' } },
        h('span.small.muted', { style: { alignSelf: 'center', marginRight: '4px' } }, 'Assumptions'),
        h('button.chip', { type: 'button', on: { click: openAssumptions } }, '👥 ', h('b', String(g.total)), ' guests', g.billed > g.total ? ` · billed ${g.billed}` : ''),
        h('button.chip', { type: 'button', on: { click: openAssumptions } }, '💵 ', h('b', { low: 'Low', typ: 'Typical', high: 'High' }[sel.level || 'typ']), ' prices'),
        h('button.chip', { type: 'button', on: { click: openAssumptions } }, '🧧 ', h('b', U.krw(sel.giftAmount)), ' per envelope'),
        h('button.chip', { type: 'button', on: { click: openAssumptions } }, '🛟 ', h('b', (sel.contingencyPct || 0) + '%'), ' buffer'),
        h('button.chip', { type: 'button', on: { click: openAssumptions } }, '💱 $1 = ', h('b', U.num(S().setting('fx'), 0).toLocaleString() + '원')),
        sel.useBooked ? h('button.chip', { type: 'button', on: { click: openAssumptions } }, '📌 ', h('b', 'booked quotes on')) : null));
      C.weddingGroups().forEach((grp) => { const items = r.items.filter((i) => i.group === grp.id); if (items.length) view.appendChild(section(grp, items, r)); });
      const sep = C.groups().filter((grp) => grp.separate && r.items.some((i) => i.group === grp.id));
      if (sep.length) {
        view.appendChild(h('div.bsep', h('span.bsep-l', '🌴 After the wedding'), h('span.muted', 'Counted on its own, not in the wedding total, 축의금 or per-guest cost')));
        sep.forEach((grp) => view.appendChild(section(grp, r.items.filter((i) => i.group === grp.id), r)));
      }
      view.appendChild(h('div.btn-row', h('button.btn.sm', { type: 'button', on: { click: () => lineDialog('other') } }, '＋ Add a cost line'), h('button.btn.ghost.sm', { type: 'button', on: { click: addCustomOption } }, '＋ Add an option to a category'), h('a.btn.ghost.sm', { href: '#/scenarios' }, 'Compare scenarios →')));
    },
  };
})();
