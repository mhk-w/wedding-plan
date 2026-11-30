/* App shell: navigation, routing, sign-in prompt, layout preferences, sync indicator, live updates. */
(function () {
  const WP = (window.WP = window.WP || {});
  const U = WP.util, UI = WP.ui, h = U.h;
  WP.VERSION = '2026.11.29-13'; // bump together with the ?v= tags in index.html on every deploy

  const NAV = [
    { section: '', items: [['overview', '🏠', 'Overview', '한눈에']] },
    { section: 'Plan', items: [
      ['budget', '💰', 'Budget', '예산'],
      ['scenarios', '⚖️', 'Scenarios', '조합 비교'],
      ['venues', '🏛️', 'Venues', '예식장'],
    ] },
    { section: 'People', items: [
      ['guests-groom', '🤵', "Groom's guests", '신랑측'],
      ['guests-bride', '👰', "Bride's guests", '신부측'],
      ['family', '🤝', 'Families & 상견례', '가족'],
      ['invite', '💌', 'Invitation & RSVP', '청첩장'],
    ] },
    { section: 'Track', items: [
      ['timeline', '🗓️', 'Timeline', '일정'],
      ['vendors', '🛍️', 'Vendors', '업체'],
      ['payments', '💳', 'Payments', '지출'],
    ] },
    { section: 'Travel', items: [
      ['abroad', '🧭', 'Travel timeline', '여행 일정'],
      ['honeymoon', '🌴', 'Honeymoon', '신혼여행'],
    ] },
    { section: 'The day', items: [['dayof', '💐', 'Wedding day', '당일']] },
    { section: 'Workspace', items: [
      ['notes', '📝', 'Notes', '메모'],
      ['history', '🕘', 'History', '기록'],
      ['settings', '⚙️', 'Settings', '설정'],
    ] },
  ];
  WP.NAV = NAV;

  let currentRoute = null;
  let pendingRemoteRender = false;
  const POLL_MS = 15000;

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
    const nav = h('nav.nav', { 'aria-label': 'Pages' });
    NAV.forEach((sec) => {
      if (sec.section) nav.appendChild(h('div.nav-section', sec.section));
      sec.items.forEach(([id, ico, label, ko]) => {
        nav.appendChild(h('a', { href: '#/' + id, dataset: { route: id }, title: label + ' · ' + ko },
          h('span.ico', { 'aria-hidden': 'true' }, ico), h('span.lbl', label)));
      });
    });
    const sidebar = h('aside.sidebar',
      h('div.brand', h('div.brand-mark', '囍'), h('div.brand-text', h('div.brand-title#brand-title', 'Our Wedding'), h('div.brand-sub#brand-sub', ''))),
      nav,
      h('div.sidebar-foot#sidebar-foot'));
    const topbar = h('header.topbar',
      h('button.icon-btn.menu-btn', { type: 'button', 'aria-label': 'Open menu', on: { click: () => document.documentElement.setAttribute('data-drawer', 'open') } }, '☰'),
      h('button.icon-btn.collapse-btn', { type: 'button', title: 'Collapse sidebar', 'aria-label': 'Collapse sidebar', on: { click: () => WP.store.setPref('sidebar', WP.store.prefs().sidebar === 'collapsed' ? 'open' : 'collapsed') } }, '«'),
      h('span.crumb#crumb'),
      h('span.spacer'),
      h('span.dday#dday'),
      h('button.sync-pill#sync-pill', { type: 'button', on: { click: onSyncClick } }),
      h('button.chip-btn#user-chip', { type: 'button', on: { click: () => WP.signIn() } }),
      h('button.icon-btn', { type: 'button', title: 'Layout', 'aria-label': 'Layout settings', on: { click: layoutPopover } }, 'Aa'));
    const main = h('div.main', topbar, h('main.content#view', { tabindex: '-1' }));
    app.appendChild(h('div.app', sidebar, h('div.scrim', { on: { click: closeDrawer } }), main));
  }
  function closeDrawer() { document.documentElement.removeAttribute('data-drawer'); }

  function refreshChrome() {
    const s = WP.store.state.settings.v;
    const names = `${s.groomName || 'Groom'} & ${s.brideName || 'Bride'}`;
    document.getElementById('brand-title').textContent = names;
    document.getElementById('brand-sub').textContent = s.weddingDate ? U.fmtDate(s.weddingDate, { year: 'numeric', month: 'short', day: 'numeric' }) : '';
    const dd = U.dday(s.weddingDate);
    document.getElementById('dday').textContent = U.ddayLabel(dd);
    const item = NAV.flatMap((x) => x.items).find((x) => x[0] === currentRoute);
    const crumb = document.getElementById('crumb');
    U.clear(crumb);
    if (item) U.append(crumb, [h('span', item[1]), ' ', item[2]]);
    document.title = `${item ? item[2] + ' · ' : ''}${names}`;
    refreshSync();
    const chip = document.getElementById('user-chip');
    const signed = WP.store.prefs().signedIn && WP.sync.enabled();
    U.clear(chip);
    const nm = WP.store.whoLabel(WP.store.who());
    U.append(chip, signed ? [h('span.avatar.' + WP.store.side(), nm.slice(0, 1).toUpperCase()), nm, WP.store.isAdmin() ? h('span.pill.c-purple', { style: { height: '18px', fontSize: '.7rem' } }, 'admin') : null] : ['Sign in']);
    const foot = document.getElementById('sidebar-foot');
    U.clear(foot);
    U.append(foot, [h('div', signed ? '● Shared plan' : '○ This browser only'), h('div', { style: { opacity: .7 } }, 'v' + WP.VERSION)]);
  }
  WP.refreshChrome = refreshChrome;

  function refreshSync() {
    const pill = document.getElementById('sync-pill');
    if (!pill) return;
    const st = WP.sync.status;
    const map = { off: ['', 'Local'], idle: ['ok', 'Saved'], busy: ['busy', 'Saving…'], dirty: ['dirty', 'Editing…'], error: ['err', 'Sync error'] };
    const [cls, text] = map[st] || map.off;
    U.clear(pill);
    U.append(pill, [h('span.dot' + (cls ? '.' + cls : '')), text]);
    pill.title = st === 'error' ? WP.sync.message : st === 'off' ? 'Saved in this browser. Sign in to share.' : 'Last synced ' + U.ago(WP.sync.lastSync) + '. Click to sync now.';
  }

  async function onSyncClick() {
    if (!WP.sync.enabled()) return WP.signIn();
    if (WP.sync.status === 'error') {
      UI.modal({ title: 'Sync problem', body: h('p', WP.sync.message), actions: [{ label: 'Close' }, { label: 'Retry', primary: true, onClick: () => WP.sync.pull({ thenPush: true }) }] });
      return;
    }
    await WP.sync.pull({ thenPush: true });
  }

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
      h('div.pop-title', 'Layout · this device'),
      h('div.row', h('span', 'Theme'), UI.seg([{ value: 'auto', label: 'Auto' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }], p.theme || 'auto', set('theme'))),
      h('div.row', h('span', 'Text'), h('span.row-ctl', scale, scaleOut)),
      h('div.row', h('span', 'Density'), UI.seg([{ value: 'compact', label: 'Compact' }, { value: 'normal', label: 'Normal' }, { value: 'roomy', label: 'Roomy' }], p.density || 'normal', set('density'))),
      h('div.row', h('span', 'Width'), UI.seg([{ value: 'normal', label: 'Normal' }, { value: 'wide', label: 'Wide' }, { value: 'full', label: 'Full' }], p.width || 'normal', set('width'))),
      h('div.row', h('span', 'Money'), UI.seg([{ value: 'man', label: '만원' }, { value: 'won', label: '₩' }], WP.store.setting('krwStyle') || 'man', (v) => WP.store.setSetting('krwStyle', v))),
      h('div.row', h('span', 'Show USD'), UI.toggle(WP.store.setting('showUSD') !== false, (v) => WP.store.setSetting('showUSD', v))),
      h('div.row', h('button.btn.sm', { type: 'button', on: { click: () => { WP.store.resetPrefs(); applyPrefs(); pop.remove(); } } }, 'Reset'), h('button.btn.sm', { type: 'button', on: { click: () => window.print() } }, 'Print page')));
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
    U.clear(view);
    try { WP.pages[id].render(view); } catch (e) {
      console.error(e);
      view.appendChild(UI.callout('⚠️', 'This page failed to render: ' + e.message, 'warn'));
    }
    refreshChrome();
  }
  WP.render = (opts = {}) => { const y = window.scrollY; render(); if (opts.keepScroll !== false) window.scrollTo(0, y); };
  WP.go = (id) => { location.hash = '#/' + id; };
  WP.signIn = (o) => WP.signinUI.open(o);

  function isEditing() {
    const a = document.activeElement;
    return a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && (document.getElementById('view').contains(a) || a.closest('.drawer'));
  }

  /** invite links look like #/join/<code>; take the code and drop it from the address bar and history */
  function takeJoinCode() {
    const m = location.hash.match(/^#\/?join\/([A-Za-z0-9-]+)/);
    if (!m) return null;
    history.replaceState(null, '', '#/overview');
    return m[1];
  }

  /* ---------- boot ---------- */
  function boot() {
    WP.store.load();
    applyPrefs();
    buildShell();
    WP.store.subscribe((kind) => {
      if (kind === 'prefs') { applyPrefs(); return; }
      if (kind === 'sync' || kind === 'quiet') { refreshSync(); return; }
      if (kind === 'history') { if (currentRoute === 'history') WP.render(); return; }
      if (kind === 'remote') {
        const r = WP.store.lastRemote;
        if (r && r.parts.length) UI.toast(`${r.by.map((w) => WP.store.whoLabel(w)).join(' & ') || 'Your partner'} updated ${r.parts.join(', ')}`);
        if (WP.store.isAdmin() && WP.store.list('authPending').length) { if (WP.auth.adminKey()) WP.signinUI.processPending(); else WP.signinUI.nudgePending(); }
        if (isEditing() || document.querySelector('.drawer')) { pendingRemoteRender = true; return; }
        WP.render();
        return;
      }
      if (document.querySelector('.drawer') && kind !== 'all') { pendingRemoteRender = true; return; }
      WP.render();
    });
    document.addEventListener('focusout', () => setTimeout(() => { if (pendingRemoteRender && !isEditing() && !document.querySelector('.drawer')) { pendingRemoteRender = false; WP.render(); } }, 60));
    document.addEventListener('drawerclose', () => { if (pendingRemoteRender) { pendingRemoteRender = false; WP.render(); } });
    window.addEventListener('hashchange', () => {
      const jc = takeJoinCode();
      closeDrawer(); UI.closeDrawers(); render(); window.scrollTo(0, 0);
      if (jc) WP.signinUI.createAccount(jc);
    });
    const joinCode = takeJoinCode();
    if (!location.hash) history.replaceState(null, '', '#/' + (WP.store.prefs().lastRoute || 'overview'));
    render();
    let browsing = false;
    try { browsing = sessionStorage.getItem('wp.browse') === '1'; } catch (e) { /* ignore */ }
    if (joinCode) {
      try { sessionStorage.setItem('wp.browse', '1'); } catch (e) { /* ignore */ }
      setTimeout(() => WP.signinUI.createAccount(joinCode), 300);
    } else if (!(WP.store.prefs().signedIn && WP.sync.enabled()) && !browsing) {
      try { sessionStorage.setItem('wp.browse', '1'); } catch (e) { /* ignore */ } // prompt once per tab; “Sign in” stays in the top bar
      setTimeout(() => WP.signIn(), 300);
    }
    if (WP.sync.enabled()) WP.sync.pull({ thenPush: true }).then(() => { if (WP.store.isAdmin()) { WP.signinUI.processPending(); WP.signinUI.nudgePending(); } });
    // live updates: cheap conditional check every 15 s while the tab is visible, and on return to the tab
    document.addEventListener('visibilitychange', () => { if (!document.hidden) WP.sync.poll(); });
    setInterval(() => { if (!document.hidden) WP.sync.poll(); }, POLL_MS);
    setInterval(refreshSync, 30000);
    window.addEventListener('beforeunload', (e) => { if (WP.sync.enabled() && WP.sync.dirty) { e.preventDefault(); e.returnValue = ''; } });
  }
  document.addEventListener('DOMContentLoaded', boot);
})();
