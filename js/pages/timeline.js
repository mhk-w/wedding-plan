/* Timeline & milestones: tasks dated relative to the wedding (so moving the date moves the plan), grouped by month. */
(function () {
  const WP = window.WP, U = WP.util, UI = WP.ui, h = U.h;
  const S = () => WP.store;

  const OWNERS = [
    { value: 'both', label: 'Both of us' }, { value: 'groom', label: 'Groom' }, { value: 'bride', label: 'Bride' },
    { value: 'parents', label: 'Parents (both)' }, { value: 'groomParents', label: "Groom's parents" }, { value: 'brideParents', label: "Bride's parents" },
  ];
  const CATS = [
    { value: 'venue', label: 'Venue · 예식장' }, { value: 'sdm', label: '스드메 · attire' }, { value: 'media', label: 'Photo/video' },
    { value: 'family', label: 'Family · 가족' }, { value: 'guests', label: 'Guests · 하객' }, { value: 'abroad', label: 'Abroad · 해외' },
    { value: 'admin', label: 'Paperwork · 서류' }, { value: 'money', label: 'Money · 예산' }, { value: 'day', label: 'Wedding day' }, { value: 'after', label: 'After · 이후' },
  ];
  const STATUS = [{ value: 'todo', label: 'To do' }, { value: 'doing', label: 'In progress' }, { value: 'done', label: 'Done ✓' }, { value: 'skip', label: 'Skipped' }];
  WP.TASK_OWNERS = OWNERS;
  const f = { owner: '', cat: '', show: 'open', q: '' };

  function dueOf(t) {
    if (t.due) return U.parseDate(t.due);
    const w = U.parseDate(S().setting('weddingDate'));
    if (!w || t.offset == null) return null;
    return U.addDays(w, U.num(t.offset));
  }
  WP.taskDue = dueOf;
  const isOpen = (t) => t.status !== 'done' && t.status !== 'skip';

  function visible() {
    const q = f.q.toLowerCase();
    return S().list('tasks').filter((t) => (!f.owner || t.owner === f.owner || (f.owner === 'groom' || f.owner === 'bride') && t.owner === 'both')
      && (!f.cat || t.cat === f.cat)
      && (f.show === 'all' || (f.show === 'open' ? isOpen(t) : !isOpen(t)))
      && (!q || [t.title, t.notes].some((x) => String(x || '').toLowerCase().includes(q))));
  }

  function monthKey(d) { return d ? d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') : 'none'; }

  function phaseStrip(all) {
    const w = U.parseDate(S().setting('weddingDate'));
    const start = new Date(U.today().getFullYear(), U.today().getMonth(), 1);
    if (!w) return null;
    const cells = [];
    for (let d = new Date(start); d <= U.addDays(w, 62); d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
      const k = monthKey(d);
      const ts = all.filter((t) => monthKey(dueOf(t)) === k);
      const open = ts.filter(isOpen).length;
      const isW = k === monthKey(w);
      const cell = h('div.phase-cell' + (k === monthKey(U.today()) ? '.now' : '') + (isW ? '.wedding' : ''), { title: `${U.fmtMonth(d)}: ${open} open of ${ts.length}`, tabindex: '0' },
        h('div', d.toLocaleDateString('en-US', { month: 'short' }) + (d.getMonth() === 0 || cells.length === 0 ? " '" + String(d.getFullYear()).slice(2) : '')),
        h('div.n', isW ? '♥' : String(open)), h('div.tiny', isW ? 'wedding' : 'open'));
      cell.addEventListener('click', () => { const el = document.getElementById('m-' + k); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
      cells.push(cell);
    }
    return h('div.phase-strip', cells);
  }

  function addTask(preset = {}) {
    S().upsert('tasks', Object.assign({ id: U.uid('t-'), title: '', owner: 'both', cat: 'venue', status: 'todo', due: U.iso(U.addDays(U.today(), 14)) }, preset));
  }

  WP.pages.timeline = {
    render(view) {
      const all = S().list('tasks');
      const done = all.filter((t) => !isOpen(t)).length;
      const overdue = all.filter((t) => isOpen(t) && dueOf(t) && dueOf(t) < U.today()).length;
      const next30 = all.filter((t) => isOpen(t) && dueOf(t) && dueOf(t) >= U.today() && dueOf(t) <= U.addDays(U.today(), 30)).length;
      view.appendChild(UI.pageHead('Timeline & milestones', '일정 · 마일스톤',
        'A Korean wedding checklist adapted for planning from the US. Template tasks are dated relative to the wedding, so changing the date in Settings moves them; typing a date fixes it.',
        [h('button.btn.primary', { type: 'button', on: { click: () => addTask() } }, '+ Add task')]));
      view.appendChild(UI.tiles([
        { label: 'Done', value: `${done} / ${all.length}`, sub: h('div.progress', { style: { marginTop: '6px' } }, h('div', { style: { width: (all.length ? 100 * done / all.length : 0) + '%' } })), accent: true },
        { label: 'Overdue', value: String(overdue), sub: overdue ? 'Check them below (red dates)' : 'Nothing overdue' },
        { label: 'Due in the next 30 days', value: String(next30) },
        { label: 'Wedding', value: U.ddayLabel(U.dday(S().setting('weddingDate'))), sub: U.fmtDate(S().setting('weddingDate')) },
      ]));
      view.appendChild(h('div.card', { style: { marginTop: 'var(--gap)' } }, h('h3', 'Open tasks by month'), phaseStrip(all)));

      const search = h('input', { type: 'search', placeholder: 'Search tasks', value: f.q });
      search.addEventListener('input', U.debounce(() => { f.q = search.value; drawList(); }, 150));
      const list = h('div');
      view.appendChild(h('div.section',
        h('div.toolbar', search,
          UI.select([{ value: '', label: 'Anyone' }].concat(OWNERS), f.owner, (v) => { f.owner = v; drawList(); }),
          UI.select([{ value: '', label: 'All categories' }].concat(CATS), f.cat, (v) => { f.cat = v; drawList(); }),
          UI.seg([{ value: 'open', label: 'Open' }, { value: 'done', label: 'Done' }, { value: 'all', label: 'All' }], f.show, (v) => { f.show = v; drawList(); })),
        list));

      function drawList() {
        U.clear(list);
        const rows = visible().map((t) => ({ t, d: dueOf(t) })).sort((a, b) => (a.d ? a.d.getTime() : 9e15) - (b.d ? b.d.getTime() : 9e15));
        if (!rows.length) { list.appendChild(UI.empty('No tasks match.')); return; }
        const groups = U.groupBy(rows, (r) => monthKey(r.d));
        Object.keys(groups).forEach((k) => {
          const items = groups[k];
          const monthAll = all.filter((t) => monthKey(dueOf(t)) === k);
          const mDone = monthAll.filter((t) => !isOpen(t)).length;
          const label = k === 'none' ? 'No date' : U.fmtMonth(U.parseDate(k + '-01'));
          const cfg = {
            collection: 'tasks', rows: items.map((x) => x.t),
            columns: [
              { key: 'status', label: '✓', nosort: true, width: '36px', render: (r, set) => { const cb = h('input', { type: 'checkbox', checked: r.status === 'done', 'aria-label': 'Done' }); cb.addEventListener('change', () => { set(cb.checked ? 'done' : 'todo'); drawList(); }); return cb; } },
              { key: 'title', label: 'Task', type: 'textarea', minWidth: '300px' },
              { key: 'due', label: 'Due', minWidth: '150px', render: (r, set) => {
                const d = dueOf(r);
                const inp = h('input', { type: 'date', value: d ? U.iso(d) : '', 'aria-label': 'Due date', class: d && isOpen(r) && d < U.today() ? 'overdue' : null });
                inp.addEventListener('change', () => set(inp.value));
                return h('span', inp, r.offset != null && !r.due ? h('div.tiny.muted', r.offset < 0 ? 'D' + r.offset : r.offset === 0 ? 'D-day' : 'D+' + r.offset) : null);
              } },
              { key: 'owner', label: 'Who', type: 'select', options: OWNERS, width: '140px' },
              { key: 'cat', label: 'Category', type: 'select', options: CATS, width: '140px' },
              { key: 'notes', label: 'Notes', type: 'textarea', minWidth: '160px' },
            ],
            rowClass: (r) => (isOpen(r) ? '' : 'done'),
            onChange: () => {},
          };
          list.appendChild(h('div.month-block', { id: 'm-' + k },
            h('div.month-head', h('h3', label), h('span.small.muted', `${mDone}/${monthAll.length} done`), h('div.progress', { style: { flex: '1', maxWidth: '200px' } }, h('div', { style: { width: (monthAll.length ? 100 * mDone / monthAll.length : 0) + '%' } }))),
            UI.table(cfg)));
        });
      }
      drawList();
      view.appendChild(h('p.tiny.muted', '“D-300” means 300 days before the wedding. Owners “Groom/Bride” filters also show tasks for both of you.'));
    },
  };
})();
