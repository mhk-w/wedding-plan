/* Timeline: tasks dated relative to the wedding (moving the date moves them). Board, month list and calendar views. */
(function () {
  const WP = window.WP, U = WP.util, UI = WP.ui, h = U.h;
  const S = () => WP.store;
  const O = () => WP.OPT;
  const f = { owner: '', cat: '', showDone: false };

  function dueOf(t) {
    if (t.due) return U.parseDate(t.due);
    const w = U.parseDate(S().setting('weddingDate'));
    return w && t.offset != null ? U.addDays(w, U.num(t.offset)) : null;
  }
  WP.taskDue = dueOf;
  const isOpen = (t) => t.status !== 'done' && t.status !== 'skip';
  const monthKey = (d) => (d ? d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') : 'none');
  const dLabel = (t) => (t.offset != null && !t.due ? (t.offset < 0 ? 'D' + t.offset : t.offset === 0 ? 'D-day' : 'D+' + t.offset) : '');

  const fields = () => [
    { key: 'title', label: 'Task', type: 'text', minWidth: '320px' },
    { key: 'due', label: 'Due', type: 'date', width: '170px', sortValue: (r) => { const d = dueOf(r); return d ? d.getTime() : null; },
      render: (r, set) => { const d = dueOf(r); const i = h('input', { type: 'date', value: d ? U.iso(d) : '', 'aria-label': 'Due', class: d && isOpen(r) && d < U.today() ? 'overdue' : null }); i.addEventListener('change', () => set(i.value)); return h('span.row-ctl', { style: { padding: '0 4px' } }, i, h('span.tiny.muted', dLabel(r))); } },
    { key: 'owner', label: 'Who', type: 'select', options: O().owners, width: '150px' },
    { key: 'cat', label: 'Category', type: 'select', options: O().taskCats, width: '150px' },
    { key: 'status', label: 'Status', type: 'select', options: O().taskStatus, width: '130px' },
    { key: 'notes', label: 'Notes', type: 'long' },
  ];

  const filtered = () => S().list('tasks').filter((t) => (!f.owner || t.owner === f.owner || ((f.owner === 'groom' || f.owner === 'bride') && t.owner === 'both')) && (!f.cat || t.cat === f.cat) && (f.showDone || isOpen(t)));

  function strip(all) {
    const w = U.parseDate(S().setting('weddingDate'));
    if (!w) return null;
    const cells = [];
    for (let d = new Date(U.today().getFullYear(), U.today().getMonth(), 1); d <= U.addDays(w, 62); d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
      const k = monthKey(d), isW = k === monthKey(w);
      const open = all.filter((t) => isOpen(t) && monthKey(dueOf(t)) === k).length;
      cells.push(h('div.phase-cell' + (k === monthKey(U.today()) ? '.now' : '') + (isW ? '.wedding' : ''), { title: `${U.fmtMonth(d)}: ${open} open` },
        h('div', d.toLocaleDateString('en-US', { month: 'short' }) + (d.getMonth() === 0 || !cells.length ? " '" + String(d.getFullYear()).slice(2) : '')), h('div.n', isW ? '💍' : String(open))));
    }
    return h('div.phase-strip', cells);
  }

  WP.pages.timeline = {
    render(view) {
      const all = S().list('tasks');
      const done = all.filter((t) => !isOpen(t)).length;
      const overdue = all.filter((t) => isOpen(t) && dueOf(t) && dueOf(t) < U.today()).length;
      const F = fields();
      const newRec = (extra) => Object.assign({ id: U.uid('t-'), title: '', owner: 'both', cat: 'venue', status: 'todo', due: U.iso(U.addDays(U.today(), 14)) }, extra || {});
      view.appendChild(UI.pageHead('🗓️', 'Timeline', '일정', `${done} of ${all.length} done${overdue ? ` · ${overdue} overdue` : ''}. Dates follow the wedding date unless you set one.`,
        [h('button.btn.primary', { type: 'button', on: { click: () => { const r = S().upsert('tasks', newRec()); UI.record({ collection: 'tasks', fields: F, titleKey: 'title' }, r); } } }, '＋ New')]));
      view.appendChild(h('div', h('div.progress', { style: { marginBottom: '10px' } }, h('div', { style: { width: (all.length ? 100 * done / all.length : 0) + '%' } })), strip(all)));

      let current = UI.viewState('timeline', 'months');
      const host = h('div');
      const cfg = { collection: 'tasks', fields: F, titleKey: 'title', rows: [], rowClass: (r) => (isOpen(r) ? '' : 'done') };
      const draw = () => {
        U.clear(host);
        const rows = filtered();
        cfg.rows = rows;
        if (current === 'months') {
          const w = U.parseDate(S().setting('weddingDate'));
          const cols = [];
          const today = U.today();
          const anyOver = rows.some((t) => isOpen(t) && dueOf(t) && dueOf(t) < new Date(today.getFullYear(), today.getMonth(), 1));
          if (anyOver) cols.push({ value: 'over', label: 'Earlier / overdue', color: 'red' });
          for (let d = new Date(today.getFullYear(), today.getMonth(), 1); w && d <= U.addDays(w, 62); d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
            const k = monthKey(d);
            cols.push({ value: k, label: d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }) + (k === monthKey(w) ? ' 💍' : ''), color: k === monthKey(w) ? 'pink' : k === monthKey(today) ? 'blue' : 'gray' });
          }
          const colOf = (t) => { const d = dueOf(t); if (!d) return 'none'; const k = monthKey(d); return d < new Date(today.getFullYear(), today.getMonth(), 1) ? 'over' : k; };
          host.appendChild(UI.board({ collection: 'tasks', rows: rows.slice().sort((a, b) => (dueOf(a) || 0) - (dueOf(b) || 0)), valueOf: colOf, options: cols, titleKey: 'title',
            onOpen: (r) => UI.record(cfg, r),
            onDrop: (id, k) => { if (k === 'over') return; const t = S().find('tasks', id); const d = dueOf(t) || U.today(); const [y, m] = k.split('-').map(Number); const day = Math.min(d.getDate(), new Date(y, m, 0).getDate()); S().patch('tasks', id, { due: U.iso(new Date(y, m - 1, day)) }); },
            newRecord: (k) => newRec(k && k !== 'over' ? { due: k + '-15' } : {}),
            cardProps: (r) => { const d = dueOf(r); return [UI.pill(O().taskCats, r.cat), UI.pill(O().owners, r.owner), d ? h('span' + (isOpen(r) && d < U.today() ? '.overdue' : ''), U.fmtDate(d, { month: 'short', day: 'numeric' })) : null, !isOpen(r) ? UI.tag('done', 'green') : null]; } }));
        } else if (current === 'board') {
          host.appendChild(UI.board({ collection: 'tasks', rows: S().list('tasks').filter((t) => (!f.owner || t.owner === f.owner || t.owner === 'both') && (!f.cat || t.cat === f.cat)).sort((a, b) => (dueOf(a) || 0) - (dueOf(b) || 0)), field: 'status', dflt: 'todo', options: O().taskStatus.filter((s) => f.showDone || s.value !== 'skip'), titleKey: 'title',
            onOpen: (r) => UI.record(cfg, r), newRecord: (v) => newRec({ status: v }),
            cardProps: (r) => { const d = dueOf(r); return [UI.pill(O().taskCats, r.cat), UI.pill(O().owners, r.owner), d ? h('span' + (isOpen(r) && d < U.today() ? '.overdue' : ''), U.fmtDate(d, { month: 'short', day: 'numeric' })) : null]; } }));
        } else if (current === 'month') {
          host.appendChild(UI.grid(Object.assign({}, cfg, {
            rows: rows.slice().sort((a, b) => (dueOf(a) || 0) - (dueOf(b) || 0)),
            groupBy: (r) => monthKey(dueOf(r)), groupOrder: (keys) => keys.sort(),
            groupLabel: (k) => (k === 'none' ? 'No date' : U.fmtMonth(U.parseDate(k + '-01'))),
            newRecord: () => newRec(),
          })));
        } else {
          host.appendChild(UI.calendar({ id: 'tasks', start: U.today(), items: S().list('tasks').filter((t) => (!f.owner || t.owner === f.owner || t.owner === 'both') && (!f.cat || t.cat === f.cat)).map((t) => ({ date: dueOf(t) ? U.iso(dueOf(t)) : null, title: t.title, color: (O().taskCats.find((c) => c.value === t.cat) || {}).color, done: !isOpen(t), onClick: () => UI.record(cfg, t) }))
            .concat(S().list('trips').filter((t) => t.depart).map((t) => ({ date: t.depart, title: '✈️ ' + (t.purpose || 'Trip'), color: 'blue', onClick: () => WP.go('abroad') }))) }));
        }
      };
      const tools = [
        UI.select([{ value: '', label: 'Anyone' }].concat(O().owners), f.owner, (v) => { f.owner = v; draw(); }, { 'aria-label': 'Who', style: { width: '130px' } }),
        UI.select([{ value: '', label: 'All categories' }].concat(O().taskCats), f.cat, (v) => { f.cat = v; draw(); }, { 'aria-label': 'Category', style: { width: '140px' } }),
        h('label.inline.small', UI.toggle(f.showDone, (v) => { f.showDone = v; draw(); }, 'Show done'), 'Done'),
      ];
      view.appendChild(h('div.block', UI.views('timeline', [{ id: 'months', icon: '▥', label: 'Months' }, { id: 'month', icon: '▦', label: 'List' }, { id: 'board', icon: '◫', label: 'By status' }, { id: 'calendar', icon: '📅', label: 'Calendar' }], current, (v) => { current = v; WP.render(); }, tools), host));
      draw();
    },
  };
})();
