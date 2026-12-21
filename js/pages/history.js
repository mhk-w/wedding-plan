/* History: every shared save is a version you can open, compare with today and restore. Plus checkpoints and local snapshots. */
(function () {
  const WP = window.WP, U = WP.util, UI = WP.ui, h = U.h;
  const S = () => WP.store;
  let remote = { list: null, page: 1, loading: false, error: '', more: true };

  function preview(data, label, onRestore) {
    const sm = WP.history.summary(data);
    const n = WP.store.normalize(data);
    const r = WP.calc.compute(n.selection.v, n.overrides.v);
    UI.drawer({
      body: h('div',
        h('div.drawer-title', label),
        UI.props([['Guests invited', String(sm.guests)], ['Tasks done', `${sm.tasksDone} / ${sm.tasks}`], ['Vendors', String(sm.vendors)], ['Wedding budget then', U.krw(r.wedding.total) + ' (at today’s prices)'], ['Honeymoon then', U.krw(r.honeymoon.total)]]),
        h('h3', 'Different from today'),
        h('ul.small.ink2', { style: { paddingLeft: '18px' } }, WP.history.diff(data).map((d) => h('li', d))),
        h('div.btn-row', { style: { marginTop: '16px' } },
          h('button.btn.primary', { type: 'button', on: { click: async () => { if (await UI.confirm(`Restore “${label}”? A safety copy of today’s plan is kept.`, { ok: 'Restore' })) { UI.closeDrawers(); await onRestore(); } } } }, '↩︎ Restore this version'),
          h('button.btn', { type: 'button', on: { click: () => U.download('wedding-plan-' + label.replace(/[^\w-]+/g, '_').slice(0, 40) + '.json', JSON.stringify(data, null, 1)) } }, 'Download'))),
    });
  }

  async function loadRemote(reset) {
    if (!WP.sync.enabled()) return;
    if (reset) remote = { list: [], page: 1, loading: false, error: '', more: true };
    remote.loading = true;
    try { const page = await WP.history.commits(remote.page); remote.list = (remote.list || []).concat(page); remote.more = page.length === 40; remote.page++; }
    catch (e) { remote.error = e.message; }
    remote.loading = false;
    if (location.hash.includes('history')) WP.render();
  }

  WP.pages.history = {
    render(view) {
      view.appendChild(UI.pageHead('🕘', 'History', '기록', 'Open any saved version, compare it with today, and restore it.',
        [h('button.btn.primary', { type: 'button', on: { click: async () => {
          const label = await UI.prompt('Name this checkpoint', { placeholder: 'e.g. Before switching venue', ok: 'Save' });
          if (label == null) return;
          const ok = await WP.history.checkpoint(label);
          UI.toast(ok === false ? 'Saved here; shared save failed' : 'Checkpoint saved', { err: ok === false });
          remote.list = null; WP.render();
        } } }, '📌 Checkpoint')]));
      let current = UI.viewState('history', WP.sync.enabled() ? 'shared' : 'device');
      const host = h('div');
      if (current === 'shared') {
        if (!WP.sync.enabled()) host.appendChild(UI.callout('🔒', h('span', 'Sign in to see the shared history. ', h('a', { href: '#', on: { click: (e) => { e.preventDefault(); WP.signIn(); } } }, 'Sign in')), 'info'));
        else {
          if (remote.list === null && !remote.loading) setTimeout(() => loadRemote(true), 0);
          const list = remote.list || [];
          if (remote.error) host.appendChild(UI.callout('⚠️', remote.error, 'warn'));
          host.appendChild(h('div.grid-wrap', h('table.grid',
            h('thead', h('tr', h('th', 'When'), h('th', 'Change'), h('th', ''))),
            h('tbody', list.length ? list.map((c) => h('tr',
              h('td.muted.small', { style: { width: '170px' } }, c.date ? new Date(c.date).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : ''),
              h('td', c.checkpoint ? h('strong', c.message.split('\n')[0]) : c.message.split('\n')[0].replace(/^Update plan /, 'Edited '), c.restore ? UI.tag('restore', 'yellow') : null),
              h('td', { style: { width: '80px' } }, h('button.btn.ghost.sm', { type: 'button', on: { click: async (e) => { e.target.disabled = true; try { const d = await WP.history.version(c.sha); preview(d, c.message.split('\n')[0].replace(/^📌\s*/, ''), async () => { await WP.history.restore(d, c.message.split('\n')[0].slice(0, 60)); remote.list = null; UI.toast('Restored'); WP.render(); }); } catch (err) { UI.toast(err.message, { err: true }); } e.target.disabled = false; } } }, 'Open'))))
              : h('tr', h('td', { colspan: 3 }, UI.empty(remote.loading ? 'Loading…' : 'No versions yet.')))))));
          host.appendChild(h('div.btn-row', { style: { marginTop: '8px' } }, h('button.btn.ghost.sm', { type: 'button', on: { click: () => loadRemote(true) } }, 'Refresh'), remote.more && list.length ? h('button.btn.ghost.sm', { type: 'button', on: { click: () => loadRemote(false) } }, 'Older') : null));
        }
      } else if (current === 'device') {
        const snaps = WP.history.snapshots();
        host.appendChild(h('div.grid-wrap', h('table.grid',
          h('thead', h('tr', h('th', 'When'), h('th', 'Snapshot'), h('th', ''))),
          h('tbody', snaps.length ? snaps.map((s) => h('tr',
            h('td.muted.small', { style: { width: '170px' } }, new Date(s.ts).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })),
            h('td', s.auto ? h('span.muted', s.label) : h('strong', s.label)),
            h('td', { style: { width: '120px' } }, h('button.btn.ghost.sm', { type: 'button', on: { click: () => preview(s.data, s.label, async () => { await WP.history.restore(s.data, s.label); UI.toast('Restored'); }) } }, 'Open'), h('button.btn.ghost.sm.danger', { type: 'button', 'aria-label': 'Delete', on: { click: () => WP.history.removeSnapshot(s.id) } }, '✕'))))
            : h('tr', h('td', { colspan: 3 }, UI.empty('No snapshots yet.')))))));
        host.appendChild(h('div.tiny.muted', { style: { marginTop: '6px' } }, 'This browser keeps an auto-save every 20 minutes of editing, checkpoints, and a copy before every restore.'));
      } else host.appendChild(h('div.card', WP.activity(40)));
      view.appendChild(h('div.block', UI.views('history', [{ id: 'shared', icon: '☁️', label: 'Shared versions' }, { id: 'device', icon: '💻', label: 'This browser' }, { id: 'activity', icon: '⚡', label: 'Recent edits' }], current, (v) => { current = v; WP.render(); }), host));
    },
  };

  WP.activity = function (n) {
    const names = { guests: 'Guest', vendors: 'Vendor', tasks: 'Task', trips: 'Trip', payments: 'Payment', dayof: 'Schedule', roles: 'Role', notes: 'Note', scenarios: 'Scenario', customOptions: 'Option', settings: 'Setting', selection: 'Budget', overrides: 'Quote', venueqa: 'Venue', checklist: 'Checklist', traditions: 'Tradition', meetups: 'Dinner', hmDest: 'Honeymoon', hmItin: 'Itinerary', hmBook: 'Booking', prep: '상견례', accounts: 'Login', authPending: 'Login', invites: 'Invite', customCats: 'Budget line' };
    const items = S().recent(n);
    if (!items.length) return UI.empty('No changes yet.');
    return h('ul.list', items.map((it) => {
      const r = it.r;
      const what = r ? (r.deleted ? 'deleted' : r.name || r.title || r.item || r.role || r.purpose || r.text || r.place || '(untitled)') : it.key.replace(/^cat:|^price:|^sg\./, '');
      return h('li', UI.tag(names[it.c] || it.c, 'gray'), h('span', { style: { flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, what), h('span.when', S().whoLabel(it.by) + ' · ' + U.ago(it.ts)));
    }));
  };
})();
