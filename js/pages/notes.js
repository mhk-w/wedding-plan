/* Notes & decisions: a gallery of notes; open one to write. Decisions are flagged so you can find what was agreed. */
(function () {
  const WP = window.WP, U = WP.util, UI = WP.ui, h = U.h;
  const S = () => WP.store;
  const fields = [
    { key: 'title', label: 'Title', type: 'text' },
    { key: 'decision', label: 'Decision', type: 'check' },
    { key: 'pinned', label: 'Pinned', type: 'check' },
    { key: 'body', label: 'Note', type: 'long', placeholder: 'Write here…' },
  ];
  const cfg = () => ({ collection: 'notes', fields, titleKey: 'title' });

  WP.pages.notes = {
    render(view) {
      let current = UI.viewState('notes', 'all');
      view.appendChild(UI.pageHead('📝', 'Notes', '메모', 'Calls with vendors, talks with parents, ideas. Tick “Decision” for anything agreed.',
        [h('button.btn.primary', { type: 'button', on: { click: () => { const n = S().upsert('notes', { id: U.uid('n-'), title: '', body: '' }); UI.record(cfg(), n); } } }, '＋ New')]));
      const notes = S().list('notes').filter((n) => current === 'all' || n[current]).sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.updatedAt || 0) - (a.updatedAt || 0));
      view.appendChild(UI.views('notes', [{ id: 'all', label: 'All' }, { id: 'decision', label: 'Decisions' }, { id: 'pinned', label: 'Pinned' }], current, () => WP.render()));
      view.appendChild(notes.length ? h('div.gallery', notes.map((n) => h('div.gcard.clickable', { tabindex: '0', on: { click: () => UI.record(cfg(), n), keydown: (e) => { if (e.key === 'Enter') UI.record(cfg(), n); } } },
        h('div.g-title', n.pinned ? '📌' : null, n.title || h('span.muted', 'Untitled')),
        h('div.small.ink2', { style: { whiteSpace: 'pre-line', maxHeight: '7.5em', overflow: 'hidden' } }, String(n.body || '').slice(0, 280)),
        h('div.g-foot', n.decision ? UI.tag('Decision', 'green') : null, h('span.tiny.muted', { style: { marginLeft: 'auto' } }, S().whoLabel(n.updatedBy) + (n.updatedAt ? ' · ' + U.ago(n.updatedAt) : '')))))) : UI.empty('No notes yet.'));
    },
  };
})();
