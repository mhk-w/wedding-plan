/* App shell: navigation, routing, sign-in, layout preferences, sync indicator. */
(function () {
  const WP = (window.WP = window.WP || {});
  const U = WP.util, UI = WP.ui, h = U.h;
  WP.pages = WP.pages || {};

  const NAV = [
    { section: 'Plan', items: [
      ['overview', '◎', 'Overview', '한눈에'],
      ['budget', '₩', 'Budget calculator', '예산'],
      ['scenarios', '⇄', 'Scenarios & combos', '조합 비교'],
      ['venues', '⌂', 'Venues', '예식장'],
    ] },
    { section: 'People', items: [
      ['guests-groom', '♂', "Groom's guests", '신랑측'],
      ['guests-bride', '♀', "Bride's guests", '신부측'],
    ] },
    { section: 'Track', items: [
      ['timeline', '☰', 'Timeline & milestones', '일정'],
      ['vendors', '✦', 'Vendors & options', '업체'],
      ['payments', '◷', 'Payments', '지출'],
      ['abroad', '✈', 'Trips & abroad', '해외 준비'],
      ['dayof', '♥', 'Wedding day', '당일'],
    ] },
    { section: 'Workspace', items: [
      ['notes', '✎', 'Notes & decisions', '메모'],
      ['history', '↺', 'History & checkpoints', '기록'],
      ['settings', '⚙', 'Settings & sharing', '설정'],
    ] },
  ];

  let currentRoute = null;
  let pendingRemoteRender = false;

  /* ---------- layout prefs ---------- */
  function applyPrefs() {
    const p = WP.store.prefs();
    const root = document.documentElement;
    if (p.theme === 'auto') root.removeAttribute('data-theme'); else root.setAttribute('data-theme', p.theme);
    root.style.setProperty('--scale', String(U.clamp(U.num(p.scale, 1), 0.8, 1.4)));
    root.setAttribute('data-density', p.density || 'normal');
    root.setAttribute('data-width', p.width || 'normal');
    root.setAttribute('data-sidebar', p.sidebar === 'collapsed' ? 'collapsed' : 'open');
  }

  /* ---------- shell ---------- */
  function buildShell() {
    const app = document.getElementById('app');
    U.clear(app);
    const nav = h('nav.nav', { 'aria-label': 'Sections' });
    NAV.forEach((sec) => {
      nav.appendChild(h('div.nav-section', sec.section));
      sec.items.forEach(([id, ico, label, ko]) => {
        nav.appendChild(h('a', { href: '#/' + id, dataset: { route: id }, title: label + ' · ' + ko },
          h('span.ico', { 'aria-hidden': 'true' }, ico), h('span.lbl', label), h('span.ko', ko)));
      });
    });
    const sidebar = h('aside.sidebar',
      h('div.brand', h('div.brand-mark', '囍'), h('div.brand-text', h('div.brand-title#brand-title', 'Our Wedding'), h('div.brand-sub#brand-sub', ''))),
      nav,
      h('div.sidebar-foot#sidebar-foot'));
    const topbar = h('header.topbar',
      h('button.btn.ghost.icon.menu-btn', { type: 'button', 'aria-label': 'Open menu', on: { click: () => document.documentElement.setAttribute('data-drawer', 'open') } }, '☰'),
      h('button.btn.ghost.icon.collapse-btn', { type: 'button', title: 'Collapse sidebar', 'aria-label': 'Collapse sidebar', on: { click: () => { WP.store.setPref('sidebar', WP.store.prefs().sidebar === 'collapsed' ? 'open' : 'collapsed'); } } }, '⇤'),
      h('span.dday#dday'),
      h('span.muted.small#topdate'),
      h('span.spacer'),
      h('button.sync-pill#sync-pill', { type: 'button', on: { click: onSyncClick } }),
      h('button.btn.sm#user-chip', { type: 'button', on: { click: () => signInDialog() } }),
      h('button.btn.sm', { type: 'button', on: { click: layoutPopover }, 'aria-haspopup': 'dialog' }, 'Aa Layout'),
      h('button.btn.sm.primary', { type: 'button', on: { click: saveNow }, title: 'Save now (also saves automatically)' }, 'Save'));
    const main = h('div.main', topbar, h('main.content#view', { tabindex: '-1' }));
    const scrim = h('div.scrim', { on: { click: closeDrawer } });
    app.appendChild(h('div.app', sidebar, scrim, main));
  }
  function closeDrawer() { document.documentElement.removeAttribute('data-drawer'); }

  function refreshChrome() {
    const s = WP.store.state.settings.v;
    const names = `${s.groomName || 'Groom'} & ${s.brideName || 'Bride'}`;
    document.getElementById('brand-title').textContent = names;
    document.getElementById('brand-sub').textContent = s.weddingDate ? U.fmtDate(s.weddingDate, { year: 'numeric', month: 'short', day: 'numeric' }) + ' · Seoul' : 'Seoul';
    const dd = U.dday(s.weddingDate);
    document.getElementById('dday').textContent = U.ddayLabel(dd);
    document.getElementById('topdate').textContent = s.weddingDate ? U.fmtDate(s.weddingDate) + (s.weddingTime ? ' ' + s.weddingTime : '') : '';
    document.title = `${U.ddayLabel(dd)} · ${names} wedding plan`;
    refreshSync();
    const me = WP.store.who();
    const chip = document.getElementById('user-chip');
    chip.textContent = (WP.store.prefs().signedIn ? '● ' : '○ ') + WP.store.whoLabel(me) + (WP.sync.cfg().login && WP.sync.enabled() ? ' @' + WP.sync.cfg().login : '');
    chip.title = WP.store.prefs().signedIn ? 'Signed in. Click to switch person or sign out.' : 'Sign in';
    const foot = document.getElementById('sidebar-foot');
    U.clear(foot);
    U.append(foot, [h('div', 'Prices researched Nov 2026'), h('div', 'Data: ' + (WP.sync.enabled() ? 'shared (GitHub, private)' : 'this browser only'))]);
  }

  function refreshSync() {
    const pill = document.getElementById('sync-pill');
    if (!pill) return;
    const st = WP.sync.status;
    const map = {
      off: ['', 'Local only'],
      idle: ['ok', 'Synced' + (WP.sync.lastSync ? ' · ' + U.ago(WP.sync.lastSync) : '')],
      busy: ['busy', WP.sync.message || 'Syncing…'],
      dirty: ['dirty', 'Unsaved changes'],
      error: ['err', 'Sync error'],
    };
    const [cls, text] = map[st] || map.off;
    U.clear(pill);
    U.append(pill, [h('span.dot' + (cls ? '.' + cls : '')), text]);
    pill.title = st === 'error' ? WP.sync.message + '\nClick for details.' : st === 'off' ? 'Edits are saved in this browser. Sign in to share with your partner.' : 'Click to sync now';
  }

  async function onSyncClick() {
    if (!WP.sync.enabled()) return signInDialog();
    if (WP.sync.status === 'error') {
      UI.modal({ title: 'Sync problem', body: h('div', h('p', WP.sync.message), h('p.small.ink2', 'Your edits are kept in this browser. Check Settings → Sharing, then press Sync again.')), actions: [{ label: 'Open settings', onClick: () => { location.hash = '#/settings'; } }, { label: 'Retry', primary: true, onClick: () => WP.sync.pull({ thenPush: true }) }] });
      return;
    }
    await WP.sync.pull({ thenPush: true });
  }

  async function saveNow() {
    WP.store.persist();
    if (WP.sync.enabled()) {
      const ok = WP.sync.dirty ? await WP.sync.push() : await WP.sync.pull({ thenPush: true });
      UI.toast(ok !== false && WP.sync.status !== 'error' ? 'Saved to the shared plan' : 'Saved in this browser; sync failed: ' + WP.sync.message, { err: WP.sync.status === 'error' });
    } else UI.toast('Saved in this browser. Sign in to share it.');
  }

  /* ---------- sign-in ---------- */
  function signInDialog() {
    const s = WP.store.state.settings.v;
    const cfg = Object.assign({}, WP.sync.cfg());
    let who = WP.store.who();
    const roleSeg = UI.seg([
      { value: 'groom', label: (s.groomName || 'Groom') + ' (groom)' },
      { value: 'bride', label: (s.brideName || 'Bride') + ' (bride)' },
      { value: 'family', label: 'Family / helper' },
    ], who, (v) => { who = v; });
    const token = h('input', { type: 'password', value: cfg.token || '', placeholder: 'github_pat_… or ghp_…', autocomplete: 'off', style: { width: '100%' } });
    const owner = h('input', { type: 'text', value: cfg.owner }), repo = h('input', { type: 'text', value: cfg.repo }), branch = h('input', { type: 'text', value: cfg.branch }), path = h('input', { type: 'text', value: cfg.path });
    const status = h('div.small', { style: { minHeight: '1.4em', marginTop: '6px' } });
    const signedIn = WP.store.prefs().signedIn;

    const body = h('div',
      h('p.small.ink2', 'Pick who you are, so every change is recorded under your name. To share one plan, paste a GitHub token that can write the private data repository. Without a token, edits stay in this browser.'),
      h('div', { style: { margin: '10px 0' } }, h('div.small', { style: { fontWeight: 600, marginBottom: '4px' } }, 'I am'), roleSeg),
      UI.field('GitHub token (stored only in this browser)', token),
      h('details', { style: { marginTop: '8px' } },
        h('summary.small', 'How do I get a token?'),
        h('div.small.ink2.prose',
          h('ul',
            h('li', h('strong', 'Groom (repo owner): '), 'create a ', h('a', { href: 'https://github.com/settings/personal-access-tokens/new', target: '_blank', rel: 'noopener' }, 'fine-grained token'), ' → Repository access: only ', h('code', cfg.owner + '/' + cfg.repo), ' → Permissions: Contents “Read and write”.'),
            h('li', h('strong', 'Bride (collaborator): '), 'accept the collaborator invite to the data repo, then create a ', h('a', { href: 'https://github.com/settings/tokens/new?scopes=repo&description=Wedding%20plan', target: '_blank', rel: 'noopener' }, 'classic token'), ' with the “repo” scope and an expiry date. GitHub does not yet let fine-grained tokens reach a repo you are only a collaborator on.'),
            h('li', 'The token never leaves this browser except to talk to api.github.com. Sign out on shared computers.')))),
      h('details', { style: { marginTop: '6px' } }, h('summary.small', 'Advanced: data repository'),
        h('div.form-grid', { style: { marginTop: '8px' } }, UI.field('Owner', owner), UI.field('Repository (private)', repo), UI.field('Branch', branch), UI.field('File path', path))),
      status);

    const doSignIn = async (withToken) => {
      WP.store.setPref('me', who);
      if (!withToken) {
        WP.store.setPref('signedIn', true);
        refreshChrome();
        UI.toast('Using this browser only, as ' + WP.store.whoLabel(who));
        return true;
      }
      if (!token.value.trim()) { status.textContent = 'Paste a token, or choose “Use without sharing”.'; return false; }
      WP.sync.setCfg({ token: token.value.trim(), owner: owner.value.trim(), repo: repo.value.trim(), branch: branch.value.trim() || 'main', path: path.value.trim() || 'plan.json' });
      status.textContent = 'Checking token…';
      try {
        const v = await WP.sync.verify();
        if (v.repo.canPush === false) { status.textContent = `Signed in as @${v.login}, but this token cannot write ${v.repo.fullName}. Ask the owner to add you as a collaborator.`; return false; }
        WP.sync.setCfg({ login: v.login });
        WP.store.setPref('signedIn', true);
        status.textContent = `Signed in as @${v.login}. Loading the shared plan…`;
        await WP.sync.pull({ thenPush: true });
        refreshChrome();
        render();
        UI.toast(`Signed in as ${WP.store.whoLabel(who)} (@${v.login})`);
        return true;
      } catch (e) {
        status.textContent = 'Could not sign in: ' + e.message;
        return false;
      }
    };

    const actions = [];
    if (signedIn) actions.push({ label: 'Sign out', danger: true, onClick: () => { WP.sync.setCfg({ token: '', login: '' }); WP.store.setPref('signedIn', false); refreshChrome(); UI.toast('Signed out. Your copy stays in this browser.'); } });
    actions.push({ label: 'Use without sharing', onClick: () => doSignIn(false) });
    actions.push({ label: 'Sign in & sync', primary: true, onClick: () => doSignIn(true) });
    UI.modal({ title: signedIn ? 'Account' : 'Sign in to the wedding plan', body, actions, width: '620px' });
  }
  WP.signIn = signInDialog;

  /* ---------- layout popover ---------- */
  function layoutPopover(e) {
    const existing = document.querySelector('.popover');
    if (existing) { existing.remove(); return; }
    const p = WP.store.prefs();
    const set = (k) => (v) => { WP.store.setPref(k, v); applyPrefs(); };
    const scale = h('input', { type: 'range', min: '0.85', max: '1.3', step: '0.05', value: String(p.scale || 1), 'aria-label': 'Text size' });
    const scaleOut = h('span.small.num', Math.round((p.scale || 1) * 100) + '%');
    scale.addEventListener('input', () => { scaleOut.textContent = Math.round(scale.value * 100) + '%'; set('scale')(parseFloat(scale.value)); });
    const pop = h('div.popover', { role: 'dialog', 'aria-label': 'Layout' },
      h('h3', 'Layout (saved on this device)'),
      h('div.row', h('span', 'Theme'), UI.seg([{ value: 'auto', label: 'Auto' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }], p.theme || 'auto', set('theme'))),
      h('div.row', h('span', 'Text size'), h('span', { style: { display: 'flex', gap: '8px', alignItems: 'center' } }, scale, scaleOut)),
      h('div.row', h('span', 'Density'), UI.seg([{ value: 'compact', label: 'Compact' }, { value: 'normal', label: 'Normal' }, { value: 'roomy', label: 'Roomy' }], p.density || 'normal', set('density'))),
      h('div.row', h('span', 'Page width'), UI.seg([{ value: 'narrow', label: 'Narrow' }, { value: 'normal', label: 'Normal' }, { value: 'wide', label: 'Wide' }, { value: 'full', label: 'Full' }], p.width || 'normal', set('width'))),
      h('div.row', h('span', 'Sidebar'), UI.seg([{ value: 'open', label: 'Labels' }, { value: 'collapsed', label: 'Icons' }], p.sidebar || 'open', set('sidebar'))),
      h('div.row', h('span', 'Currency'), UI.seg([{ value: 'man', label: '만원' }, { value: 'won', label: '₩ full' }], WP.store.setting('krwStyle') || 'man', (v) => { WP.store.setSetting('krwStyle', v); })),
      h('div.row', h('span', 'Show USD too'), UI.input('checkbox', WP.store.setting('showUSD') !== false, (v) => WP.store.setSetting('showUSD', v))),
      h('div.row', h('button.btn.sm', { type: 'button', on: { click: () => { WP.store.resetPrefs(); applyPrefs(); pop.remove(); } } }, 'Reset layout'), h('button.btn.sm', { type: 'button', on: { click: () => window.print() } }, 'Print this page')),
      h('p.tiny.muted', 'Cards you fold stay folded, and table columns you hide stay hidden, on this device.'));
    document.body.appendChild(pop);
    const off = (ev) => { if (!pop.contains(ev.target) && ev.target !== e.target) { pop.remove(); document.removeEventListener('mousedown', off); } };
    setTimeout(() => document.addEventListener('mousedown', off), 0);
  }

  /* ---------- routing ---------- */
  function route() { return (location.hash.replace(/^#\/?/, '') || WP.store.prefs().lastRoute || 'overview').split('?')[0]; }
  function render() {
    const id = WP.pages[route()] ? route() : 'overview';
    currentRoute = id;
    WP.store.prefs().lastRoute = id;
    U.lsSet('wp.prefs.v1', WP.store.prefs());
    document.querySelectorAll('.nav a').forEach((a) => a.classList.toggle('active', a.dataset.route === id));
    const view = document.getElementById('view');
    const scrollY = window.scrollY;
    U.clear(view);
    try {
      WP.pages[id].render(view);
    } catch (e) {
      console.error(e);
      view.appendChild(h('div.note-box.warn', 'This page failed to render: ' + e.message));
    }
    refreshChrome();
    return scrollY;
  }
  WP.render = (opts = {}) => { const y = window.scrollY; render(); if (opts.keepScroll !== false) window.scrollTo(0, y); };
  WP.go = (id) => { location.hash = '#/' + id; };

  function isEditing() {
    const a = document.activeElement;
    return a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && document.getElementById('view').contains(a);
  }

  /* ---------- boot ---------- */
  function boot() {
    WP.store.load();
    applyPrefs();
    buildShell();
    WP.store.subscribe((kind) => {
      if (kind === 'prefs') { applyPrefs(); return; }
      if (kind === 'sync' || kind === 'quiet') { refreshSync(); if (kind === 'quiet') refreshChrome(); return; }
      if (kind === 'history') { if (currentRoute === 'history') WP.render(); return; }
      if (kind === 'remote') {
        if (isEditing()) { pendingRemoteRender = true; return; }
        WP.render();
        UI.toast('Updated with your partner’s latest changes');
        return;
      }
      WP.render();
    });
    document.addEventListener('focusout', () => setTimeout(() => { if (pendingRemoteRender && !isEditing()) { pendingRemoteRender = false; WP.render(); } }, 50));
    window.addEventListener('hashchange', () => { closeDrawer(); render(); window.scrollTo(0, 0); });
    if (!location.hash) history.replaceState(null, '', '#/' + (WP.store.prefs().lastRoute || 'overview'));
    render();
    if (!WP.store.prefs().signedIn) setTimeout(signInDialog, 300);
    if (WP.sync.enabled()) WP.sync.pull({ thenPush: true });
    // pull partner changes when coming back to the tab, and every 3 minutes while visible
    document.addEventListener('visibilitychange', () => { if (!document.hidden && WP.sync.enabled() && !WP.sync.dirty) WP.sync.pull(); });
    setInterval(() => { if (!document.hidden && WP.sync.enabled() && !WP.sync.dirty) WP.sync.pull(); }, 180000);
    setInterval(refreshSync, 30000);
    window.addEventListener('beforeunload', (e) => { if (WP.sync.enabled() && WP.sync.dirty) { e.preventDefault(); e.returnValue = ''; } });
  }
  document.addEventListener('DOMContentLoaded', boot);
})();
