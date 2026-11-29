/* Guest lists, one page per side. A row is a person or a block of people ("Dad's colleagues · 40 · 60%"). */
(function () {
  const WP = window.WP, U = WP.util, UI = WP.ui, C = WP.calc, h = U.h;
  const S = () => WP.store;
  const O = () => WP.OPT;
  const q = { groom: '', bride: '' };

  const expectedOf = (r) => { const n = U.num(r.size, 1); const p = r.rsvp === 'yes' ? 1 : r.rsvp === 'no' ? 0 : U.clamp(U.num(r.prob, 70), 0, 100) / 100; return Math.round(n * p * 10) / 10; };
  const fields = () => [
    { key: 'name', label: 'Name', type: 'text', minWidth: '200px', placeholder: '김OO or “Dad’s colleagues”', hideable: false },
    { key: 'group', label: 'Group', type: 'select', options: O().guestGroups, width: '160px' },
    { key: 'size', label: 'People', type: 'number', width: '80px', sum: true, min: '0' },
    { key: 'prob', label: 'Likely %', type: 'number', width: '86px', min: '0', title: 'Chance they come (RSVP overrides)' },
    { key: 'expected', label: 'Expected', type: 'computed', get: expectedOf, fmt: (v) => String(v), num: true, width: '86px', sum: true, sumFmt: (v) => v.toFixed(0) },
    { key: 'rsvp', label: 'RSVP', type: 'select', options: O().rsvp, width: '130px' },
    { key: 'invite', label: 'Invitation', type: 'select', options: O().invite, width: '110px' },
    { key: 'sent', label: 'Sent', type: 'check', width: '60px' },
    { key: 'relation', label: 'Relation', type: 'text', minWidth: '120px', hiddenByDefault: true },
    { key: 'cards', label: 'Paper cards', type: 'number', width: '90px', hiddenByDefault: true },
    { key: 'contact', label: 'Contact', type: 'text', minWidth: '140px', hiddenByDefault: true },
    { key: 'address', label: 'Address', type: 'text', minWidth: '180px', hiddenByDefault: true },
    { key: 'gift', label: '축의금', type: 'money', minWidth: '110px', hiddenByDefault: true, sum: true, sumFmt: (v) => U.krw(v) },
    { key: 'thanked', label: 'Thanked', type: 'check', width: '70px', hiddenByDefault: true },
    { key: 'rsvpAt', label: 'Replied', type: 'computed', width: '100px', get: (r) => (r.rsvpAt ? new Date(r.rsvpAt).toLocaleDateString([], { month: 'short', day: 'numeric' }) : '') , sortValue: (r) => r.rsvpAt || '' },
    { key: 'rsvpMsg', label: 'Message', type: 'text', minWidth: '180px' },
    { key: 'notes', label: 'Notes', type: 'long' },
  ];

  WP.guestFields = fields;
  function rows(side) {
    const s = q[side].trim().toLowerCase();
    return S().list('guests').filter((g) => g.side === side && (!s || [g.name, g.relation, g.notes].some((x) => String(x || '').toLowerCase().includes(s))));
  }

  function bulkAdd(side) {
    const ta = h('textarea', { rows: 9, placeholder: 'One per line:  name, group, people\n김민수, friends, 1\n아버지 직장 동료, parents, 30\nLab mates, school, 6' });
    UI.modal({ title: 'Paste a list', width: '520px', body: h('div.stack', ta, h('div.tiny.muted', 'Groups: ' + O().guestGroups.map((g) => g.value).join(', ') + '. Spreadsheet tabs work too.')),
      actions: [{ label: 'Cancel' }, { label: 'Add', primary: true, onClick: () => {
        const list = U.parseCSV(ta.value);
        list.forEach((r) => {
          const name = (r[0] || '').trim(); if (!name) return;
          const gq = (r[1] || '').trim().toLowerCase();
          const group = (O().guestGroups.find((g) => g.value === gq || g.label.toLowerCase().includes(gq)) || { value: 'friends' }).value;
          S().upsert('guests', { id: U.uid('g-'), side, name, group: gq ? group : 'friends', size: r[2] ? U.num(r[2], 1) : 1, relation: (r[3] || '').trim(), prob: 80, rsvp: 'unknown', invite: 'mobile' }, { silent: true });
        });
        S().changed('guests'); UI.toast(list.length + ' added');
      } }] });
  }
  async function importCSV(side) {
    const f = await U.pickFile('.csv,text/csv,.tsv,.txt');
    if (!f) return;
    const list = U.parseCSV(f.text);
    if (list.length < 2) return UI.toast('No rows found', { err: true });
    const head = list[0].map((x) => x.trim().toLowerCase());
    const col = (names) => head.findIndex((x) => names.some((n) => x === n || x.includes(n)));
    const m = { name: col(['name', '이름']), group: col(['group', '그룹', '구분']), size: col(['people', 'size', '인원']), prob: col(['likely', 'prob']), rsvp: col(['rsvp', '참석']), contact: col(['phone', 'contact', '연락처']), address: col(['address', '주소']), notes: col(['notes', '메모']), relation: col(['relation', '관계']) };
    if (m.name < 0) return UI.toast('Needs a “name” column', { err: true });
    let n = 0;
    list.slice(1).forEach((r) => {
      const g = (k) => (m[k] >= 0 ? (r[m[k]] || '').trim() : '');
      if (!g('name')) return;
      const gq = g('group').toLowerCase(), rv = g('rsvp').toLowerCase();
      S().upsert('guests', { id: U.uid('g-'), side, name: g('name'), group: (O().guestGroups.find((x) => x.value === gq || (gq && x.label.toLowerCase().includes(gq))) || { value: 'other' }).value, relation: g('relation'), size: g('size') ? U.num(g('size'), 1) : 1, prob: g('prob') ? U.num(g('prob'), 80) : 80, contact: g('contact'), address: g('address'), notes: g('notes'), rsvp: /^(y|yes|attending|참석)/.test(rv) ? 'yes' : /^(n|no|불참)/.test(rv) ? 'no' : 'unknown', invite: 'mobile' }, { silent: true });
      n++;
    });
    S().changed('guests'); UI.toast(`Imported ${n}`);
  }
  function exportCSV(side) {
    const list = S().list('guests').filter((g) => g.side === side);
    U.download(`guests-${side}-${U.iso(new Date())}.csv`, '﻿' + U.toCSV(list, fields().filter((f) => f.type !== 'computed').map((f) => ({ key: f.key, label: f.label }))), 'text/csv');
  }

  function page(side) {
    return {
      render(view) {
        const s = S().state.settings.v;
        const st = C.guestStats(side), other = C.guestStats(side === 'groom' ? 'bride' : 'groom');
        const who = side === 'groom' ? s.groomName || 'Groom' : s.brideName || 'Bride';
        const F = fields();
        const newRec = (extra) => Object.assign({ id: U.uid('g-'), side, name: '', group: 'friends', size: 1, prob: 80, rsvp: 'unknown', invite: 'mobile' }, extra || {});
        const more = UI.select([{ value: '', label: '⋯ More' }, { value: 'paste', label: 'Paste a list' }, { value: 'import', label: 'Import CSV' }, { value: 'export', label: 'Export CSV' }], '', (v) => { if (v === 'paste') bulkAdd(side); if (v === 'import') importCSV(side); if (v === 'export') exportCSV(side); WP.render(); }, { style: { width: '110px' }, 'aria-label': 'More actions' });
        view.appendChild(UI.pageHead(side === 'groom' ? '🤵' : '👰', side === 'groom' ? "Groom's guests" : "Bride's guests", side === 'groom' ? '신랑측' : '신부측',
          `${who}'s side, parents' guests included. Expected attendance feeds the budget.`,
          [h('button.btn', { type: 'button', title: 'Copy the RSVP link for this side', on: { click: () => { const url = WP.rsvp.link(side); (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => UI.toast(WP.rsvp.ready() ? 'Invite link copied' : 'Link copied · set up the form in Settings first'), () => UI.modal({ title: 'Invite link', body: h('code', url), actions: [{ label: 'Close' }] })); } } }, '💌 Invite link'),
            more, h('button.btn.primary', { type: 'button', on: { click: () => { const r = S().upsert('guests', newRec()); UI.record({ collection: 'guests', fields: F }, r); } } }, '＋ New')]));
        view.appendChild(UI.kpis([
          { label: 'Invited', value: st.invited.toLocaleString(), sub: st.rows + ' rows' },
          { label: 'Expected', value: Math.round(st.expected).toLocaleString(), sub: `both sides ${Math.round(st.expected + other.expected)}`, accent: true },
          { label: 'Attending / declined', value: `${st.yes} / ${st.no}` },
          { label: 'Paper cards', value: st.paper.toLocaleString() },
          { label: "Parents' guests", value: st.expected ? Math.round(100 * st.parentsExpected / st.expected) + '%' : '—', sub: 'of expected' },
        ]));

        const view0 = UI.viewState('guests-' + side, 'table');
        const host = h('div');
        const picker = UI.columnPicker('guestCols', F, (hidden) => { cfg.hidden = hidden; draw(); });
        const search = h('input.search', { type: 'search', placeholder: 'Search', value: q[side] });
        search.addEventListener('input', U.debounce(() => { q[side] = search.value; draw(); }, 150));
        const cfg = {
          collection: 'guests', fields: F, rows: [], hidden: picker.hidden,
          groupBy: (r) => r.group || 'other', groupOrder: (keys) => O().guestGroups.map((g) => g.value).filter((k) => keys.includes(k)),
          groupLabel: (k) => UI.pill(O().guestGroups, k),
          groupMeta: (k, rs) => `${U.sum(rs, (r) => U.num(r.size, 1))} invited · ${U.sum(rs, expectedOf).toFixed(0)} expected`,
          rowClass: (r) => (r.rsvp === 'no' ? 'done' : ''),
          newRecord: () => newRec(),
          empty: 'No guests yet.',
        };
        let current = view0;
        const draw = () => {
          U.clear(host);
          cfg.rows = rows(side);
          if (current === 'responses') { host.appendChild(WP.rsvp.responsesView(side)); return; }
          if (current === 'table') host.appendChild(UI.grid(cfg));
          else if (current === 'board') host.appendChild(UI.board({ collection: 'guests', rows: cfg.rows, field: 'rsvp', dflt: 'unknown', options: O().rsvp, onOpen: (r) => UI.record(cfg, r), newRecord: (v) => newRec({ rsvp: v }),
            cardProps: (r) => [UI.pill(O().guestGroups, r.group), h('span', `${U.num(r.size, 1)} ${U.num(r.size, 1) > 1 ? 'people' : 'person'}`)] }));
          else {
            const byGroup = O().guestGroups.map((g) => ({ label: g.label, value: U.sum(cfg.rows.filter((r) => r.group === g.value), expectedOf), color: 'var(--s1)' })).filter((x) => x.value > 0);
            host.appendChild(h('div.cols.cols-2', UI.card('Expected by group', UI.hbars(byGroup, { fmt: (v) => v.toFixed(0) })),
              UI.card('Invitations', UI.hbars(O().invite.map((i) => ({ label: i.label, value: cfg.rows.filter((r) => (r.invite || 'mobile') === i.value).length, color: 'var(--s3)' })), { fmt: (v) => v + ' rows' }))));
          }
        };
        view.appendChild(h('div.block', UI.views('guests-' + side, [{ id: 'table', icon: '▦', label: 'Table' }, { id: 'board', icon: '▥', label: 'By RSVP' }, { id: 'responses', icon: '💌', label: 'RSVP responses' }, { id: 'summary', icon: '▤', label: 'Summary' }], current, (v) => { current = v; WP.render(); }, [search, picker.btn]), host));
        draw();
      },
    };
  }
  WP.pages['guests-groom'] = page('groom');
  WP.pages['guests-bride'] = page('bride');
  WP.GUEST_GROUPS = null;
})();
