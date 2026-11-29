/* Sign-in UI: username/password login, first-time admin setup, account menu, and the admin's People & logins panel. */
(function () {
  const WP = window.WP, U = WP.util, UI = WP.ui, h = U.h;
  const S = () => WP.store;
  const A = () => WP.auth;
  const SITE_URL = 'https://mhk-w.github.io/wedding-plan/';
  const SIDES = [{ value: 'groom', label: 'Groom side', color: 'blue' }, { value: 'bride', label: 'Bride side', color: 'pink' }, { value: 'family', label: 'Family / helper', color: 'gray' }];
  const ROLES = [{ value: 'admin', label: 'Admin', color: 'purple' }, { value: 'member', label: 'Member', color: 'gray' }];
  WP.SIDES = SIDES; WP.ROLES = ROLES;

  const txt = (ph, attrs = {}) => h('input', Object.assign({ type: 'text', placeholder: ph, 'aria-label': ph, autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false' }, attrs));
  const pwd = (ph, auto) => h('input', { type: 'password', placeholder: ph, 'aria-label': ph, autocomplete: auto || 'new-password' });
  const status = () => h('div.login-status', { role: 'alert' });

  async function open(opts = {}) {
    if (S().prefs().signedIn && WP.sync.enabled() && !opts.force) return account();
    const cfg = await A().load();
    if (!cfg) return setupAdmin();
    login();
  }

  /* ---------- login ---------- */
  function login() {
    const user = txt('Username', { class: 'input-lg', autocomplete: 'username', value: S().prefs().lastUser || '' });
    const pw = pwd('Password', 'current-password'); pw.classList.add('input-lg');
    const remember = h('input', { type: 'checkbox', checked: true });
    const st = status();
    const m = UI.modal({
      title: 'Sign in', width: '380px',
      body: h('form.login', { on: { submit: (e) => { e.preventDefault(); m.el.querySelector('.foot .btn.primary').click(); } } },
        user, pw, h('label.inline.small', remember, 'Remember me on this browser'), st, h('button', { type: 'submit', hidden: true })),
      actions: [
        { label: 'Just look around', onClick: browse },
        { label: 'Sign in', primary: true, onClick: () => doLogin(user.value, pw.value, remember.checked, st) },
      ],
    });
    setTimeout(() => (user.value ? pw : user).focus(), 50);
  }

  async function doLogin(username, password, remember, st) {
    if (!username || !password) { st.textContent = 'Enter your username and password.'; return false; }
    st.textContent = 'Checking…';
    let p;
    try { p = await A().signIn(username, password); } catch (e) { st.textContent = e.message; return false; }
    WP.sync.setCfg(Object.assign({}, A().DATA, { token: p.k, remember, login: p.u }));
    try { await WP.sync.test(); } catch (e) {
      WP.sync.setCfg({ token: '' });
      st.textContent = /401/.test(e.message) ? 'The shared key has expired. Ask the admin to replace it.' : e.message;
      return false;
    }
    applySession(p);
    await WP.sync.pull({ thenPush: true });
    ensureAccount(p);
    if (p.r === 'admin') processPending();
    WP.refreshChrome(); WP.render();
    UI.toast('Welcome, ' + (p.n || p.u));
    return true;
  }

  function applySession(p) {
    const pr = S().prefs();
    Object.assign(pr, { me: p.u, side: p.s, role: p.r, name: p.n, lastUser: p.u, signedIn: true });
    S().setPref('signedIn', true);
    A().setAdminKey(p.r === 'admin' ? p.a || '' : '');
    try { sessionStorage.removeItem('wp.browse'); } catch (e) { /* ignore */ }
  }
  function ensureAccount(p) {
    const acc = S().list('accounts').find((a) => a.username === p.u);
    if (!acc) S().upsert('accounts', { id: 'acc-' + p.u, username: p.u, name: p.n, side: p.s, role: p.r });
  }
  function browse() {
    try { sessionStorage.setItem('wp.browse', '1'); } catch (e) { /* ignore */ }
    UI.toast('Looking around: changes stay in this browser');
  }

  /* ---------- account menu ---------- */
  function account() {
    const pr = S().prefs();
    UI.modal({
      title: pr.name || pr.me, width: '400px',
      body: h('div.props',
        h('div.p-label', 'Username'), h('div.p-value', pr.me),
        h('div.p-label', 'Side'), h('div.p-value', UI.pill(SIDES, pr.side)),
        h('div.p-label', 'Role'), h('div.p-value', UI.pill(ROLES, pr.role)),
        h('div.p-label', 'Plan'), h('div.p-value', WP.sync.status === 'error' ? 'Sync problem' : 'Synced ' + (WP.sync.lastSync ? U.ago(WP.sync.lastSync) : '—'))),
      actions: [
        { label: 'Sign out', danger: true, onClick: signOut },
        { label: 'Change password', onClick: () => { setTimeout(changePassword, 0); } },
        S().isAdmin() ? { label: 'People & logins', onClick: () => { WP.go('settings'); setTimeout(() => { const el = document.getElementById('users'); if (el) el.scrollIntoView({ behavior: 'smooth' }); }, 200); } } : null,
        { label: 'Done', primary: true },
      ].filter(Boolean),
    });
  }
  function signOut() {
    WP.sync.setCfg({ token: '' });
    A().setAdminKey('');
    S().prefs().role = ''; S().setPref('signedIn', false);
    WP.refreshChrome(); WP.render();
    UI.toast('Signed out');
  }

  /* ---------- admin key ---------- */
  async function adminKey() {
    if (A().adminKey()) return A().adminKey();
    const pw = await UI.prompt('Confirm your password to manage logins', { placeholder: 'Your password', ok: 'Unlock' });
    if (!pw) throw new Error('Cancelled');
    const p = await A().signIn(S().prefs().me, pw);
    if (p.r !== 'admin' || !p.a) throw new Error('This account has no admin key.');
    A().setAdminKey(p.a);
    return p.a;
  }
  const payloadFor = (acc, key, aKey) => {
    const p = { k: key || WP.sync.cfg().token, u: acc.username, n: acc.name || acc.username, s: acc.side || 'family', r: acc.role || 'member' };
    if (p.r === 'admin' && aKey) p.a = aKey;
    return p;
  };

  async function changePassword() {
    const p1 = pwd('New password'), p2 = pwd('Repeat new password');
    const st = status();
    UI.modal({
      title: 'Change password', width: '380px', body: h('div.stack', p1, p2, st),
      actions: [{ label: 'Cancel' }, { label: 'Save', primary: true, onClick: async () => {
        const prob = A().passwordProblem(p1.value);
        if (prob) { st.textContent = prob; return false; }
        if (p1.value !== p2.value) { st.textContent = 'The passwords differ.'; return false; }
        const pr = S().prefs();
        const acc = { username: pr.me, name: pr.name, side: pr.side, role: pr.role };
        try {
          if (S().isAdmin()) {
            const ak = await adminKey();
            const entry = await A().makeEntry(payloadFor(acc, null, ak), p1.value);
            await A().publish(await A().withChanges([entry]), ak);
            UI.toast('Password changed');
          } else {
            const entry = await A().makeEntry(payloadFor(acc), p1.value);
            S().upsert('authPending', { id: entry.id, entry, by: pr.me });
            UI.toast('Saved. It takes effect the next time the admin opens the site.', { ms: 5000 });
          }
          return true;
        } catch (e) { st.textContent = e.message; return false; }
      } }],
    });
  }

  /** members' password changes wait in the private plan until the admin's browser publishes them */
  async function processPending() {
    const pending = S().list('authPending');
    if (!pending.length || !A().adminKey()) return;
    try {
      await A().publish(await A().withChanges(pending.map((p) => p.entry)));
      pending.forEach((p) => S().remove('authPending', p.id));
      UI.toast(`Applied ${pending.length} password change${pending.length > 1 ? 's' : ''}`);
    } catch (e) { console.warn('pending password changes not applied', e); }
  }

  /* ---------- first-time admin setup ---------- */
  function setupAdmin() {
    const name = txt('Your name (shown in the plan)', { autocomplete: 'name' });
    const user = txt('Username');
    let side = 'groom';
    const p1 = pwd('Password'), p2 = pwd('Repeat password');
    const dataKey = pwd('github_pat_… (data key)'), adminKeyIn = pwd('github_pat_… (admin key)');
    const st = status();
    const link = (label) => h('a', { href: 'https://github.com/settings/personal-access-tokens/new', target: '_blank', rel: 'noopener' }, label);
    UI.modal({
      title: 'Create the admin account', width: '540px',
      body: h('div.setup',
        h('div.step', h('div.step-n', '1'), h('div.step-body', h('div.step-title', 'You'),
          h('div.cols.cols-2', { style: { gap: '8px' } }, name, user),
          UI.seg(SIDES.slice(0, 2).map((s) => ({ value: s.value, label: s.label })), side, (v) => { side = v; }),
          h('div.cols.cols-2', { style: { gap: '8px' } }, p1, p2))),
        h('div.step', h('div.step-n', '2'), h('div.step-body', h('div.step-title', 'Two GitHub keys (fine-grained tokens)'),
          dataKey, h('div.tiny.muted', link('Create ↗'), ' Data key → only repo wedding-plan-data → Contents: Read and write. Everyone’s login unlocks this one.'),
          adminKeyIn, h('div.tiny.muted', link('Create ↗'), ' Admin key → only repo wedding-plan → Contents: Read and write. Only your login unlocks it; it lets you manage logins here.'))),
        st),
      actions: [{ label: 'Cancel' }, { label: 'Create', primary: true, onClick: async () => {
        const u = A().norm(user.value);
        for (const prob of [name.value.trim() ? '' : 'Enter your name.', A().usernameProblem(u), A().passwordProblem(p1.value), p1.value === p2.value ? '' : 'The passwords differ.', dataKey.value.trim() ? '' : 'Paste the data key.', adminKeyIn.value.trim() ? '' : 'Paste the admin key.']) {
          if (prob) { st.textContent = prob; return false; }
        }
        st.textContent = 'Checking keys…';
        WP.sync.setCfg(Object.assign({}, A().DATA, { token: dataKey.value.trim(), remember: true, login: u }));
        try { await WP.sync.test(); } catch (e) { st.textContent = 'Data key: ' + e.message; WP.sync.setCfg({ token: '' }); return false; }
        const ak = adminKeyIn.value.trim();
        if (ak === dataKey.value.trim()) { st.textContent = 'You pasted the same key twice. The admin key must be a second token for the repo “wedding-plan”.'; WP.sync.setCfg({ token: '' }); return false; }
        const t = await fetch(`https://api.github.com/repos/${A().SITE.owner}/${A().SITE.repo}`, { headers: { Authorization: 'Bearer ' + ak }, cache: 'no-store' });
        if (!t.ok) { st.textContent = 'Admin key: ' + (await WP.sync.errText(t)); return false; }
        const peek = await fetch(`https://api.github.com/repos/${A().DATA.owner}/${A().DATA.repo}`, { headers: { Authorization: 'Bearer ' + ak }, cache: 'no-store' });
        if (peek.ok) { st.textContent = 'The admin key can see wedding-plan-data, so it is probably the data key. Give the admin key access to “wedding-plan” only.'; return false; }
        st.textContent = 'Encrypting and saving…';
        const p = { k: dataKey.value.trim(), a: ak, u, n: name.value.trim(), s: side, r: 'admin' };
        try { await A().publish({ v: 2, note: 'Encrypted sign-in entries for the wedding plan site.', users: [await A().makeEntry(p, p1.value)] }, ak); }
        catch (e) { st.textContent = /403/.test(e.message) ? 'The admin key cannot write to “wedding-plan”. On GitHub, edit that token: Repository access → only mhk-w/wedding-plan; Permissions → Contents: Read and write. Then press Create again.' : 'Saving auth.json failed: ' + e.message; return false; }
        applySession(p);
        if (side === 'groom' && (S().setting('groomName') || 'Groom') === 'Groom') S().setSetting('groomName', p.n);
        if (side === 'bride' && (S().setting('brideName') || 'Bride') === 'Bride') S().setSetting('brideName', p.n);
        await WP.sync.pull({ thenPush: true });
        ensureAccount(p);
        WP.refreshChrome(); WP.render();
        UI.toast('Admin account created. Add your partner under Settings → People & logins.', { ms: 6000 });
        return true;
      } }],
    });
  }

  /* ---------- admin: People & logins ---------- */
  function credentials(name, username, password) {
    const text = `Wedding plan\n${SITE_URL}\nUsername: ${username}\nPassword: ${password}`;
    UI.modal({
      title: 'Send these to ' + name, width: '420px',
      body: h('div.stack', h('pre.card', { style: { margin: 0, whiteSpace: 'pre-wrap', fontFamily: 'inherit' } }, text), h('div.tiny.muted', 'Share privately (e.g. KakaoTalk). They can change the password after signing in.')),
      actions: [{ label: 'Copy', onClick: () => { navigator.clipboard && navigator.clipboard.writeText(text); UI.toast('Copied'); return false; } }, { label: 'Done', primary: true }],
    });
  }

  function personDialog(acc) {
    const isNew = !acc;
    const name = txt('Display name', { value: acc ? acc.name : '' });
    const user = txt('Username', { value: acc ? acc.username : '', disabled: !isNew });
    let side = acc ? acc.side : 'bride', role = acc ? acc.role : 'member';
    const pw = txt('Temporary password', { value: isNew ? suggestPassword() : '' });
    const st = status();
    UI.modal({
      title: isNew ? 'Add a person' : 'Reset password · ' + acc.name, width: '440px',
      body: h('div.stack',
        isNew ? h('div.cols.cols-2', { style: { gap: '8px' } }, name, user) : null,
        isNew ? UI.seg(SIDES.map((s) => ({ value: s.value, label: s.label })), side, (v) => { side = v; }) : null,
        isNew ? UI.seg(ROLES.map((r) => ({ value: r.value, label: r.label })), role, (v) => { role = v; }) : null,
        h('div', { style: { display: 'flex', gap: '6px' } }, pw, h('button.btn.sm', { type: 'button', on: { click: () => { pw.value = suggestPassword(); } } }, '↻')),
        st),
      actions: [{ label: 'Cancel' }, { label: isNew ? 'Add & save' : 'Reset', primary: true, onClick: async () => {
        const u = A().norm(user.value);
        if (isNew) { const prob = (name.value.trim() ? '' : 'Enter a name.') || A().usernameProblem(u); if (prob) { st.textContent = prob; return false; } }
        const prob = A().passwordProblem(pw.value);
        if (prob) { st.textContent = prob; return false; }
        try {
          const ak = await adminKey();
          st.textContent = 'Saving…';
          const cfg = await A().load();
          const id = await A().idFor(u);
          if (isNew && cfg && cfg.users.some((x) => x.id === id)) { st.textContent = 'That username is taken.'; return false; }
          const a = isNew ? { username: u, name: name.value.trim(), side, role } : acc;
          const entry = await A().makeEntry(payloadFor(a, null, ak), pw.value);
          await A().publish(await A().withChanges([entry]), ak);
          S().upsert('accounts', Object.assign({ id: 'acc-' + u }, a));
          setTimeout(() => credentials(a.name, u, pw.value), 0);
          return true;
        } catch (e) { st.textContent = e.message; return false; }
      } }],
    });
  }

  async function removePerson(acc) {
    if (!(await UI.confirm(`Remove ${acc.name}’s login? Their browser stays signed in until you replace the shared key.`, { danger: true, ok: 'Remove' }))) return;
    try {
      const ak = await adminKey();
      await A().publish(await A().withChanges([], [await A().idFor(acc.username)]), ak);
      S().remove('accounts', acc.id);
      UI.toast('Removed ' + acc.name);
    } catch (e) { UI.toast(e.message, { err: true }); }
  }

  function rotateKey() {
    const accs = S().list('accounts');
    const key = pwd('github_pat_… (new data key)');
    const pws = accs.map((a) => ({ a, input: txt('New password for ' + a.name, { value: a.username === S().prefs().me ? '' : suggestPassword() }) }));
    const st = status();
    UI.modal({
      title: 'Replace the shared data key', width: '500px',
      body: h('div.stack', h('div.small.ink2', 'Use this when the key expires or to cut off a removed person’s browser. Everyone gets a new password.'), key, pws.map((x) => x.input), st),
      actions: [{ label: 'Cancel' }, { label: 'Replace', primary: true, onClick: async () => {
        for (const x of pws) { const prob = A().passwordProblem(x.input.value); if (prob) { st.textContent = x.a.name + ': ' + prob; return false; } }
        try {
          const ak = await adminKey();
          const old = WP.sync.cfg().token;
          WP.sync.setCfg({ token: key.value.trim() });
          try { await WP.sync.test(); } catch (e) { WP.sync.setCfg({ token: old }); st.textContent = 'New key: ' + e.message; return false; }
          const entries = [];
          for (const x of pws) entries.push(await A().makeEntry(payloadFor(x.a, key.value.trim(), ak), x.input.value));
          await A().publish({ v: 2, note: 'Encrypted sign-in entries for the wedding plan site.', users: entries }, ak);
          UI.toast('Key replaced. Revoke the old key on GitHub.', { ms: 6000 });
          return true;
        } catch (e) { st.textContent = e.message; return false; }
      } }],
    });
  }

  function usersPanel() {
    const accs = S().list('accounts').sort((a, b) => (a.role === 'admin' ? -1 : 1) - (b.role === 'admin' ? -1 : 1) || String(a.name).localeCompare(String(b.name)));
    const pending = S().list('authPending').length;
    return UI.block('People & logins', h('div.stack',
      A().adminKey() ? null : UI.callout('🔒', h('span', 'Admin tools are locked in this tab. ', h('a', { href: '#', on: { click: (e) => { e.preventDefault(); adminKey().then(() => WP.render(), (err) => UI.toast(err.message, { err: true })); } } }, 'Unlock')), 'info'),
      pending ? UI.callout('🔑', h('span', `${pending} password change${pending > 1 ? 's' : ''} waiting. `, h('a', { href: '#', on: { click: (e) => { e.preventDefault(); adminKey().then(processPending).then(() => WP.render()); } } }, 'Apply now')), 'warn') : null,
      h('div.grid-wrap', h('table.grid',
        h('thead', h('tr', h('th', 'Name'), h('th', 'Username'), h('th', 'Side'), h('th', 'Role'), h('th', ''))),
        h('tbody', accs.length ? accs.map((a) => h('tr',
          h('td', h('strong', a.name || a.username)), h('td.muted', a.username), h('td', UI.pill(SIDES, a.side)), h('td', UI.pill(ROLES, a.role)),
          h('td', { style: { textAlign: 'right' } },
            h('button.btn.ghost.sm', { type: 'button', on: { click: () => personDialog(a) } }, 'Reset password'),
            a.username !== S().prefs().me ? h('button.btn.ghost.sm.danger', { type: 'button', on: { click: () => removePerson(a) } }, 'Remove') : null))) : h('tr', h('td', { colspan: 5 }, UI.empty('No accounts yet.'))))))),
      { id: 'users', count: accs.length, actions: [h('button.btn.ghost.sm', { type: 'button', on: { click: rotateKey } }, 'Replace shared key'), h('button.btn.primary.sm', { type: 'button', on: { click: () => personDialog(null) } }, '＋ Add person')] });
  }

  function suggestPassword() {
    const words = ['maple', 'river', 'cloud', 'lotus', 'amber', 'pine', 'coral', 'sunny', 'velvet', 'harbor', 'violet', 'meadow', 'cedar', 'plum', 'willow', 'ember'];
    const r = crypto.getRandomValues(new Uint32Array(3));
    return words[r[0] % words.length] + '-' + words[r[1] % words.length] + '-' + (100 + (r[2] % 900));
  }

  WP.signinUI = { open, account, signOut, changePassword, usersPanel, processPending, setupAdmin };
})();
