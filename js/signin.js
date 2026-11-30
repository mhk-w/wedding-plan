/* Sign-in UI: username/password login, creating an account from an invite link, first-time admin setup, account menu,
   and the admin's People & logins panel (people, invite links, pending logins). */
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
        user, pw, h('label.inline.small', remember, 'Remember me on this browser'), st, h('button', { type: 'submit', hidden: true }),
        h('div.login-alt', 'New here? ', h('a', { href: '#', on: { click: (e) => { e.preventDefault(); m.close(); createAccount(); } } }, 'Create an account'))),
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

  /* ---------- create an account from an invite ---------- */
  function createAccount(code0) {
    const pr = S().prefs();
    const codeIn = txt('Invite link or code', { value: code0 || '' });
    const info = h('div.invite-info');
    const name = txt('Your name (shown in the plan)', { autocomplete: 'name' });
    const user = txt('Choose a username', { autocomplete: 'username' });
    const p1 = pwd('Choose a password'), p2 = pwd('Repeat password');
    const remember = h('input', { type: 'checkbox', checked: true });
    const st = status();
    let inv = null, invFor = '';
    async function check() {
      const c = A().normCode(codeIn.value);
      if (!c) { inv = null; info.replaceChildren(); return null; }
      if (inv && invFor === c) return inv;
      info.replaceChildren(h('span.small.muted', 'Checking invite…'));
      try {
        inv = await A().readInvite(c); invFor = c;
        info.replaceChildren(h('span.small', '✓ Invited by ', h('strong', inv.bn || inv.by || 'the admin'), ' '), UI.pill(SIDES, inv.s), UI.pill(ROLES, inv.r));
        if (inv.n && !name.value) name.value = inv.n;
        st.textContent = '';
        return inv;
      } catch (e) { inv = null; info.replaceChildren(); st.textContent = e.message; return null; }
    }
    codeIn.addEventListener('change', check);
    const signedIn = pr.signedIn && WP.sync.enabled();
    const m = UI.modal({
      title: 'Create your account', width: '420px',
      body: h('form.login', { on: { submit: (e) => { e.preventDefault(); m.el.querySelector('.foot .btn.primary').click(); } } },
        code0 ? null : h('div.small.ink2', 'You need an invite link from whoever manages this plan. Paste it here.'),
        code0 ? null : codeIn,
        info, name, user, h('div.cols.cols-2', { style: { gap: '8px' } }, p1, p2),
        h('label.inline.small', remember, 'Remember me on this browser'),
        signedIn ? h('div.tiny.muted', `You are signed in as ${pr.name || pr.me}. Creating an account switches this browser to the new one.`) : null,
        st, h('button', { type: 'submit', hidden: true })),
      actions: [
        { label: 'I have an account', onClick: () => { setTimeout(login, 0); } },
        { label: 'Create account', primary: true, onClick: async () => {
          const u = A().norm(user.value);
          for (const prob of [A().normCode(codeIn.value) ? '' : 'Paste your invite link or code.', name.value.trim() ? '' : 'Enter your name.', A().usernameProblem(u), A().passwordProblem(p1.value), p1.value === p2.value ? '' : 'The passwords differ.']) {
            if (prob) { st.textContent = prob; return false; }
          }
          const i = await check();
          if (!i) return false;
          st.textContent = 'Creating your account…';
          try { return await join(i, { u, n: name.value.trim(), pw: p1.value, remember: remember.checked }, st); }
          catch (e) { st.textContent = e.message; return false; }
        } },
      ],
    });
    if (code0) check();
    setTimeout(() => (code0 ? name : codeIn).focus(), 50);
  }

  /** the invite gives this browser the data key; the new login waits in the plan until the admin's browser publishes it */
  async function join(inv, f, st) {
    const id = await A().idFor(f.u);
    const cfg = await A().load();
    if (cfg && cfg.users.some((x) => x.id === id)) { st.textContent = 'That username is taken. Pick another.'; return false; }
    const prevToken = WP.sync.cfg().token || '';
    WP.sync.setCfg(Object.assign({}, A().DATA, { token: inv.k, remember: f.remember, login: f.u }));
    try { await WP.sync.test(); } catch (e) {
      WP.sync.setCfg({ token: prevToken });
      st.textContent = /401/.test(e.message) ? 'The key inside this invite has expired. Ask for a new link.' : e.message;
      return false;
    }
    await WP.sync.pull();
    if (S().list('accounts').some((a) => a.username === f.u) || S().list('authPending').some((x) => x.id === id)) {
      WP.sync.setCfg({ token: prevToken });
      st.textContent = 'That username is taken. Pick another.';
      return false;
    }
    const p = { k: inv.k, u: f.u, n: f.n, s: inv.s || 'family', r: inv.r === 'admin' ? 'admin' : 'member' };
    if (p.r === 'admin' && inv.a) p.a = inv.a;
    const entry = await A().makeEntry(p, f.pw);
    applySession(p);
    S().upsert('authPending', { id, entry, by: f.u, kind: 'signup', invite: inv.id, name: f.n, at: Date.now() }, { silent: true });
    S().upsert('accounts', { id: 'acc-' + f.u, username: f.u, name: f.n, side: p.s, role: p.r }, { silent: true });
    if (S().find('invites', inv.id)) S().patch('invites', inv.id, { usedBy: f.u, usedAt: Date.now() }, { silent: true });
    if (p.s === 'groom' && (S().setting('groomName') || 'Groom') === 'Groom') S().setSetting('groomName', f.n);
    if (p.s === 'bride' && (S().setting('brideName') || 'Bride') === 'Bride') S().setSetting('brideName', f.n);
    await WP.sync.push();
    if (p.r === 'admin') await processPending();
    WP.refreshChrome(); WP.render();
    UI.toast(p.r === 'admin' ? `Welcome, ${f.n}. Your account is ready on every device.` : `Welcome, ${f.n}. You are signed in here; other devices work once ${inv.bn || 'the admin'}’s browser confirms your login (automatic).`, { ms: 8000 });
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
    const pw = await UI.prompt('Confirm your password to manage logins', { placeholder: 'Your password', ok: 'Unlock', type: 'password' });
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

  /** new accounts and members' password changes wait in the private plan until an admin's browser publishes them.
      A signup needs its invite to still exist and a new username; a password change must be for an existing login. */
  let applying = false;
  async function processPending() {
    const pending = S().list('authPending');
    if (!A().adminKey() || applying) return;
    const cfg0 = A().config || (await A().load());
    const expired = ((cfg0 && cfg0.invites) || []).filter((i) => i.exp && i.exp < Date.now()).map((i) => i.id);
    if (!pending.length && !expired.length) return;
    applying = true;
    try {
      const cfg = await A().load();
      const users = cfg ? cfg.users : [], invites = (cfg && cfg.invites) || [];
      const ok = [], bad = [];
      pending.forEach((p) => {
        const valid = p.entry && p.entry.id === p.id && (p.kind === 'signup'
          ? !users.some((u) => u.id === p.id) && invites.some((i) => i.id === p.invite)
          : users.some((u) => u.id === p.id));
        (valid ? ok : bad).push(p);
      });
      const used = [...new Set(ok.filter((p) => p.kind === 'signup').map((p) => p.invite))];
      const drop = used.concat(invites.filter((i) => i.exp && i.exp < Date.now() && !used.includes(i.id)).map((i) => i.id));
      if (ok.length || drop.length) await A().publish(await A().withChanges(ok.map((p) => p.entry), [], { remove: drop }));
      pending.forEach((p) => S().remove('authPending', p.id));
      used.forEach((id) => { if (S().find('invites', id)) S().remove('invites', id); });
      const nNew = ok.filter((p) => p.kind === 'signup').length, nPw = ok.length - nNew;
      const parts = [nNew ? `${nNew} new account${nNew > 1 ? 's' : ''} (${ok.filter((p) => p.kind === 'signup').map((p) => p.name || p.by).join(', ')})` : '', nPw ? `${nPw} password change${nPw > 1 ? 's' : ''}` : ''].filter(Boolean);
      if (parts.length) UI.toast('Confirmed ' + parts.join(' and '));
      if (bad.length) { console.warn('pending logins rejected', bad.map((p) => p.by)); UI.toast(`Skipped ${bad.length} login change${bad.length > 1 ? 's' : ''} that did not match an invite or account`, { err: true }); }
    } catch (e) { console.warn('pending logins not applied', e); }
    finally { applying = false; }
  }
  /** an admin whose tab is locked hears about new accounts once per tab */
  let nudged = '';
  function nudgePending() {
    if (!S().isAdmin() || A().adminKey()) return;
    const sign = S().list('authPending').filter((p) => p.kind === 'signup');
    const keyNow = sign.map((p) => p.id).join();
    if (!sign.length || keyNow === nudged) return;
    nudged = keyNow;
    UI.toast(`${sign.map((p) => p.name || p.by).join(', ')} created ${sign.length > 1 ? 'accounts' : 'an account'}. Confirm so it works on every device.`, {
      ms: 12000, action: { label: 'Confirm', onClick: () => adminKey().then(processPending).then(() => WP.render(), (e) => UI.toast(e.message, { err: true })) },
    });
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
      body: h('div.stack', h('div.small.ink2', 'Use this when the key expires or to cut off a removed person’s browser. Everyone gets a new password, and open invite links stop working.'), key, pws.map((x) => x.input), st),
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
          S().list('invites').forEach((i) => S().remove('invites', i.id));
          UI.toast('Key replaced. Revoke the old key on GitHub. Open invite links no longer work.', { ms: 6000 });
          return true;
        } catch (e) { st.textContent = e.message; return false; }
      } }],
    });
  }

  /* ---------- admin: invite links ---------- */
  const inviteLink = (code) => SITE_URL + '#/join/' + code;
  function inviteDialog() {
    const name = txt('Their name (optional)');
    let side = 'bride', role = 'member', days = 14;
    const st = status();
    UI.modal({
      title: 'Invite someone', width: '460px',
      body: h('div.stack',
        h('div.small.ink2', 'They open the link, choose their own username and password, and they’re in. The link works once.'),
        name,
        UI.seg(SIDES.map((x) => ({ value: x.value, label: x.label })), side, (v) => { side = v; }, { label: 'Side' }),
        UI.seg(ROLES.map((x) => ({ value: x.value, label: x.label })), role, (v) => { role = v; }, { label: 'Role' }),
        h('div.row-ctl.small', h('span.muted', 'Link works for'), UI.seg([{ value: 3, label: '3 days' }, { value: 14, label: '2 weeks' }, { value: 60, label: '2 months' }, { value: 0, label: 'No limit', title: 'Works until it is used, you cancel it, or the shared key is replaced' }], days, (v) => { days = v; })),
        st),
      actions: [{ label: 'Cancel' }, { label: 'Create link', primary: true, onClick: async () => {
        try {
          const ak = await adminKey();
          st.textContent = 'Creating…';
          const pr = S().prefs();
          const code = A().newInviteCode();
          const exp = days ? Date.now() + days * 864e5 : 0; // 0 = no time limit
          const payload = { k: WP.sync.cfg().token, s: side, r: role, n: name.value.trim(), by: pr.me, bn: pr.name || pr.me };
          if (role === 'admin') payload.a = ak;
          const entry = await A().makeInvite(payload, code, exp);
          await A().publish(await A().withChanges([], [], { add: [entry] }), ak);
          const link = inviteLink(code);
          // admin invites carry the admin key, so their link is shown once and never stored in the shared plan
          S().upsert('invites', { id: entry.id, name: payload.n, side, role, exp, by: pr.me, link: role === 'admin' ? '' : link });
          setTimeout(() => showInvite(payload.n, link, exp, role), 0);
          return true;
        } catch (e) { st.textContent = e.message; return false; }
      } }],
    });
  }
  function showInvite(name, link, exp, role) {
    const when = exp ? 'works once, until ' + U.fmtDate(new Date(exp)) : 'works once';
    const text = `${name ? name + ', here' : 'Here'} is your invite to our wedding plan. Open it to create your account:\n${link}\n(${when})`;
    const copy = (t, what) => { navigator.clipboard && navigator.clipboard.writeText(t); UI.toast(what + ' copied'); return false; };
    UI.modal({
      title: 'Invite link' + (name ? ' for ' + name : ''), width: '480px',
      body: h('div.stack',
        h('input.input-lg', { type: 'text', readonly: true, value: link, on: { focus: (e) => e.target.select() } }),
        h('pre.card', { style: { margin: 0, whiteSpace: 'pre-wrap', fontFamily: 'inherit', fontSize: '.88rem' } }, text),
        h('div.tiny.muted', 'Send it privately (KakaoTalk, iMessage). Anyone with the link can join until it is used' + (exp ? ', expires or is cancelled.' : ' or you cancel it.')),
        role === 'admin' ? UI.callout('🔑', 'This link gives admin rights and is not saved anywhere. Copy it now.', 'warn') : null),
      actions: [{ label: 'Copy link', onClick: () => copy(link, 'Link') }, { label: 'Copy message', onClick: () => copy(text, 'Message') }, { label: 'Done', primary: true }],
    });
  }
  async function cancelInvite(i) {
    if (!(await UI.confirm(`Cancel the invite${i.name ? ' for ' + i.name : ''}? The link stops working.`, { danger: true, ok: 'Cancel invite' }))) return;
    try {
      const ak = await adminKey();
      await A().publish(await A().withChanges([], [], { remove: [i.id] }), ak);
      S().remove('invites', i.id);
      UI.toast('Invite cancelled');
    } catch (e) { UI.toast(e.message, { err: true }); }
  }
  function invitesTable() {
    const invs = S().list('invites').sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    if (!invs.length) return null;
    const expired = (i) => !!i.exp && i.exp < Date.now();
    const stat = (i) => (i.usedBy ? UI.tag('Joined · confirming', 'yellow') : expired(i) ? UI.tag('Expired', 'gray') : UI.tag(i.exp ? 'Open until ' + U.fmtDate(new Date(i.exp)) : 'Open · no time limit', 'blue'));
    return h('div.stack', { style: { gap: '6px' } }, h('div.small.muted', 'Invite links'),
      h('div.grid-wrap', h('table.grid',
        h('thead', h('tr', h('th', 'For'), h('th', 'Side'), h('th', 'Role'), h('th', 'Status'), h('th', ''))),
        h('tbody', invs.map((i) => h('tr',
          h('td', i.name ? h('strong', i.name) : h('span.muted', 'Anyone with the link')), h('td', UI.pill(SIDES, i.side)), h('td', UI.pill(ROLES, i.role)), h('td', stat(i)),
          h('td', { style: { textAlign: 'right' } },
            i.link && !i.usedBy && !expired(i) ? h('button.btn.ghost.sm', { type: 'button', on: { click: () => showInvite(i.name, i.link, i.exp, i.role) } }, 'Show link') : null,
            i.usedBy ? null : h('button.btn.ghost.sm.danger', { type: 'button', on: { click: () => cancelInvite(i) } }, expired(i) ? 'Remove' : 'Cancel'))))))));
  }

  function usersPanel() {
    const accs = S().list('accounts').sort((a, b) => (a.role === 'admin' ? -1 : 1) - (b.role === 'admin' ? -1 : 1) || String(a.name).localeCompare(String(b.name)));
    const pend = S().list('authPending');
    const nNew = pend.filter((p) => p.kind === 'signup').length, nPw = pend.length - nNew;
    const pendText = [nNew ? `${nNew} new account${nNew > 1 ? 's' : ''}` : '', nPw ? `${nPw} password change${nPw > 1 ? 's' : ''}` : ''].filter(Boolean).join(' and ');
    return UI.block('People & logins', h('div.stack',
      A().adminKey() ? null : UI.callout('🔒', h('span', 'Admin tools are locked in this tab. ', h('a', { href: '#', on: { click: (e) => { e.preventDefault(); adminKey().then(() => WP.render(), (err) => UI.toast(err.message, { err: true })); } } }, 'Unlock')), 'info'),
      pend.length ? UI.callout('🔑', h('span', `${pendText} waiting to be confirmed. `, h('a', { href: '#', on: { click: (e) => { e.preventDefault(); adminKey().then(processPending).then(() => WP.render(), (err) => UI.toast(err.message, { err: true })); } } }, 'Confirm now')), 'warn') : null,
      h('div.grid-wrap', h('table.grid',
        h('thead', h('tr', h('th', 'Name'), h('th', 'Username'), h('th', 'Side'), h('th', 'Role'), h('th', ''))),
        h('tbody', accs.length ? accs.map((a) => h('tr',
          h('td', h('strong', a.name || a.username)), h('td.muted', a.username), h('td', UI.pill(SIDES, a.side)), h('td', UI.pill(ROLES, a.role)),
          h('td', { style: { textAlign: 'right' } },
            h('button.btn.ghost.sm', { type: 'button', on: { click: () => personDialog(a) } }, 'Reset password'),
            a.username !== S().prefs().me ? h('button.btn.ghost.sm.danger', { type: 'button', on: { click: () => removePerson(a) } }, 'Remove') : null))) : h('tr', h('td', { colspan: 5 }, UI.empty('No accounts yet.')))))),
      invitesTable()),
      { id: 'users', count: accs.length, actions: [h('button.btn.ghost.sm', { type: 'button', on: { click: rotateKey } }, 'Replace shared key'), h('button.btn.ghost.sm', { type: 'button', title: 'You choose their username and password', on: { click: () => personDialog(null) } }, '＋ Add person'), h('button.btn.primary.sm', { type: 'button', title: 'They choose their own username and password', on: { click: inviteDialog } }, '＋ Invite by link')] });
  }

  function suggestPassword() {
    const words = ['maple', 'river', 'cloud', 'lotus', 'amber', 'pine', 'coral', 'sunny', 'velvet', 'harbor', 'violet', 'meadow', 'cedar', 'plum', 'willow', 'ember'];
    const r = crypto.getRandomValues(new Uint32Array(3));
    return words[r[0] % words.length] + '-' + words[r[1] % words.length] + '-' + (100 + (r[2] % 900));
  }

  WP.signinUI = { open, account, signOut, changePassword, usersPanel, processPending, nudgePending, setupAdmin, createAccount, inviteDialog };
})();
