/* Budget engine: catalog access, selection resolution, totals, gifts, combinations. Pure functions over (selection, overrides). */
(function () {
  const WP = (window.WP = window.WP || {});
  const U = WP.util;
  const C = (WP.calc = {});

  /* ---------- catalog (built-in + user custom options) ---------- */
  /** built-in categories plus lines the couple added themselves (customCats) */
  C.categories = function () {
    const custom = WP.store && WP.store.state ? WP.store.list('customCats').map((c) => Object.assign({ custom: true, options: [], type: 'single', payer: 'couple', group: 'other' }, c)) : [];
    return WP.DEFAULTS.catalog.categories.concat(custom);
  };
  C.groups = () => WP.DEFAULTS.catalog.groups;
  /** groups kept apart from the wedding (the honeymoon) */
  C.isSeparate = (gid) => !!(C.groups().find((g) => g.id === gid) || {}).separate;
  C.weddingGroups = () => C.groups().filter((g) => !g.separate);
  C.cat = (id) => C.categories().find((c) => c.id === id);
  C.group = (id) => C.groups().find((g) => g.id === id);

  C.options = function (catId) {
    const cat = C.cat(catId);
    const builtin = cat ? cat.options : [];
    const custom = WP.store ? WP.store.list('customOptions').filter((o) => o.cat === catId).map((o) => Object.assign({ custom: true }, o)) : [];
    return builtin.concat(custom);
  };
  C.option = function (catId, optId) { return C.options(catId).find((o) => o.id === optId) || null; };
  C.allOptions = () => C.categories().flatMap((c) => C.options(c.id).map((o) => Object.assign({ cat: c.id }, o)));

  C.venueIdOf = function (sel) {
    const v = C.option('venue', sel['cat:venue']);
    return v ? v.venueId || v.id : null;
  };
  /** options available for a category given the selected venue */
  C.knownVenues = () => (WP.DEFAULTS.catalog.knownVenues || []);
  /** venue-specific options carry venue: 'snu' | 'sarang' | 'other' (= any venue you add yourself) */
  C.fitsVenue = function (o, venueId) {
    if (!o.venue) return true;
    if (o.venue === 'other') return !C.knownVenues().includes(venueId);
    return o.venue === venueId;
  };
  C.availableOptions = function (catId, venueId) {
    return C.options(catId).filter((o) => C.fitsVenue(o, venueId));
  };

  /** fill defaults and repair choices that do not fit the selected venue */
  C.resolve = function (selIn) {
    const sel = Object.assign({}, WP.DEFAULTS.selectionDefaults || {}, selIn || {});
    if (!C.option('venue', sel['cat:venue'])) sel['cat:venue'] = C.cat('venue').dflt;
    const venueId = C.venueIdOf(sel);
    for (const cat of C.categories()) {
      const key = 'cat:' + cat.id;
      const avail = C.availableOptions(cat.id, venueId);
      if (cat.type === 'multi') {
        let v = Array.isArray(sel[key]) ? sel[key] : (cat.dflt || []);
        v = v.filter((id) => avail.some((o) => o.id === id));
        sel[key] = v;
      } else {
        if (!avail.some((o) => o.id === sel[key])) {
          const pick = avail.find((o) => o.dfltFor === venueId) || avail.find((o) => o.id === cat.dflt) || avail[0];
          sel[key] = pick ? pick.id : null;
        }
      }
    }
    return sel;
  };

  /** a category can depend on another (e.g. studio/dress/makeup only count when no 스드메 package covers them) */
  C.isActive = function (cat, sel) {
    if (!cat.when) return true;
    return cat.when.in.includes(sel['cat:' + cat.when.cat]);
  };

  /** full selection to store when loading a scenario or combination */
  C.fullSelection = function (partial) {
    const r = C.resolve(partial || {});
    const out = {};
    Object.keys(r).forEach((k) => { if (k.startsWith('cat:') || (partial && k in partial)) out[k] = r[k]; });
    return out;
  };

  /* ---------- guest numbers ---------- */
  C.guestStats = function (side) {
    const rows = WP.store.list('guests').filter((g) => !side || g.side === side);
    let invited = 0, expected = 0, yes = 0, no = 0, paper = 0, mobile = 0, giftsIn = 0, parentsExpected = 0, notAttending = 0;
    for (const g of rows) {
      const n = Math.max(0, U.num(g.size, 1));
      const p = g.rsvp === 'yes' ? 1 : g.rsvp === 'no' ? 0 : U.clamp(U.num(g.prob, 70), 0, 100) / 100;
      invited += n;
      expected += n * p;
      notAttending += n * (1 - p);
      if (g.group === 'parents') parentsExpected += n * p;
      if (g.rsvp === 'yes') yes += n;
      if (g.rsvp === 'no') no += n;
      if (g.invite === 'paper' || g.invite === 'both') paper += U.num(g.cards, 1);
      if (g.invite === 'mobile' || g.invite === 'both' || !g.invite) mobile += 1;
      giftsIn += U.num(g.gift, 0);
    }
    return { rows: rows.length, invited, expected, yes, no, paper, mobile, giftsIn, parentsExpected, notAttending };
  };

  C.guestNumbers = function (sel) {
    const g = C.guestStats('groom'), b = C.guestStats('bride');
    let groom = g.expected, bride = b.expected;
    if (sel.guestMode === 'manual') { groom = U.num(sel.manualGroom, 0); bride = U.num(sel.manualBride, 0); }
    groom = Math.round(groom); bride = Math.round(bride);
    const total = groom + bride;
    const venue = C.option('venue', sel['cat:venue']);
    const minGuests = sel.minGuests != null && sel.minGuests !== '' ? U.num(sel.minGuests) : (venue && venue.minGuests) || 0;
    const billed = Math.max(total, minGuests);
    const scale = (x, st) => (sel.guestMode === 'manual' ? (st.expected ? x / st.expected : 0) : 1);
    return {
      groom, bride, total, minGuests, billed,
      shortfall: Math.max(0, minGuests - total),
      groomShare: total ? groom / total : 0.5,
      notAttendingGroom: g.notAttending * scale(groom, g), notAttendingBride: b.notAttending * scale(bride, b),
      parentsGroom: g.parentsExpected * scale(groom, g), parentsBride: b.parentsExpected * scale(bride, b),
      paperCards: g.paper + b.paper, listGroom: g, listBride: b,
    };
  };

  /* ---------- prices ---------- */
  function toKRW(v, opt) { return opt.cur === 'USD' ? U.num(v) * U.fx() : U.num(v); }
  C.priceOf = function (opt, level, ov) {
    const o = ov && ov['price:' + opt.id];
    if (o != null && o !== '') return { v: U.num(o), quoted: true, low: U.num(o), high: U.num(o) };
    if (opt.fromPlan === 'honeymoon') { const v = WP.honeymoonTotals ? Math.round(WP.honeymoonTotals().cash) : 0; return { v, low: v, high: v, quoted: false, fromPlan: true }; }
    const pick = (lv) => toKRW(opt[lv] != null ? opt[lv] : opt.typ, opt);
    return { v: pick(level), low: pick('low'), high: pick('high'), quoted: false };
  };
  C.qtyOf = function (opt, sel, gn) {
    switch (opt.unit) {
      case 'perGuest': return gn.billed;
      case 'perAttendee': return gn.total;
      case 'perCard': return sel['qty:' + opt.id] != null ? U.num(sel['qty:' + opt.id]) : Math.max(opt.minQty || 0, gn.paperCards || opt.qty || 0);
      case 'perUnit':
      case 'perTrip':
      case 'perNight':
      case 'perPerson':
        return sel['qty:' + opt.id] != null ? U.num(sel['qty:' + opt.id]) : (opt.qty != null ? opt.qty : 1);
      default: return 1;
    }
  };
  C.unitLabel = function (opt) {
    return { perGuest: 'per guest (billed)', perAttendee: 'per attending guest', perCard: 'per card', perUnit: opt.qtyLabel || 'each', perTrip: 'per trip (both of you)', perNight: 'per night', perPerson: opt.qtyLabel || 'per person', flat: 'flat' }[opt.unit || 'flat'] || '';
  };

  /* ---------- main computation ---------- */
  C.compute = function (selIn, ov, opts = {}) {
    const sel = C.resolve(selIn);
    ov = ov || {};
    const level = opts.level || sel.level || 'typ';
    const gn = C.guestNumbers(sel);
    const items = [];
    const booked = opts.useBooked !== false && sel.useBooked ? bookedByCat() : {};

    for (const cat of C.categories()) {
      const key = 'cat:' + cat.id;
      if (!C.isActive(cat, sel)) { items.push({ cat, lines: [], amount: 0, low: 0, high: 0, payer: sel['payer:' + cat.id] || cat.payer || 'couple', group: cat.group, inactive: true, wouldBe: 0 }); continue; }
      const ids = cat.type === 'multi' ? sel[key] || [] : sel[key] ? [sel[key]] : [];
      const payer = sel['payer:' + cat.id] || cat.payer || 'couple';
      const lines = [];
      for (const id of ids) {
        const opt = C.option(cat.id, id);
        if (!opt) continue;
        const p = C.priceOf(opt, level, ov);
        const q = C.qtyOf(opt, sel, gn);
        lines.push({ opt, price: p.v, qty: q, amount: p.v * q, low: p.low * q, high: p.high * q, quoted: p.quoted });
      }
      let amount = U.sum(lines, (l) => l.amount), low = U.sum(lines, (l) => l.low), high = U.sum(lines, (l) => l.high);
      let usedBooked = false;
      if (booked[cat.id] && booked[cat.id] > 0) { amount = low = high = booked[cat.id]; usedBooked = true; }
      // "ignore this row": keep what it would cost for display, but leave it out of every total
      const skipped = !!sel['skip:' + cat.id];
      const wouldBe = amount;
      if (skipped) amount = low = high = 0;
      items.push({ cat, lines, amount, low, high, payer, group: cat.group, usedBooked, skipped, wouldBe });
    }

    // the wedding and the honeymoon are totalled apart; the buffer, 축의금 net and per-guest cost are the wedding's
    const part = (list, buffer) => {
      const sub = U.sum(list, (i) => i.amount), c = sub * buffer;
      return { items: list, subtotal: sub, contingency: c, total: sub + c, low: U.sum(list, (i) => i.low) * (1 + buffer), high: U.sum(list, (i) => i.high) * (1 + buffer) };
    };
    const pct = U.num(sel.contingencyPct, 0) / 100;
    const wedding = part(items.filter((i) => !C.isSeparate(i.group)), pct);
    const honeymoon = part(items.filter((i) => C.isSeparate(i.group)), 0);
    const subtotal = wedding.subtotal + honeymoon.subtotal;
    const contingency = wedding.contingency;
    const total = wedding.total + honeymoon.total;

    // payer split, for everything and for each part
    const split = (list, extraCouple) => {
      const b = { groom: 0, bride: 0, couple: extraCouple || 0 };
      list.forEach(({ payer, amount: amt }) => {
        if (payer === 'groom' || payer === 'bride' || payer === 'couple') b[payer] += amt;
        else if (payer === 'half') { b.groom += amt / 2; b.bride += amt / 2; }
        else if (payer === 'guests') { b.groom += amt * gn.groomShare; b.bride += amt * (1 - gn.groomShare); }
        else b.couple += amt;
      });
      return b;
    };
    wedding.byPayer = split(wedding.items, contingency);
    honeymoon.byPayer = split(honeymoon.items, 0);
    const byPayer = split(items, contingency);

    const byGroup = {};
    items.forEach((i) => { byGroup[i.group] = (byGroup[i.group] || 0) + i.amount; });

    const gifts = C.gifts(sel, gn);
    return {
      sel, level, gn, items, subtotal, contingency, total, wedding, honeymoon,
      low: wedding.low + honeymoon.low, high: wedding.high + honeymoon.high,
      byPayer, byGroup, gifts,
      net: wedding.total - gifts.total,
      perGuest: gn.total ? wedding.total / gn.total : 0,
    };
  };

  /** 축의금 estimate. Envelopes rather than people: couples and families share one envelope. */
  C.gifts = function (sel, gn) {
    const amt = U.num(sel.giftAmount, 100000);
    const perEnv = Math.max(1, U.num(sel.personsPerEnvelope, 1.4));
    const remoteRate = U.num(sel.remoteGiftRate, 30) / 100;
    const remoteAmt = U.num(sel.remoteGiftAmount, 50000);
    const includeParents = sel.includeParentsGifts !== false;
    const side = (att, parents, notAtt) => {
      const a = includeParents ? att : att - parents;
      const attending = (a / perEnv) * amt;
      const remote = notAtt * remoteRate * remoteAmt / perEnv;
      return { attending, remote, total: attending + remote, envelopes: a / perEnv + notAtt * remoteRate / perEnv };
    };
    const g = side(gn.groom, gn.parentsGroom, gn.notAttendingGroom);
    const b = side(gn.bride, gn.parentsBride, gn.notAttendingBride);
    return { groom: g, bride: b, total: g.total + b.total };
  };

  function bookedByCat() {
    const out = {};
    WP.store.list('vendors').forEach((v) => {
      if (v.status === 'booked' && U.num(v.quote) > 0 && v.cat) out[v.cat] = (out[v.cat] || 0) + U.num(v.quote);
    });
    return out;
  }

  /* ---------- combinations ---------- */
  /** dims: [{cat, ids:[...]}]. Venue-dependent options are only paired with their own venue. */
  C.combinations = function (baseSel, ov, dims, limit = 20000) {
    const order = dims.slice().sort((a, b) => (a.cat === 'venue' ? -1 : b.cat === 'venue' ? 1 : 0));
    const out = [];
    let truncated = false;
    const rec = (i, sel) => {
      if (out.length >= limit) { truncated = true; return; }
      if (i === order.length) {
        const r = C.compute(sel, ov);
        out.push({ sel: Object.assign({}, sel), total: r.total, wedding: r.wedding.total, honeymoon: r.honeymoon.total, net: r.net, low: r.low, high: r.high, byGroup: r.byGroup, billed: r.gn.billed });
        return;
      }
      const d = order[i];
      if (!C.isActive(C.cat(d.cat), C.resolve(sel))) { rec(i + 1, sel); return; } // covered by a package: varying it would only duplicate rows
      const venueId = C.venueIdOf(sel);
      let ids = d.ids.filter((id) => { const o = C.option(d.cat, id); return o && C.fitsVenue(o, venueId); });
      if (!ids.length) ids = [null]; // nothing chosen for this venue: let resolve() pick the venue default
      for (const id of ids) {
        const next = Object.assign({}, sel);
        if (id === null) delete next['cat:' + d.cat]; else next['cat:' + d.cat] = id;
        rec(i + 1, next);
      }
    };
    rec(0, Object.assign({}, baseSel));
    return { rows: out, truncated };
  };
  C.countCombinations = function (dims) {
    // upper bound (ignores venue filtering)
    return dims.reduce((n, d) => n * Math.max(1, d.ids.length), 1);
  };

  /** venue cost (rental + meals + flowers + venue extras) as a function of guest count, for the cost-vs-guests chart */
  C.venueCostCurve = function (baseSel, ov, venueOptId, counts) {
    return counts.map((n) => {
      const sel = Object.assign({}, baseSel, { 'cat:venue': venueOptId, guestMode: 'manual', manualGroom: Math.round(n / 2), manualBride: n - Math.round(n / 2) });
      const r = C.compute(sel, ov, { useBooked: false });
      const v = r.items.filter((i) => i.cat.venueCost).reduce((s, i) => s + i.amount, 0);
      return { n, v, billed: r.gn.billed };
    });
  };
})();
