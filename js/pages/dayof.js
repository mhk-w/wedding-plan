/* Wedding day: run-of-show relative to the ceremony time, and helpers (축의대, 사회, 축가, 가방순이…). */
(function () {
  const WP = window.WP, U = WP.util, UI = WP.ui, h = U.h;
  const S = () => WP.store;
  const SIDE = [{ value: 'both', label: 'Both' }, { value: 'groom', label: 'Groom side' }, { value: 'bride', label: 'Bride side' }];

  function ceremonyMinutes() {
    const t = S().setting('weddingTime') || '12:00';
    const [hh, mm] = t.split(':').map(Number);
    return (hh || 0) * 60 + (mm || 0);
  }
  const toHHMM = (m) => { m = ((m % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  const timeOf = (r) => r.time || (r.offset != null ? toHHMM(ceremonyMinutes() + U.num(r.offset)) : '');

  WP.pages.dayof = {
    render(view) {
      const t = S().setting('weddingTime') || '12:00';
      view.appendChild(UI.pageHead('Wedding day', '당일 일정',
        `Run of show for a ${t} ceremony. Template rows move with the ceremony time (set in Settings); typing a time pins a row. Print this page for parents and helpers.`,
        [h('button.btn.primary', { type: 'button', on: { click: () => S().upsert('dayof', { id: U.uid('d-'), time: '', item: '', who: '', place: '' }) } }, '+ Add item'),
          h('button.btn', { type: 'button', on: { click: () => window.print() } }, 'Print')]));
      const rows = S().list('dayof');
      view.appendChild(UI.card('Run of show · 진행 순서', UI.table({
        collection: 'dayof', rows,
        defaultSort: { key: 'time', dir: 1 },
        columns: [
          { key: 'time', label: 'Time', width: '130px', sortValue: (r) => { const x = timeOf(r); return x ? (parseInt(x) < 5 ? 24 * 60 : 0) + parseInt(x.slice(0, 2)) * 60 + parseInt(x.slice(3)) : 9999; }, render: (r, set) => {
            const i = h('input', { type: 'time', value: timeOf(r), 'aria-label': 'Time' });
            i.addEventListener('change', () => set(i.value));
            return h('span', i, !r.time && r.offset != null ? h('div.tiny.muted', (r.offset >= 0 ? '+' : '−') + Math.abs(r.offset) + ' min') : null);
          } },
          { key: 'item', label: 'What', type: 'text', minWidth: '220px' },
          { key: 'who', label: 'Who', type: 'text', minWidth: '140px' },
          { key: 'place', label: 'Where', type: 'text', minWidth: '130px' },
          { key: 'notes', label: 'Notes', type: 'textarea', minWidth: '180px' },
        ],
        empty: 'No schedule yet.',
      })));
      view.appendChild(h('div.section', UI.card('Helpers & roles · 도움 주실 분', h('div',
        h('p.small.ink2', { style: { marginTop: 0 } }, 'Customary helper roles. Ask early, and plan a thank-you (사례) for each; a friend MC or singer usually receives about 10–30만원.'),
        UI.table({
          collection: 'roles', rows: S().list('roles'),
          columns: [
            { key: 'role', label: 'Role', type: 'text', minWidth: '170px' },
            { key: 'side', label: 'Side', type: 'select', options: SIDE, width: '120px' },
            { key: 'person', label: 'Person', type: 'text', minWidth: '130px' },
            { key: 'contact', label: 'Contact', type: 'text', minWidth: '120px' },
            { key: 'confirmed', label: 'Asked & agreed', type: 'check', width: '90px' },
            { key: 'thanks', label: 'Thank-you', type: 'money', num: true, sum: true, sumFmt: U.krw, minWidth: '100px' },
            { key: 'notes', label: 'Notes', type: 'textarea', minWidth: '180px' },
          ],
          empty: 'No roles yet.',
        }),
        h('div', { style: { marginTop: '8px' } }, h('button.btn.sm', { type: 'button', on: { click: () => S().upsert('roles', { id: U.uid('r-'), role: '', side: 'both' }) } }, '+ Add role'))))));
    },
  };
})();
