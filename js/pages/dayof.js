/* Wedding day: run-of-show that moves with the ceremony time, and helper roles. */
(function () {
  const WP = window.WP, U = WP.util, UI = WP.ui, h = U.h;
  const S = () => WP.store;
  const O = () => WP.OPT;

  const cerMin = () => { const [a, b] = String(S().setting('weddingTime') || '12:00').split(':').map(Number); return (a || 0) * 60 + (b || 0); };
  const hhmm = (m) => { m = ((m % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  const timeOf = (r) => r.time || (r.offset != null ? hhmm(cerMin() + U.num(r.offset)) : '');
  const minutes = (r) => { const t = timeOf(r); return t ? parseInt(t.slice(0, 2), 10) * 60 + parseInt(t.slice(3), 10) : 9999; };

  const runFields = () => [
    { key: 'item', label: 'What', type: 'text', minWidth: '240px' },
    { key: 'time', label: 'Time', type: 'time', width: '120px', sortValue: minutes, render: (r, set) => { const i = h('input', { type: 'time', value: timeOf(r), 'aria-label': 'Time' }); i.addEventListener('change', () => set(i.value)); return i; } },
    { key: 'who', label: 'Who', type: 'text', minWidth: '150px' },
    { key: 'place', label: 'Where', type: 'text', minWidth: '130px' },
    { key: 'notes', label: 'Notes', type: 'long' },
  ];
  const roleFields = () => [
    { key: 'role', label: 'Role', type: 'text', minWidth: '200px' },
    { key: 'side', label: 'Side', type: 'select', options: O().sideOf, width: '120px' },
    { key: 'person', label: 'Person', type: 'text', minWidth: '130px' },
    { key: 'confirmed', label: 'Agreed', type: 'check', width: '70px' },
    { key: 'thanks', label: 'Thank-you (사례)', type: 'money', width: '130px', sum: true, sumFmt: U.krw },
    { key: 'contact', label: 'Contact', type: 'text', minWidth: '120px', hiddenByDefault: true },
    { key: 'notes', label: 'Notes', type: 'long' },
  ];

  WP.pages.dayof = {
    render(view) {
      const rows = S().list('dayof').slice().sort((a, b) => minutes(a) - minutes(b));
      const rCfg = { collection: 'dayof', fields: runFields(), titleKey: 'item', rows, newRecord: () => ({ id: U.uid('d-'), item: '', time: '' }) };
      const roles = S().list('roles');
      const oCfg = { collection: 'roles', fields: roleFields(), titleKey: 'role', rows: roles, newRecord: () => ({ id: U.uid('r-'), role: '', side: 'both' }) };
      view.appendChild(UI.pageHead('💐', 'Wedding day', '당일', `Ceremony at ${S().setting('weddingTime') || '—'}. Template times move with it; typing a time pins it.`, [h('button.btn', { type: 'button', on: { click: () => window.print() } }, 'Print')]));
      let current = UI.viewState('dayof', 'timeline');
      const host = h('div');
      if (current === 'timeline') {
        host.appendChild(h('div.card', h('ul.list', rows.map((r) => h('li', { style: { cursor: 'pointer' }, tabindex: '0', on: { click: () => UI.record(rCfg, r), keydown: (e) => { if (e.key === 'Enter') UI.record(rCfg, r); } } },
          h('span.pill' + (U.num(r.offset) === 0 && !r.time ? '.c-pink' : '.c-gray'), { style: { minWidth: '54px', justifyContent: 'center' } }, timeOf(r) || '—'),
          h('span', { style: { flex: 1, fontWeight: U.num(r.offset) === 0 ? 650 : 400 } }, r.item),
          h('span.when', [r.who, r.place].filter(Boolean).join(' · '))))),
          h('button.todo-add', { type: 'button', on: { click: () => { const r = S().upsert('dayof', rCfg.newRecord()); UI.record(rCfg, r); } } }, '＋ Add')));
      } else host.appendChild(UI.grid(Object.assign({}, rCfg, { defaultSort: { key: 'time', dir: 1 } })));
      view.appendChild(h('div.block', UI.views('dayof', [{ id: 'timeline', icon: '⋮', label: 'Run of show' }, { id: 'table', icon: '▦', label: 'Table' }], current, (v) => { current = v; WP.render(); }), host));
      view.appendChild(UI.block('Helpers & roles', h('div.stack', UI.grid(oCfg), h('div.tiny.muted', 'A friend MC or singer usually gets about 10–30만 as thanks.')), { count: roles.length }));
    },
  };
})();
