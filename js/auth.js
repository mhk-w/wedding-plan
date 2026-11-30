/* Username + password sign-in without a server.
   auth.json (public, next to the site) holds one encrypted entry per person:
     id   = SHA-256("wp1:" + username)        → usernames are not readable from the file
     data = AES-GCM(payload) with a key from PBKDF2-SHA256(password, salt, 600k)
     payload = { k: data key, a: admin key (admins only), u: username, n: name, s: side, r: role }
   Invites (auth.json "invites") work the same way with a random one-time code instead of a password:
     id = SHA-256("wp1-invite:" + code), payload = { k, a?, s, r, n (suggested name), by, bn (inviter) }
   The new person's browser decrypts it, builds their own entry and leaves it in the private plan (authPending);
   the admin's browser then publishes that entry and deletes the invite.
   The data key can only read/write plan.json in the private data repo. The admin key can only write auth.json in the
   site repo, so the admin can add people, reset passwords and remove access from the site itself. */
(function () {
  const WP = (window.WP = window.WP || {});
  const ITER = 600000;
  const SITE = { owner: 'mhk-w', repo: 'wedding-plan', branch: 'main', path: 'auth.json' };
  const DATA = { owner: 'mhk-w', repo: 'wedding-plan-data', branch: 'main', path: 'plan.json' };
  const enc = new TextEncoder(), dec = new TextDecoder();
  const b64 = (buf) => { const b = new Uint8Array(buf); let s = ''; for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s); };
  const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const SS_ADMIN = 'wp.adminkey';

  async function keyFrom(password, salt, iter) {
    const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  const norm = (u) => String(u || '').trim().toLowerCase();
  const INV_ALPHA = 'abcdefghjkmnpqrstuvwxyz23456789'; // 31 symbols, no look-alikes (0/o, 1/l/i)
  /** accepts the bare code or the whole invite link */
  const normCode = (c) => { let x = String(c || '').trim(); const m = x.match(/join\/([A-Za-z0-9-]+)/); if (m) x = m[1]; return x.toLowerCase().replace(/[^a-z0-9]/g, ''); };

  const A = (WP.auth = {
    SITE, DATA,
    MIN_PASSWORD: 8,
    config: null,
    sha: null,

    available() { return !!(window.crypto && crypto.subtle); },
    norm,
    async idFor(username) {
      const d = await crypto.subtle.digest('SHA-256', enc.encode('wp1:' + norm(username)));
      return Array.from(new Uint8Array(d)).map((x) => x.toString(16).padStart(2, '0')).join('');
    },

    /** freshest copy: GitHub API (no Pages rebuild delay), else the static file served with the site */
    async load() {
      A.config = null;
      try {
        const res = await fetch(`https://api.github.com/repos/${SITE.owner}/${SITE.repo}/contents/${SITE.path}?ref=${SITE.branch}&_=${Date.now()}`, { cache: 'no-store', headers: { Accept: 'application/vnd.github+json' } });
        if (res.ok) { const j = await res.json(); A.sha = j.sha; A.config = JSON.parse(WP.util.b64decode(j.content)); }
        else if (res.status === 404) { A.sha = null; }
        else throw new Error(String(res.status));
      } catch (e) {
        try { const r = await fetch('auth.json?_=' + Date.now(), { cache: 'no-store' }); if (r.ok) A.config = await r.json(); } catch (e2) { /* ignore */ }
      }
      if (A.config && !(Array.isArray(A.config.users) && A.config.users.length)) A.config = null;
      return A.config;
    },

    async encrypt(obj, password) {
      const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
      const key = await keyFrom(password, salt, ITER);
      const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(obj)));
      return { salt: b64(salt), iv: b64(iv), ct: b64(ct), iter: ITER };
    },
    async decrypt(entry, password) {
      const key = await keyFrom(password, unb64(entry.salt), entry.iter || ITER);
      try { return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(entry.iv) }, key, unb64(entry.ct)))); }
      catch (e) { throw new Error('Wrong username or password'); }
    },
    async makeEntry(payload, password) { return Object.assign({ id: await A.idFor(payload.u) }, await A.encrypt(payload, password)); },

    /* ---- invites ---- */
    normCode,
    /** 12 random symbols (~59 bits), shown as xxxx-xxxx-xxxx */
    newInviteCode() {
      let out = '';
      while (out.length < 12) for (const b of crypto.getRandomValues(new Uint8Array(16))) if (b < 248 && out.length < 12) out += INV_ALPHA[b % 31];
      return out.slice(0, 4) + '-' + out.slice(4, 8) + '-' + out.slice(8);
    },
    async inviteId(code) {
      const d = await crypto.subtle.digest('SHA-256', enc.encode('wp1-invite:' + normCode(code)));
      return Array.from(new Uint8Array(d)).map((x) => x.toString(16).padStart(2, '0')).join('');
    },
    async makeInvite(payload, code, exp) { return Object.assign({ id: await A.inviteId(code), exp }, await A.encrypt(payload, normCode(code))); },
    /** freshest auth.json → the invite for this code, decrypted; throws a readable message otherwise */
    async readInvite(code) {
      const c = normCode(code);
      if (c.length < 12) throw new Error('That invite code looks incomplete. Paste the whole link.');
      const cfg = await A.load();
      const id = await A.inviteId(c);
      const e = cfg && (cfg.invites || []).find((x) => x.id === id);
      if (!e) throw new Error('This invite is not valid any more. It may have been used or cancelled; ask for a new link.');
      if (e.exp && e.exp < Date.now()) throw new Error('This invite has expired. Ask for a new link.');
      let p;
      try { p = await A.decrypt(e, c); } catch (err) { throw new Error('This invite code does not match.'); }
      return Object.assign({ id, exp: e.exp }, p);
    },

    async signIn(username, password) {
      const cfg = A.config || (await A.load());
      if (!cfg) throw new Error('Sign-in is not set up yet.');
      const id = await A.idFor(username);
      const entry = cfg.users.find((u) => u.id === id);
      if (!entry) { await A.decrypt(cfg.users[0], '\u0000' + password).catch(() => {}); throw new Error('Wrong username or password'); }
      return A.decrypt(entry, password);
    },

    /* admin key lives only for this tab */
    adminKey() { try { return sessionStorage.getItem(SS_ADMIN) || ''; } catch (e) { return ''; } },
    setAdminKey(k) { try { if (k) sessionStorage.setItem(SS_ADMIN, k); else sessionStorage.removeItem(SS_ADMIN); } catch (e) { /* ignore */ } },

    /** write auth.json into the site repo with the admin key; the site picks it up immediately via the API */
    async publish(config, adminKey) {
      await A.publishFile(SITE.path, config, adminKey, 'Update sign-in (auth.json)');
      A.config = config;
      return true;
    },
    /** write any public file (e.g. rsvp.json) into the site repo with the admin key */
    async publishFile(path, obj, adminKey, message) {
      adminKey = adminKey || A.adminKey();
      if (!adminKey) throw new Error('Admin key not unlocked in this tab.');
      const url = `https://api.github.com/repos/${SITE.owner}/${SITE.repo}/contents/${path}`;
      const headers = { Authorization: 'Bearer ' + adminKey, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
      for (let attempt = 0; attempt < 3; attempt++) {
        let sha = null;
        const cur = await fetch(url + '?ref=' + SITE.branch + '&_=' + Date.now(), { headers, cache: 'no-store' });
        if (cur.ok) sha = (await cur.json()).sha; else if (cur.status !== 404) throw new Error(await WP.sync.errText(cur));
        const body = { message: message || 'Update ' + path, content: WP.util.b64encode(typeof obj === 'string' ? obj : JSON.stringify(obj, null, 1)), branch: SITE.branch };
        if (sha) body.sha = sha;
        const res = await fetch(url, { method: 'PUT', headers: Object.assign(headers, { 'Content-Type': 'application/json' }), body: JSON.stringify(body) });
        if (res.status === 409 || res.status === 422) continue;
        if (!res.ok) throw new Error(await WP.sync.errText(res));
        if (path === SITE.path) A.sha = (await res.json()).content.sha;
        return true;
      }
      throw new Error('Could not save ' + path + ' (try again).');
    },

    /** apply changes to the current config: upsert entries, remove ids; inv = { add: [invite entries], remove: [invite ids] } */
    async withChanges(upserts = [], removeIds = [], inv = {}) {
      const cfg = (await A.load()) || { v: 2, note: 'Encrypted sign-in entries for the wedding plan site.', users: [] };
      let users = cfg.users.filter((u) => !removeIds.includes(u.id));
      upserts.forEach((e) => { users = users.filter((u) => u.id !== e.id).concat(e); });
      const invites = (cfg.invites || []).filter((x) => !(inv.remove || []).includes(x.id)).concat(inv.add || []);
      const out = { v: 2, note: cfg.note || 'Encrypted sign-in entries for the wedding plan site.', users };
      if (invites.length) out.invites = invites;
      return out;
    },

    usernameProblem(u) { return /^[a-z0-9._-]{3,24}$/.test(norm(u)) ? '' : 'Username: 3–24 letters, numbers, dots, dashes or underscores.'; },
    passwordProblem(p) {
      if (!p || p.length < A.MIN_PASSWORD) return `Password: at least ${A.MIN_PASSWORD} characters.`;
      if (/^(.)\1+$/.test(p) || /^(1234|password|qwer|abcd)/i.test(p)) return 'Password: pick something less guessable.';
      return '';
    },
  });
})();
