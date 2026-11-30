/* State, persistence, merge, and GitHub sync.

   Shared plan data (synced):
     collections: arrays of records {id, updatedAt, updatedBy, deleted?, ...}
     kv maps:     {v: {key: value}, t: {key: timestamp}, b: {key: who}}
   Merge = per record (collections) and per key (kv maps); newest timestamp wins.
   Deletions are tombstones so they propagate.

   Device-only (never synced): layout prefs, sync config (token), who-am-I. */
(function () {
  const WP = (window.WP = window.WP || {});
  const U = WP.util;

  const LS_DATA = 'wp.data.v1';
  const LS_PREFS = 'wp.prefs.v1';
  const LS_SYNC = 'wp.sync.v1';
  const SCHEMA = 1;

  const COLLECTIONS = ['guests', 'vendors', 'tasks', 'trips', 'payments', 'dayof', 'roles', 'notes', 'scenarios', 'customOptions',
    'checklist', 'traditions', 'meetups', 'hmDest', 'hmItin', 'hmBook', 'hmPlaces', 'accounts', 'authPending', 'customCats', 'invites'];
  const KV = ['settings', 'selection', 'overrides', 'venueqa', 'prep'];

  const listeners = new Set();
  let state = null;

  function emptyState() {
    const s = { schema: SCHEMA };
    COLLECTIONS.forEach((c) => (s[c] = []));
    KV.forEach((k) => (s[k] = { v: {}, t: {}, b: {} }));
    return s;
  }

  function normalize(s) {
    const base = emptyState();
    if (!s || typeof s !== 'object') return base;
    COLLECTIONS.forEach((c) => { base[c] = Array.isArray(s[c]) ? s[c].filter((r) => r && r.id) : []; });
    KV.forEach((k) => {
      const m = s[k] || {};
      base[k] = { v: m.v || {}, t: m.t || {}, b: m.b || {} };
    });
    return base;
  }

  /** Seed records (deterministic ids, updatedAt 0) are added if absent, so new template items reach existing users. */
  function applySeed(s) {
    const seed = WP.DEFAULTS && WP.DEFAULTS.seed ? WP.DEFAULTS.seed() : null;
    if (!seed) return s;
    COLLECTIONS.forEach((c) => {
      if (!seed[c]) return;
      // add new template rows; refresh template rows nobody has edited yet (updatedAt 0) to the latest version
      const idx = new Map(s[c].map((r, i) => [r.id, i]));
      seed[c].forEach((r) => {
        const fresh = Object.assign({ updatedAt: 0 }, r);
        if (!idx.has(r.id)) s[c].push(fresh);
        else { const cur = s[c][idx.get(r.id)]; if (!cur.deleted && !(cur.updatedAt > 0)) s[c][idx.get(r.id)] = fresh; }
      });
    });
    // retired template rows: delete them unless someone edited them (fixed timestamp so every device agrees)
    const retired = (WP.DEFAULTS && WP.DEFAULTS.retired) || {};
    Object.entries(retired).forEach(([c, ids]) => {
      if (!s[c]) return;
      ids.forEach((id) => { const i = s[c].findIndex((r) => r.id === id); if (i >= 0 && !s[c][i].deleted && !(s[c][i].updatedAt > 1)) s[c][i] = { id, deleted: true, updatedAt: 1 }; });
    });
    KV.forEach((k) => {
      if (!seed[k]) return;
      for (const [key, val] of Object.entries(seed[k])) {
        if (!(key in s[k].v)) { s[k].v[key] = val; s[k].t[key] = 0; }
      }
    });
    return s;
  }

  function merge(a, b) {
    a = normalize(a); b = normalize(b);
    const out = emptyState();
    COLLECTIONS.forEach((c) => {
      const map = new Map();
      for (const r of a[c]) map.set(r.id, r);
      for (const r of b[c]) {
        const cur = map.get(r.id);
        if (!cur || (r.updatedAt || 0) > (cur.updatedAt || 0)) map.set(r.id, r);
      }
      out[c] = Array.from(map.values());
    });
    KV.forEach((k) => {
      const keys = new Set([...Object.keys(a[k].v), ...Object.keys(b[k].v), ...Object.keys(a[k].t), ...Object.keys(b[k].t)]);
      for (const key of keys) {
        const ta = a[k].t[key] || 0, tb = b[k].t[key] || 0;
        const src = tb > ta ? b[k] : a[k];
        if (key in src.v) out[k].v[key] = src.v[key];
        out[k].t[key] = Math.max(ta, tb);
        if (src.b[key]) out[k].b[key] = src.b[key];
      }
    });
    return out;
  }

  function stableString(s) {
    const n = normalize(s);
    COLLECTIONS.forEach((c) => n[c].sort((x, y) => (x.id < y.id ? -1 : 1)));
    return JSON.stringify(n);
  }

  /** what someone else changed between two states: {by: ['bride'], parts: ['2 guests', '1 task']} */
  function summarize(a, b, me) {
    const by = new Set();
    const parts = [];
    const nouns = { guests: 'guest', vendors: 'vendor', tasks: 'task', trips: 'trip', payments: 'payment', dayof: 'schedule item', roles: 'role', notes: 'note', scenarios: 'scenario', customOptions: 'custom option', checklist: 'checklist item', traditions: 'tradition', meetups: 'meetup', hmDest: 'destination', hmItin: 'itinerary day', hmBook: 'booking', hmPlaces: 'place', customCats: 'budget line', invites: 'invite' };
    COLLECTIONS.forEach((c) => {
      const old = new Map(a[c].map((r) => [r.id, r.updatedAt || 0]));
      let n = 0;
      b[c].forEach((r) => { if ((r.updatedAt || 0) > (old.get(r.id) || 0) && r.updatedBy !== me) { n++; if (r.updatedBy) by.add(r.updatedBy); } });
      if (n) parts.push(n + ' ' + nouns[c] + (n > 1 ? 's' : ''));
    });
    let k = 0;
    KV.forEach((m) => Object.keys(b[m].t).forEach((key) => { if ((b[m].t[key] || 0) > (a[m].t[key] || 0) && b[m].b[key] !== me) { k++; if (b[m].b[key]) by.add(b[m].b[key]); } }));
    if (k) parts.push(k + (k > 1 ? ' settings/choices' : ' setting'));
    return { by: Array.from(by), parts };
  }

  /* ---------------- device prefs ---------------- */
  const DEFAULT_PREFS = {
    theme: 'auto', scale: 1, density: 'normal', width: 'normal', sidebar: 'open',
    me: 'groom', dashWidgets: null, collapsed: {}, guestCols: null, lastRoute: '#/overview',
  };
  let prefs = Object.assign({}, DEFAULT_PREFS, U.lsGet(LS_PREFS, {}));

  const store = (WP.store = {
    COLLECTIONS, KV,
    get state() { return state; },

    load() {
      const raw = U.lsGet(LS_DATA, null);
      state = applySeed(normalize(raw));
      this.persist();
      return state;
    },
    persist() { U.lsSet(LS_DATA, state); },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    emit(kind) { listeners.forEach((fn) => { try { fn(kind); } catch (e) { console.error(e); } }); },

    who() { return prefs.me || 'guest'; },
    side() { return prefs.side || (prefs.me === 'groom' || prefs.me === 'bride' ? prefs.me : 'family'); },
    isAdmin() { return prefs.role === 'admin'; },
    whoLabel(w) {
      const s = state.settings.v;
      if (w === 'groom') return s.groomName || 'Groom';
      if (w === 'bride') return s.brideName || 'Bride';
      const acc = (state.accounts || []).find((a) => !a.deleted && a.username === w);
      if (acc) return acc.name || acc.username;
      if (w === prefs.me && prefs.name) return prefs.name;
      return w || '—';
    },

    /** local change: persist, notify, schedule sync */
    changed(kind, opts = {}) {
      this.persist();
      if (!opts.silent) this.emit(kind || 'data');
      else this.emit('quiet');
      WP.history && WP.history.maybeAutoSnapshot();
      WP.sync && WP.sync.markDirty();
    },

    /* ---- collections ---- */
    list(c, opts = {}) {
      const rows = (state[c] || []).filter((r) => !r.deleted);
      return opts.sort ? rows.sort(opts.sort) : rows;
    },
    find(c, id) { return (state[c] || []).find((r) => r.id === id && !r.deleted) || null; },
    upsert(c, rec, opts = {}) {
      const arr = state[c];
      const i = arr.findIndex((r) => r.id === rec.id);
      const full = Object.assign({}, i >= 0 ? arr[i] : {}, rec, { updatedAt: Date.now(), updatedBy: this.who() });
      if (!full.id) full.id = U.uid(c.slice(0, 2) + '-');
      if (!full.createdAt) full.createdAt = Date.now();
      if (i >= 0) arr[i] = full; else arr.push(full);
      this.changed(c, opts);
      return full;
    },
    patch(c, id, fields, opts) {
      const cur = this.find(c, id);
      if (!cur) return null;
      return this.upsert(c, Object.assign({}, cur, fields), opts);
    },
    remove(c, id) {
      const arr = state[c];
      const i = arr.findIndex((r) => r.id === id);
      if (i < 0) return;
      arr[i] = { id, deleted: true, updatedAt: Date.now(), updatedBy: this.who() };
      this.changed(c);
    },

    /* ---- kv maps ---- */
    kv(map, key, dflt) { const v = state[map].v[key]; return v === undefined ? dflt : v; },
    setKV(map, key, value, opts = {}) {
      const m = state[map];
      if (JSON.stringify(m.v[key]) === JSON.stringify(value)) return;
      if (value === undefined) delete m.v[key]; else m.v[key] = value;
      m.t[key] = Date.now();
      m.b[key] = this.who();
      this.changed(map, opts);
    },
    setting(key) { return state ? state.settings.v[key] : undefined; },
    setSetting(key, value) { this.setKV('settings', key, value); },
    sel(key, dflt) { return this.kv('selection', key, dflt); },
    setSel(key, value) { this.setKV('selection', key, value); },
    selection() { return Object.assign({}, state.selection.v); },
    overrides() { return Object.assign({}, state.overrides.v); },

    /* ---- whole-state ops ---- */
    replaceAll(newState) { state = applySeed(normalize(newState)); this.changed('all'); },
    mergeIn(other) {
      const before = stableString(state);
      const prev = state;
      state = applySeed(merge(state, other));
      const changed = stableString(state) !== before;
      this.persist();
      if (changed) { this.lastRemote = summarize(prev, state, this.who()); this.emit('remote'); }
      return changed;
    },
    exportJSON() { return JSON.stringify(Object.assign({ exportedAt: new Date().toISOString() }, state), null, 1); },
    resetToDefaults() { this.restore(emptyState()); },

    /** Make an earlier version the current one. Every record and key is re-stamped "now", and records that the
        old version lacks become tombstones, so the restored version wins the next merge on every device. */
    restore(version) {
      const ts = Date.now(), me = this.who();
      const target = applySeed(normalize(U.clone(version)));
      COLLECTIONS.forEach((c) => {
        const ids = new Set(target[c].map((r) => r.id));
        target[c].forEach((r) => { r.updatedAt = ts; r.updatedBy = me; r.restored = true; });
        state[c].forEach((r) => { if (!ids.has(r.id)) target[c].push({ id: r.id, deleted: true, updatedAt: ts, updatedBy: me }); });
      });
      KV.forEach((k) => {
        const keys = new Set([...Object.keys(target[k].v), ...Object.keys(state[k].v)]);
        keys.forEach((key) => { target[k].t[key] = ts; target[k].b[key] = me; });
      });
      state = target;
      this.changed('all');
    },
    merge, normalize, stableString,

    /** recent changes across collections and kv (for the activity feed) */
    recent(limit = 12) {
      const items = [];
      COLLECTIONS.forEach((c) => state[c].forEach((r) => { if (r.updatedAt) items.push({ c, r, ts: r.updatedAt, by: r.updatedBy }); }));
      KV.forEach((k) => Object.entries(state[k].t).forEach(([key, ts]) => { if (ts) items.push({ c: k, key, ts, by: state[k].b[key] }); }));
      return items.sort((a, b) => b.ts - a.ts).slice(0, limit);
    },

    /* ---- device prefs ---- */
    prefs() { return prefs; },
    setPref(k, v) { prefs[k] = v; U.lsSet(LS_PREFS, prefs); this.emit('prefs'); },
    resetPrefs() { const me = prefs.me; prefs = Object.assign({}, DEFAULT_PREFS, { me }); U.lsSet(LS_PREFS, prefs); this.emit('prefs'); },
  });

  /* ================= GitHub sync ================= */
  const DEFAULT_SYNC = { owner: 'mhk-w', repo: 'wedding-plan-data', branch: 'main', path: 'plan.json', token: '', auto: true };
  const SS_TOKEN = 'wp.sync.token';
  let syncCfg = Object.assign({}, DEFAULT_SYNC, U.lsGet(LS_SYNC, {}));
  if (!syncCfg.token) { try { syncCfg.token = sessionStorage.getItem(SS_TOKEN) || ''; } catch (e) { /* ignore */ } }
  let etag = null;
  let remoteSha = U.lsGet('wp.sync.sha', null);

  const sync = (WP.sync = {
    status: 'off', // off | idle | busy | dirty | error
    message: '',
    lastSync: U.lsGet('wp.sync.last', 0),
    dirty: false,

    cfg() { return syncCfg; },
    /** “remember me” off = the key lives only in this tab (sessionStorage), never in localStorage */
    setCfg(c) {
      syncCfg = Object.assign({}, syncCfg, c);
      const saved = Object.assign({}, syncCfg);
      try {
        if (syncCfg.remember === false) { sessionStorage.setItem(SS_TOKEN, syncCfg.token || ''); saved.token = ''; }
        else sessionStorage.removeItem(SS_TOKEN);
      } catch (e) { /* ignore */ }
      U.lsSet(LS_SYNC, saved);
      etag = null;
      this.status = this.enabled() ? 'idle' : 'off';
      store.emit('sync');
    },
    enabled() { return !!(syncCfg.token && syncCfg.owner && syncCfg.repo && syncCfg.path); },
    set(status, message) { this.status = status; this.message = message || ''; store.emit('sync'); },

    url() {
      const c = syncCfg;
      return `https://api.github.com/repos/${encodeURIComponent(c.owner)}/${encodeURIComponent(c.repo)}/contents/${c.path.split('/').map(encodeURIComponent).join('/')}`;
    },
    headers() {
      return { Authorization: 'Bearer ' + syncCfg.token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
    },

    async fetchRemote() {
      const res = await fetch(this.url() + '?ref=' + encodeURIComponent(syncCfg.branch) + '&_=' + Date.now(), { headers: this.headers(), cache: 'no-store' });
      if (res.status === 404) return { data: null, sha: null };
      if (!res.ok) throw new Error(await errText(res));
      const j = await res.json();
      let text;
      if (j.content && j.encoding === 'base64') text = U.b64decode(j.content);
      else {
        const raw = await fetch(this.url() + '?ref=' + encodeURIComponent(syncCfg.branch), { headers: Object.assign(this.headers(), { Accept: 'application/vnd.github.raw+json' }), cache: 'no-store' });
        if (!raw.ok) throw new Error(await errText(raw));
        text = await raw.text();
      }
      let data = null;
      try { data = JSON.parse(text); } catch (e) { throw new Error('Remote plan.json is not valid JSON'); }
      return { data, sha: j.sha };
    },

    /** cheap check for partner changes: conditional GET; a 304 costs nothing against GitHub's rate limit */
    async poll() {
      if (!this.enabled() || this.busy || this.dirty) return false;
      try {
        const h = this.headers();
        if (etag) h['If-None-Match'] = etag;
        const res = await fetch(this.url() + '?ref=' + encodeURIComponent(syncCfg.branch), { headers: h, cache: 'no-store' });
        if (res.status === 304) { this.lastSync = Date.now(); if (this.status !== 'idle') this.set('idle', 'Up to date'); return false; }
        if (!res.ok) { if (res.status === 404) return false; throw new Error(await errText(res)); }
        if (this.busy || this.dirty) return false;
        const j = await res.json();
        etag = res.headers.get('ETag') || null;
        const data = j.content && j.encoding === 'base64' ? JSON.parse(U.b64decode(j.content)) : (await this.fetchRemote()).data;
        const changed = data ? store.mergeIn(data) : false;
        remoteSha = j.sha; U.lsSet('wp.sync.sha', remoteSha);
        this.lastSync = Date.now(); U.lsSet('wp.sync.last', this.lastSync);
        this.set('idle', changed ? 'Pulled changes' : 'Up to date');
        return changed;
      } catch (e) {
        this.set('error', e.message);
        return false;
      }
    },

    async pull(opts = {}) {
      if (!this.enabled()) return false;
      if (this.busy) return false;
      this.busy = true;
      this.set('busy', 'Pulling…');
      try {
        const { data, sha } = await this.fetchRemote();
        let changed = false;
        if (data) changed = store.mergeIn(data);
        remoteSha = sha; U.lsSet('wp.sync.sha', sha);
        this.lastSync = Date.now(); U.lsSet('wp.sync.last', this.lastSync);
        this.busy = false;
        this.set(this.dirty ? 'dirty' : 'idle', changed ? 'Pulled changes' : 'Up to date');
        if (opts.thenPush && (this.dirty || !data)) await this.push();
        return changed;
      } catch (e) {
        this.busy = false;
        this.set('error', e.message);
        return false;
      }
    },

    async push(opts = {}) {
      if (!this.enabled()) return false;
      if (this.busy) { this.pending = true; return false; }
      this.busy = true;
      this.set('busy', 'Saving…');
      try {
        for (let attempt = 0; attempt < 3; attempt++) {
          const { data, sha } = await this.fetchRemote();
          if (data) store.mergeIn(data);
          const body = {
            message: opts.message || `Update plan (${store.whoLabel(store.who())}${syncCfg.login ? ' @' + syncCfg.login : ''})`,
            content: U.b64encode(JSON.stringify(store.state, null, 1)),
            branch: syncCfg.branch,
          };
          if (sha) body.sha = sha;
          const res = await fetch(this.url(), { method: 'PUT', headers: Object.assign(this.headers(), { 'Content-Type': 'application/json' }), body: JSON.stringify(body) });
          if (res.status === 409 || res.status === 422) continue; // someone else saved in between: re-merge and retry
          if (!res.ok) throw new Error(await errText(res));
          const j = await res.json();
          remoteSha = j.content && j.content.sha; U.lsSet('wp.sync.sha', remoteSha);
          this.dirty = false;
          this.lastSync = Date.now(); U.lsSet('wp.sync.last', this.lastSync);
          this.busy = false;
          this.set('idle', 'Saved to GitHub');
          if (this.pending) { this.pending = false; if (this.dirty) this.push(); }
          return true;
        }
        throw new Error('Could not save after 3 attempts (concurrent edits). Try again.');
      } catch (e) {
        this.busy = false;
        this.set('error', e.message);
        return false;
      }
    },

    markDirty() {
      if (!this.enabled()) return;
      this.dirty = true;
      if (this.status !== 'busy') this.set('dirty', 'Unsaved changes');
      if (syncCfg.auto) this.schedulePush();
    },
    schedulePush: U.debounce(function () { WP.sync.push(); }, 2500),

    /** sign-in check: who owns the token, and can it write the data repo? */
    async verify() {
      const u = await fetch('https://api.github.com/user', { headers: this.headers(), cache: 'no-store' });
      if (!u.ok) throw new Error(await errText(u));
      const user = await u.json();
      const repo = await this.test();
      return { login: user.login, name: user.name, avatar: user.avatar_url, repo };
    },
    api(path, init = {}) {
      return fetch('https://api.github.com' + path, Object.assign({ headers: this.headers(), cache: 'no-store' }, init));
    },
    errText,

    async test() {
      const c = syncCfg;
      const res = await fetch(`https://api.github.com/repos/${encodeURIComponent(c.owner)}/${encodeURIComponent(c.repo)}`, { headers: this.headers(), cache: 'no-store' });
      if (!res.ok) throw new Error(await errText(res));
      const j = await res.json();
      return { private: j.private, canPush: j.permissions ? j.permissions.push : undefined, fullName: j.full_name };
    },
  });

  async function errText(res) {
    let msg = res.status + ' ' + res.statusText;
    try { const j = await res.json(); if (j && j.message) msg += ': ' + j.message; } catch (e) { /* ignore */ }
    if (res.status === 401) msg += ' (token invalid or expired)';
    if (res.status === 404) msg += ' (repo/path not found, or the token cannot see this private repo)';
    if (res.status === 403) msg += ' (token lacks permission or rate-limited)';
    return msg;
  }

  sync.status = sync.enabled() ? 'idle' : 'off';
})();
