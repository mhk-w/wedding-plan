/* History & checkpoints: browse every shared save (GitHub commits) and this device's snapshots; preview, restore, download. */
(function () {
  const WP = window.WP, U = WP.util, UI = WP.ui, h = U.h;
  const S = () => WP.store;
  let remote = { list: null, page: 1, loading: false, error: '', more: true };

  function preview(data, label, onRestore) {
    const sm = WP.history.summary(data);
    const diff = WP.history.diff(data);
    const r = WP.calc.compute(WP.store.normalize(data).selection.v, WP.store.normalize(data).overrides.v);
    UI.modal({
      title: 'Version: ' + label, width: '640px',
      body: h('div',
        h('dl.kv', h('dt', 'Guests invited'), h('dd', String(sm.guests)), h('dt', 'Tasks done'), h('dd', `${sm.tasksDone} / ${sm.tasks}`), h('dt', 'Vendors'), h('dd', String(sm.vendors)), h('dt', 'Payments'), h('dd', String(sm.payments)), h('dt', 'Calculator total then'), h('dd', U.moneyText(r.total) + ' (at today’s prices)')),
        h('h3', { style: { fontSize: '.95rem', margin: '14px 0 4px' } }, 'Compared with the current plan'),
        h('ul.small.ink2', diff.map((d) => h('li', d))),
        h('p.small.muted', 'Restoring keeps a safety snapshot of the current plan first, so you can undo the restore.')),
      actions: [
        { label: 'Download JSON', onClick: () => { U.download(`wedding-plan-${label.replace(/[^\w-]+/g, '_').slice(0, 40)}.json`, JSON.stringify(data, null, 1)); return false; } },
        { label: 'Close' },
        { label: 'Restore this version', primary: true, onClick: async () => { if (await UI.confirm(`Restore “${label}”? Your partner will see the restored plan on their next sync.`, { ok: 'Restore' })) await onRestore(); } },
      ],
    });
  }

  async function loadRemote(reset) {
    if (!WP.sync.enabled()) return;
    if (reset) remote = { list: [], page: 1, loading: false, error: '', more: true };
    remote.loading = true; remote.error = '';
    try {
      const page = await WP.history.commits(remote.page);
      remote.list = (remote.list || []).concat(page);
      remote.more = page.length === 40;
      remote.page++;
    } catch (e) { remote.error = e.message; }
    remote.loading = false;
    if (location.hash.includes('history')) WP.render();
  }

  function remoteSection() {
    if (!WP.sync.enabled()) {
      return UI.card('Shared history', h('div', h('p.small.ink2', 'Sign in with GitHub to keep a full shared history: every save becomes a version you can open and restore.'), h('button.btn.primary', { type: 'button', on: { click: () => WP.signIn() } }, 'Sign in')));
    }
    if (remote.list === null && !remote.loading) setTimeout(() => loadRemote(true), 0);
    const list = remote.list || [];
    const body = h('div',
      h('p.small.ink2', { style: { marginTop: 0 } }, 'Every save to the shared plan, newest first. 📌 marks named checkpoints. Opening a version shows how it differs from today.'),
      remote.error ? h('div.note-box.warn.small', remote.error) : null,
      list.length ? h('div.table-wrap', h('table',
        h('thead', h('tr', h('th', 'When'), h('th', 'By'), h('th', 'Message'), h('th', ''))),
        h('tbody', list.map((c) => h('tr',
          h('td.small.nowrap', c.date ? new Date(c.date).toLocaleString() : ''),
          h('td.small', c.login ? '@' + c.login : ''),
          h('td.small', c.checkpoint ? h('strong', c.message.split('\n')[0]) : c.message.split('\n')[0]),
          h('td.actions', h('button.btn.sm', { type: 'button', on: { click: async (e) => {
            e.target.disabled = true;
            try {
              const data = await WP.history.version(c.sha);
              preview(data, c.message.split('\n')[0].replace(/^📌\s*/, ''), async () => { await WP.history.restore(data, c.message.split('\n')[0].slice(0, 60)); remote.list = null; UI.toast('Restored'); WP.render(); });
            } catch (err) { UI.toast(err.message, { err: true }); }
            e.target.disabled = false;
          } } }, 'Open'))))))) : h('p.small.muted', remote.loading ? 'Loading…' : 'No shared versions yet. They appear after the first save.'),
      h('div', { style: { marginTop: '8px', display: 'flex', gap: '8px' } },
        h('button.btn.sm', { type: 'button', on: { click: () => loadRemote(true) } }, 'Refresh'),
        remote.more && list.length ? h('button.btn.sm', { type: 'button', disabled: remote.loading, on: { click: () => loadRemote(false) } }, 'Load older') : null));
    return UI.card('Shared history (GitHub)', body);
  }

  function localSection() {
    const snaps = WP.history.snapshots();
    return UI.card('Snapshots on this device', h('div',
      h('p.small.ink2', { style: { marginTop: 0 } }, 'Kept in this browser: an auto-save every 20 minutes of editing (last 25 kept), plus named checkpoints and a safety copy before every restore or import.'),
      snaps.length ? h('div.table-wrap', h('table',
        h('thead', h('tr', h('th', 'When'), h('th', 'Label'), h('th', 'By'), h('th', ''))),
        h('tbody', snaps.map((s) => h('tr',
          h('td.small.nowrap', new Date(s.ts).toLocaleString()),
          h('td.small', s.auto ? h('span.muted', s.label) : h('strong', s.label)),
          h('td.small', S().whoLabel(s.by)),
          h('td.actions', h('span.mini-actions',
            h('button.btn.sm', { type: 'button', on: { click: () => preview(s.data, s.label, async () => { await WP.history.restore(s.data, s.label); UI.toast('Restored'); }) } }, 'Open'),
            h('button.btn.sm.ghost.danger', { type: 'button', title: 'Delete snapshot', on: { click: () => WP.history.removeSnapshot(s.id) } }, '✕')))))))) : h('p.small.muted', 'No snapshots yet.')));
  }

  WP.pages.history = {
    render(view) {
      const last = S().setting('lastCheckpoint');
      view.appendChild(UI.pageHead('History & checkpoints', '변경 기록 · 되돌리기',
        'Name a checkpoint before big changes (e.g. “Before switching venue”). Any earlier version can be opened, compared with today and restored. Restoring never deletes history.',
        [h('button.btn.primary', { type: 'button', on: { click: async () => {
          const label = await UI.prompt('Name this checkpoint', { placeholder: 'e.g. After meeting both families', ok: 'Save checkpoint' });
          if (label == null) return;
          const ok = await WP.history.checkpoint(label);
          UI.toast(ok === false ? 'Saved on this device; shared save failed: ' + WP.sync.message : 'Checkpoint saved', { err: ok === false });
          remote.list = null; WP.render();
        } } }, '📌 Save checkpoint')]));
      if (last) view.appendChild(h('p.small.muted', `Last checkpoint: “${last.label}” by ${S().whoLabel(last.by)}, ${U.ago(last.ts)}.`));
      view.appendChild(h('div.grid.cols-2', remoteSection(), localSection()));
      view.appendChild(h('div.section', UI.card('Recent changes', activity(30)), {}));
    },
  };

  function activity(n) {
    const names = { guests: 'Guest', vendors: 'Vendor', tasks: 'Task', trips: 'Trip', payments: 'Payment', dayof: 'Schedule', roles: 'Role', notes: 'Note', scenarios: 'Scenario', customOptions: 'Custom option', settings: 'Setting', selection: 'Calculator', overrides: 'Quote', venueqa: 'Venue note' };
    const items = S().recent(n);
    if (!items.length) return UI.empty('No changes yet.');
    return h('ul.list', items.map((it) => {
      const r = it.r;
      const what = r ? (r.deleted ? 'deleted' : (r.name || r.title || r.item || r.role || r.purpose || '(untitled)')) : it.key.replace(/^cat:/, '').replace(/^price:/, '');
      return h('li', h('span.badge', names[it.c] || it.c), h('span', what), h('span.when', S().whoLabel(it.by) + ' · ' + U.ago(it.ts)));
    }));
  }
  WP.activity = activity;
})();
