/* Families & 상견례: the families' meeting, traditions to keep/simplify/skip, invitation dinners, other family prep. */
(function () {
  const WP = window.WP, U = WP.util, UI = WP.ui, h = U.h;
  const S = () => WP.store;
  const O = () => WP.OPT;

  const tradFields = () => [
    { key: 'item', label: 'Custom', type: 'text', minWidth: '180px' },
    { key: 'decision', label: 'Decision', type: 'select', options: O().decision, width: '130px' },
    { key: 'side', label: 'Prepared by', type: 'select', options: O().sideOf, width: '130px' },
    { key: 'cost', label: 'Budget', type: 'money', width: '120px', sum: true, sumFmt: U.krw },
    { key: 'what', label: 'What it is', type: 'text', minWidth: '240px' },
    { key: 'notes', label: 'Notes', type: 'long' },
  ];
  const meetFields = () => [
    { key: 'name', label: 'With', type: 'text', minWidth: '180px', placeholder: 'e.g. 대학 동기들' },
    { key: 'side', label: 'Side', type: 'select', options: O().sideOf, width: '120px' },
    { key: 'date', label: 'Date', type: 'date', width: '150px' },
    { key: 'people', label: 'People', type: 'number', width: '80px', sum: true },
    { key: 'cost', label: 'Cost', type: 'money', width: '120px', sum: true, sumFmt: U.krw },
    { key: 'status', label: 'Status', type: 'select', options: O().meetStatus, width: '120px' },
    { key: 'place', label: 'Place', type: 'text', minWidth: '140px', hiddenByDefault: true },
    { key: 'notes', label: 'Notes', type: 'long' },
  ];

  function sanggyeon() {
    const get = (k, d) => S().kv('prep', 'sg.' + k, d);
    const set = (k) => (v) => { S().setKV('prep', 'sg.' + k, v, { silent: true }); costEl.textContent = U.krw(U.num(get('people', 6)) * U.num(get('perPerson', 70000))); };
    const costEl = h('span', U.krw(U.num(get('people', 6)) * U.num(get('perPerson', 70000))));
    return h('div.cols.cols-2',
      h('div.card', h('div.block-head', { style: { minHeight: 0 } }, h('h3', { style: { fontSize: '.95rem' } }, 'Details'), h('div.actions', UI.pillSelect(O().meetStatus, get('status', 'idea'), set('status'), { label: 'Status' }))),
        UI.props([
          ['📅 Date', UI.input('date', get('date', ''), set('date'))],
          ['🕑 Time', UI.input('time', get('time', ''), set('time'))],
          ['📍 Restaurant', UI.input('text', get('place', ''), set('place'), { placeholder: 'private room (룸)' })],
          ['👥 People', UI.input('number', get('people', 6), set('people'), { min: '2' })],
          ['💴 Per person', UI.moneyInput(get('perPerson', 70000), set('perPerson'))],
          ['🧾 Who pays', UI.pillSelect(O().payer, get('payer', 'groomParents'), set('payer'), { label: 'Who pays' })],
          ['≈ Total', costEl],
        ]),
        h('div.tiny.muted', { style: { marginTop: '6px' } }, 'Seoul private-room courses run about 5.5–8만 per person (13만+ premium). Usually during a trip home, 10–12 months before.')),
      h('div.card', h('h3', { style: { fontSize: '.95rem', marginBottom: '6px' } }, 'Topics to agree'), UI.checklist({ list: 'sg-agenda', placeholder: 'Topic' })));
  }

  WP.pages.family = {
    render(view) {
      const trads = S().list('traditions');
      const meets = S().list('meetups');
      const agenda = UI.checkProgress('sg-agenda');
      const tCfg = { collection: 'traditions', fields: tradFields(), titleKey: 'item', rows: trads, newRecord: () => ({ id: U.uid('tr-'), item: '', decision: 'undecided' }) };
      const mCfg = { collection: 'meetups', fields: meetFields(), rows: meets, defaultSort: { key: 'date', dir: 1 }, newRecord: () => ({ id: U.uid('mt-'), name: '', side: 'both', status: 'idea' }) };
      view.appendChild(UI.pageHead('🤝', 'Families & 상견례', '가족 · 상견례', 'Meeting the families, traditions to keep or skip, and invitation dinners.'));
      view.appendChild(UI.kpis([
        { label: '상견례', value: S().kv('prep', 'sg.date', '') ? U.fmtDate(S().kv('prep', 'sg.date'), { month: 'short', day: 'numeric' }) : 'Not set', sub: (O().meetStatus.find((x) => x.value === S().kv('prep', 'sg.status', 'idea')) || {}).label, accent: true },
        { label: 'Topics agreed', value: `${agenda.done} / ${agenda.total}` },
        { label: 'Traditions decided', value: `${trads.filter((t) => t.decision && t.decision !== 'undecided').length} / ${trads.length}` },
        { label: 'Invitation dinners', value: `${meets.filter((m) => m.status === 'done').length} / ${meets.length}`, sub: U.krw(U.sum(meets, (m) => m.cost)) },
      ]));
      view.appendChild(UI.block('상견례 · families meet', h('div.stack', { style: { gap: 'var(--gap)' } }, sanggyeon(),
        UI.toggleBlock('sg-prep', 'Prepare for the day', h('div.card', UI.checklist({ list: 'sg-prep', placeholder: 'To-do' })), { open: true })),
        { actions: [h('button.btn.ghost.sm', { type: 'button', on: { click: () => WP.openBudgetCat('meeting') } }, 'Budget line →')] }));
      view.appendChild(UI.block('Traditions · keep, simplify or skip', h('div.stack', UI.grid(tCfg), h('div.tiny.muted', '83% of adults say 예단 and 예물 can be skipped or simplified (Sept 2026). Agree on these at the 상견례.')), { count: trads.length }));
      view.appendChild(UI.block('청첩장 모임 · invitation dinners', h('div.stack', UI.grid(mCfg), h('div.tiny.muted', 'Customary dinners where you hand out invitations to friends. From abroad, group them into the trips home.')), { count: meets.length }));
      view.appendChild(UI.block('Other family prep', h('div.card', UI.checklist({ list: 'family-other', placeholder: 'To-do' }))));
    },
  };
})();
