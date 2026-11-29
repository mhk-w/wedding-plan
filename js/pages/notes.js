/* Notes & decisions: a shared notebook; decisions are flagged so you can see what was agreed and when. */
(function () {
  const WP = window.WP, U = WP.util, UI = WP.ui, h = U.h;
  const S = () => WP.store;
  let filter = 'all';

  function noteCard(n) {
    const title = UI.input('text', n.title, (v) => S().patch('notes', n.id, { title: v }, { silent: true }), { placeholder: 'Title', style: { width: '100%', fontWeight: 600, border: '0', padding: '2px 0', background: 'transparent' }, 'aria-label': 'Title' });
    const body = h('textarea', { rows: Math.min(14, Math.max(4, String(n.body || '').split('\n').length + 1)), placeholder: 'Write here…', 'aria-label': 'Note' });
    body.value = n.body || '';
    body.addEventListener('change', () => S().patch('notes', n.id, { body: body.value }, { silent: true }));
    return h('section.card', { style: n.pinned ? { borderColor: 'var(--accent)' } : null },
      h('div', { style: { display: 'flex', gap: '6px', alignItems: 'center', marginBottom: '6px' } },
        n.decision ? UI.badge('Decision', 'accent') : null, n.pinned ? UI.badge('Pinned', 'info') : null,
        h('span.tiny.muted', { style: { marginLeft: 'auto' } }, S().whoLabel(n.updatedBy) + (n.updatedAt ? ' · ' + U.ago(n.updatedAt) : ''))),
      title, body,
      h('div', { style: { display: 'flex', gap: '10px', marginTop: '8px', flexWrap: 'wrap', alignItems: 'center' } },
        h('label.inline.small', UI.input('checkbox', n.decision, (v) => S().patch('notes', n.id, { decision: v })), 'Decision'),
        h('label.inline.small', UI.input('checkbox', n.pinned, (v) => S().patch('notes', n.id, { pinned: v })), 'Pin'),
        h('button.btn.sm.ghost.danger', { type: 'button', style: { marginLeft: 'auto' }, on: { click: async () => { if (await UI.confirm('Delete this note?', { danger: true, ok: 'Delete' })) S().remove('notes', n.id); } } }, 'Delete')));
  }

  WP.pages.notes = {
    render(view) {
      view.appendChild(UI.pageHead('Notes & decisions', '메모 · 결정 기록',
        'Meeting notes with parents, vendor calls, ideas. Tick “Decision” for anything agreed so it is easy to find later.',
        [h('button.btn.primary', { type: 'button', on: { click: () => S().upsert('notes', { id: U.uid('n-'), title: '', body: '', decision: false }) } }, '+ New note')]));
      view.appendChild(h('div.toolbar', UI.seg([{ value: 'all', label: 'All' }, { value: 'decision', label: 'Decisions' }, { value: 'pinned', label: 'Pinned' }], filter, (v) => { filter = v; WP.render(); })));
      const notes = S().list('notes').filter((n) => filter === 'all' || n[filter]).sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.updatedAt || 0) - (a.updatedAt || 0));
      view.appendChild(notes.length ? h('div.grid.cols-2', notes.map(noteCard)) : UI.empty('No notes yet.'));
    },
  };
})();
