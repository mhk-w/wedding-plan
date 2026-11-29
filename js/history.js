/* History: shared versions (every save is a commit of plan.json in the private data repo), named checkpoints,
   and device-local snapshots for offline use. Restoring goes through store.restore() so it wins later merges. */
(function () {
  const WP = (window.WP = window.WP || {});
  const U = WP.util;
  const LS_SNAP = 'wp.snapshots.v1';
  const AUTO_EVERY_MS = 20 * 60 * 1000;
  const AUTO_KEEP = 25;

  const H = (WP.history = {
    /* ---------- local snapshots ---------- */
    snapshots() { return U.lsGet(LS_SNAP, []); },
    saveSnapshots(list) {
      // drop oldest auto snapshots until it fits in localStorage
      let l = list.slice();
      while (!U.lsSet(LS_SNAP, l)) {
        const i = l.map((x) => x.auto).lastIndexOf(true);
        if (i < 0) { if (l.length > 1) l.pop(); else return false; } else l.splice(i, 1);
      }
      return true;
    },
    addSnapshot(label, auto = false) {
      const st = WP.store.state;
      const list = this.snapshots();
      const snap = { id: U.uid('sn-'), ts: Date.now(), label: label || (auto ? 'Auto-save' : 'Checkpoint'), auto, by: WP.store.who(), data: U.clone(st) };
      list.unshift(snap);
      // keep at most AUTO_KEEP auto snapshots; named ones are kept until deleted
      let autos = 0;
      const kept = list.filter((x) => !x.auto || ++autos <= AUTO_KEEP);
      this.saveSnapshots(kept);
      WP.store.emit('history');
      return snap;
    },
    removeSnapshot(id) { this.saveSnapshots(this.snapshots().filter((x) => x.id !== id)); WP.store.emit('history'); },
    maybeAutoSnapshot() {
      // called after every local change; keeps at most one auto snapshot per 20 minutes of editing
      const lastAuto = this.snapshots().find((x) => x.auto);
      if (lastAuto && Date.now() - lastAuto.ts < AUTO_EVERY_MS) return;
      this.addSnapshot('Auto-save', true);
    },

    /* ---------- shared (GitHub) versions ---------- */
    async commits(page = 1) {
      const c = WP.sync.cfg();
      const q = `/repos/${encodeURIComponent(c.owner)}/${encodeURIComponent(c.repo)}/commits?path=${encodeURIComponent(c.path)}&sha=${encodeURIComponent(c.branch)}&per_page=40&page=${page}`;
      const res = await WP.sync.api(q);
      if (!res.ok) throw new Error(await WP.sync.errText(res));
      const arr = await res.json();
      return arr.map((x) => ({
        sha: x.sha,
        message: x.commit.message,
        date: x.commit.committer && x.commit.committer.date,
        login: x.author ? x.author.login : (x.commit.author && x.commit.author.name),
        checkpoint: /^📌|^Checkpoint:/.test(x.commit.message),
        restore: /^↩|^Restore/.test(x.commit.message),
      }));
    },
    async version(sha) {
      const c = WP.sync.cfg();
      const q = `/repos/${encodeURIComponent(c.owner)}/${encodeURIComponent(c.repo)}/contents/${c.path.split('/').map(encodeURIComponent).join('/')}?ref=${sha}`;
      const res = await WP.sync.api(q, { headers: Object.assign(WP.sync.headers(), { Accept: 'application/vnd.github.raw+json' }) });
      if (!res.ok) throw new Error(await WP.sync.errText(res));
      return JSON.parse(await res.text());
    },

    /** named checkpoint: local snapshot + (when signed in) a labelled commit in the shared history */
    async checkpoint(label) {
      label = (label || '').trim() || 'Checkpoint ' + new Date().toLocaleString();
      WP.store.setSetting('lastCheckpoint', { label, ts: Date.now(), by: WP.store.who() });
      this.addSnapshot(label, false);
      if (WP.sync.enabled()) {
        return WP.sync.push({ message: `📌 Checkpoint: ${label} (${WP.store.whoLabel(WP.store.who())})` });
      }
      return true;
    },

    /** restore a version (object). Keeps a safety snapshot of the current state first. */
    async restore(data, label) {
      this.addSnapshot('Before restoring “' + (label || 'version') + '”', false);
      WP.store.restore(data);
      if (WP.sync.enabled()) {
        return WP.sync.push({ message: `↩︎ Restore: ${label || 'earlier version'} (${WP.store.whoLabel(WP.store.who())})` });
      }
      return true;
    },

    /** short description of how a version differs from the current state */
    diff(data) {
      const a = WP.store.normalize(data), b = WP.store.state;
      const out = [];
      const names = { guests: 'guests', vendors: 'vendors', tasks: 'tasks', trips: 'trips', payments: 'payments', dayof: 'schedule items', roles: 'roles', notes: 'notes', scenarios: 'scenarios', customOptions: 'custom options' };
      WP.store.COLLECTIONS.forEach((c) => {
        const live = (arr) => new Map(arr.filter((r) => !r.deleted).map((r) => [r.id, r]));
        const A = live(a[c]), B = live(b[c]);
        let added = 0, removed = 0, changed = 0;
        B.forEach((r, id) => { if (!A.has(id)) added++; else if (JSON.stringify(strip(A.get(id))) !== JSON.stringify(strip(r))) changed++; });
        A.forEach((r, id) => { if (!B.has(id)) removed++; });
        if (added || removed || changed) out.push(`${names[c]}: ${[added && '+' + added + ' since', removed && removed + ' removed since', changed && changed + ' edited since'].filter(Boolean).join(', ')}`);
      });
      let kvChanged = 0;
      WP.store.KV.forEach((k) => {
        const keys = new Set([...Object.keys(a[k].v), ...Object.keys(b[k].v)]);
        keys.forEach((key) => { if (JSON.stringify(a[k].v[key]) !== JSON.stringify(b[k].v[key])) kvChanged++; });
      });
      if (kvChanged) out.push(`${kvChanged} settings/calculator choices differ`);
      return out.length ? out : ['Identical to the current plan'];
    },
    summary(data) {
      const s = WP.store.normalize(data);
      const live = (c) => s[c].filter((r) => !r.deleted);
      const guests = live('guests');
      return {
        guests: guests.reduce((n, g) => n + U.num(g.size, 1), 0),
        tasksDone: live('tasks').filter((t) => t.status === 'done').length,
        tasks: live('tasks').length,
        vendors: live('vendors').length,
        payments: live('payments').length,
      };
    },
  });
  function strip(r) { const x = Object.assign({}, r); delete x.updatedAt; delete x.updatedBy; delete x.restored; return x; }
})();
