/* Guest lists, one page per side. Rows can be single people or aggregate rows ("Dad's colleagues, 40 people"). */
(function () {
  const WP = window.WP, U = WP.util, UI = WP.ui, C = WP.calc, h = U.h;
  const S = () => WP.store;

  const GROUPS = [
    { value: 'family', label: 'Family & relatives · 가족·친척' },
    { value: 'parents', label: "Parents' guests · 부모님 지인" },
    { value: 'friends', label: 'Friends · 친구' },
    { value: 'school', label: 'School / lab · 학교·연구실' },
    { value: 'work', label: 'Work · 직장' },
    { value: 'church', label: 'Church · 교회' },
    { value: 'abroad', label: 'Friends abroad · 해외 지인' },
    { value: 'other', label: 'Other · 기타' },
  ];
  const RSVP = [{ value: 'unknown', label: '—' }, { value: 'yes', label: 'Attending' }, { value: 'maybe', label: 'Maybe' }, { value: 'no', label: 'Not attending' }];
  const INVITE = [{ value: 'mobile', label: 'Mobile' }, { value: 'paper', label: 'Paper' }, { value: 'both', label: 'Both' }, { value: 'none', label: 'None' }];
  WP.GUEST_GROUPS = GROUPS;
  const groupLabel = (v) => (GROUPS.find((g) => g.value === v) || { label: v || 'Other' }).label;

  const state = { q: '', group: '', rsvp: '' };

  const COLUMNS = [
    { key: 'name', label: 'Name / group of people', type: 'textarea', minWidth: '200px', placeholder: 'e.g. 김OO or Dad’s colleagues', hideable: false },
    { key: 'group', label: 'Group', type: 'select', options: GROUPS, minWidth: '150px' },
    { key: 'relation', label: 'Relation', type: 'text', minWidth: '110px', placeholder: 'e.g. 고모, lab mate' },
    { key: 'size', label: 'People', type: 'number', num: true, sum: true, min: '0', width: '80px', title: 'How many people this row covers' },
    { key: 'prob', label: 'Likely %', type: 'number', num: true, min: '0', width: '84px', title: 'Chance they attend; RSVP overrides it' },
    { key: 'expected', label: 'Expected', num: true, sum: true, sumFmt: (v) => v.toFixed(1), get: (r) => expectedOf(r), nosort: false, width: '80px' },
    { key: 'rsvp', label: 'RSVP', type: 'select', options: RSVP, dflt: 'unknown', width: '120px' },
    { key: 'invite', label: 'Invitation', type: 'select', options: INVITE, dflt: 'mobile', width: '100px' },
    { key: 'cards', label: 'Cards', type: 'number', num: true, min: '0', width: '70px', title: 'Paper cards for this row', hiddenByDefault: true },
    { key: 'sent', label: 'Sent', type: 'check', width: '54px' },
    { key: 'contact', label: 'Phone / Kakao / email', type: 'text', minWidth: '140px', hiddenByDefault: true },
    { key: 'address', label: 'Mailing address', type: 'text', minWidth: '180px', hiddenByDefault: true },
    { key: 'gift', label: '축의금 received', type: 'money', num: true, sum: true, sumFmt: (v) => U.krw(v), minWidth: '110px', hiddenByDefault: true },
    { key: 'thanked', label: 'Thanked', type: 'check', width: '64px', hiddenByDefault: true },
    { key: 'notes', label: 'Notes', type: 'textarea', minWidth: '160px' },
  ];
  function expectedOf(r) {
    const n = U.num(r.size, 1);
    const p = r.rsvp === 'yes' ? 1 : r.rsvp === 'no' ? 0 : U.clamp(U.num(r.prob, 70), 0, 100) / 100;
    return Math.round(n * p * 10) / 10;
  }

  function filtered(side) {
    const q = state.q.trim().toLowerCase();
    return S().list('guests').filter((g) => g.side === side
      && (!state.group || g.group === state.group)
      && (!state.rsvp || (g.rsvp || 'unknown') === state.rsvp)
      && (!q || [g.name, g.relation, g.notes, g.contact].some((x) => String(x || '').toLowerCase().includes(q))));
  }

  function summary(side, el) {
    const st = C.guestStats(side);
    const other = C.guestStats(side === 'groom' ? 'bride' : 'groom');
    const rows = S().list('guests').filter((g) => g.side === side);
    const byGroup = GROUPS.map((g, i) => ({ label: g.label.split(' · ')[0], value: U.sum(rows.filter((r) => r.group === g.value), expectedOf), color: 'var(--s1)' })).filter((x) => x.value > 0);
    U.clear(el);
    U.append(el, [
      UI.tiles([
        { label: 'Invited (people)', value: st.invited.toLocaleString(), sub: st.rows + ' rows' },
        { label: 'Expected to attend', value: Math.round(st.expected).toLocaleString(), sub: `Other side: ${Math.round(other.expected)} · total ${Math.round(st.expected + other.expected)}`, accent: true },
        { label: 'RSVP yes / no', value: `${st.yes} / ${st.no}` },
        { label: 'Paper cards needed', value: st.paper.toLocaleString(), sub: st.mobile + ' rows get mobile' },
        { label: "Parents' guests (expected)", value: Math.round(st.parentsExpected).toLocaleString(), sub: st.expected ? Math.round(100 * st.parentsExpected / st.expected) + '% of this side' : '' },
        st.giftsIn ? { label: '축의금 received', value: U.krw(st.giftsIn) } : null,
      ]),
      byGroup.length ? h('div.card', { style: { marginTop: 'var(--gap)' } }, h('h3', 'Expected attendance by group'), UI.hbars(byGroup, { fmt: (v) => v.toFixed(0) + ' people' })) : null,
    ]);
  }

  function addGuest(side) {
    S().upsert('guests', { id: U.uid('g-'), side, name: '', group: 'friends', size: 1, prob: 80, rsvp: 'unknown', invite: 'mobile' });
  }

  function bulkAdd(side) {
    const ta = h('textarea', { rows: 10, placeholder: 'One per line:  name, group, people, relation\n김민수, friends, 1, 대학 동기\n아버지 직장 동료, parents, 30\nLab mates, school, 6, Stanford' });
    UI.modal({
      title: 'Add many guests', width: '640px',
      body: h('div', h('p.small.ink2', 'Group can be: ' + GROUPS.map((g) => g.value).join(', ') + '. People and relation are optional. Tabs from a spreadsheet work too.'), ta),
      actions: [{ label: 'Cancel' }, { label: 'Add', primary: true, onClick: () => {
        const rows = U.parseCSV(ta.value);
        rows.forEach((r) => {
          const name = (r[0] || '').trim();
          if (!name) return;
          const gq = (r[1] || '').trim().toLowerCase();
          const group = (GROUPS.find((g) => g.value === gq || g.label.toLowerCase().includes(gq)) || { value: 'friends' }).value;
          S().upsert('guests', { id: U.uid('g-'), side, name, group: gq ? group : 'friends', size: r[2] ? U.num(r[2], 1) : 1, relation: (r[3] || '').trim(), prob: 80, rsvp: 'unknown', invite: 'mobile' }, { silent: true });
        });
        S().changed('guests');
        UI.toast(rows.length + ' rows added');
      } }],
    });
  }

  async function importCSV(side) {
    const f = await U.pickFile('.csv,text/csv,.tsv,.txt');
    if (!f) return;
    const rows = U.parseCSV(f.text);
    if (rows.length < 2) { UI.toast('No rows found', { err: true }); return; }
    const head = rows[0].map((x) => x.trim().toLowerCase());
    const idx = (names) => head.findIndex((x) => names.some((n) => x === n || x.includes(n)));
    const map = {
      name: idx(['name', '이름', 'guest']), group: idx(['group', '그룹', '구분']), relation: idx(['relation', '관계']), size: idx(['people', 'size', '인원']),
      prob: idx(['likely', 'prob']), rsvp: idx(['rsvp', '참석']), invite: idx(['invitation', 'invite', '청첩장']), contact: idx(['phone', 'contact', '연락처']),
      address: idx(['address', '주소']), notes: idx(['notes', '메모']), gift: idx(['축의금', 'gift']),
    };
    if (map.name < 0) { UI.toast('Needs a “name” column', { err: true }); return; }
    let n = 0;
    rows.slice(1).forEach((r) => {
      const get = (k) => (map[k] >= 0 ? (r[map[k]] || '').trim() : '');
      if (!get('name')) return;
      const gq = get('group').toLowerCase();
      const rec = { id: U.uid('g-'), side, name: get('name'), group: (GROUPS.find((g) => g.value === gq || (gq && g.label.toLowerCase().includes(gq))) || { value: 'other' }).value, relation: get('relation'), size: get('size') ? U.num(get('size'), 1) : 1, prob: get('prob') ? U.num(get('prob'), 80) : 80, contact: get('contact'), address: get('address'), notes: get('notes') };
      const rv = get('rsvp').toLowerCase();
      rec.rsvp = /^(y|yes|attending|참석)/.test(rv) ? 'yes' : /^(n|no|불참)/.test(rv) ? 'no' : /maybe|미정/.test(rv) ? 'maybe' : 'unknown';
      const iv = get('invite').toLowerCase();
      rec.invite = /both/.test(iv) ? 'both' : /paper|종이/.test(iv) ? 'paper' : 'mobile';
      if (get('gift')) rec.gift = U.parseKRW(get('gift'));
      S().upsert('guests', rec, { silent: true });
      n++;
    });
    S().changed('guests');
    UI.toast(`Imported ${n} guests`);
  }

  function exportCSV(side) {
    const rows = S().list('guests').filter((g) => g.side === side);
    const cols = COLUMNS.filter((c) => c.key !== 'expected').map((c) => ({ key: c.key, label: c.label, get: c.key === 'group' ? (r) => r.group : null }));
    U.download(`guests-${side}-${U.iso(new Date())}.csv`, '﻿' + U.toCSV(rows, cols), 'text/csv');
  }

  function page(side) {
    return {
      render(view) {
        const s = S().state.settings.v;
        const who = side === 'groom' ? (s.groomName || 'Groom') : (s.brideName || 'Bride');
        view.appendChild(UI.pageHead(side === 'groom' ? "Groom's guests" : "Bride's guests", side === 'groom' ? '신랑측 하객' : '신부측 하객',
          `${who}'s side, including the parents' guests. A row can be one person or a block like “Dad’s colleagues, 40 people, 60% likely”. Expected attendance feeds the budget calculator and the meal count.`,
          [h('button.btn.primary', { type: 'button', on: { click: () => addGuest(side) } }, '+ Add guest'),
            h('button.btn', { type: 'button', on: { click: () => bulkAdd(side) } }, 'Add many'),
            h('button.btn', { type: 'button', on: { click: () => importCSV(side) } }, 'Import CSV'),
            h('button.btn', { type: 'button', on: { click: () => exportCSV(side) } }, 'Export CSV')]));
        const sumEl = h('div');
        summary(side, sumEl);
        view.appendChild(sumEl);

        const picker = UI.columnPicker('guestCols', COLUMNS, (hidden) => { cfg.hidden = hidden; table.refresh(); });
        const search = h('input', { type: 'search', placeholder: 'Search name, relation, notes', value: state.q, style: { minWidth: '220px' } });
        const cfg = {
          collection: 'guests', rows: filtered(side), columns: COLUMNS, hidden: picker.hidden,
          groupBy: (r) => r.group || 'other', groupOrder: (keys) => GROUPS.map((g) => g.value).filter((k) => keys.includes(k)).concat(keys.filter((k) => !GROUPS.some((g) => g.value === k))),
          groupLabel: (k, rows) => [groupLabel(k), h('span.muted', { style: { fontWeight: 400, marginLeft: '8px' } }, `${U.sum(rows, (r) => U.num(r.size, 1))} invited · ${U.sum(rows, expectedOf).toFixed(0)} expected`)],
          onChange: () => summary(side, sumEl),
          rowClass: (r) => (r.rsvp === 'no' ? 'done' : ''),
          empty: 'No guests yet. Add one, paste a list, or import a CSV.',
        };
        const table = UI.table(cfg);
        const refresh = () => { cfg.rows = filtered(side); table.refresh(); };
        search.addEventListener('input', U.debounce(() => { state.q = search.value; refresh(); }, 150));
        view.appendChild(h('div.section',
          h('div.toolbar', search,
            UI.select([{ value: '', label: 'All groups' }].concat(GROUPS), state.group, (v) => { state.group = v; refresh(); }),
            UI.select([{ value: '', label: 'Any RSVP' }].concat(RSVP), state.rsvp, (v) => { state.rsvp = v; refresh(); }),
            h('span.spacer'), picker.btn),
          table,
          h('p.tiny.muted', 'Click a column header to sort (click again to reverse); sorting turns off the group headings. Rows marked “Not attending” are greyed out. Guest names live only in the private shared file and your browser.')));
      },
    };
  }

  WP.pages['guests-groom'] = page('groom');
  WP.pages['guests-bride'] = page('bride');
})();
