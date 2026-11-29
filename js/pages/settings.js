/* Settings: wedding basics, your account, People & logins (admin), data backup, sources. */
(function () {
  const WP = window.WP, U = WP.util, UI = WP.ui, h = U.h;
  const S = () => WP.store;

  async function importJSON(replace) {
    const f = await U.pickFile('.json,application/json');
    if (!f) return;
    let data;
    try { data = JSON.parse(f.text); } catch (e) { return UI.toast('Not a valid JSON file', { err: true }); }
    if (!(await UI.confirm(replace ? 'Replace the whole plan with this file? A snapshot is kept.' : 'Merge this file into the plan? Newer rows win.', { ok: replace ? 'Replace' : 'Merge', danger: replace }))) return;
    WP.history.addSnapshot('Before import of ' + f.name, false);
    if (replace) S().restore(data); else { S().mergeIn(data); S().changed('all'); }
    UI.toast('Imported ' + f.name);
  }

  WP.pages.settings = {
    render(view) {
      const s = S().state.settings.v;
      const set = (k) => (v) => S().setSetting(k, v);
      const signed = S().prefs().signedIn && WP.sync.enabled();
      view.appendChild(UI.pageHead('⚙️', 'Settings', '설정', 'Shared with your partner. Layout (theme, text size) is per device under “Aa”.'));

      view.appendChild(UI.block('Wedding', h('div.card', UI.props([
        ['Groom', UI.input('text', s.groomName, set('groomName'))],
        ['Bride', UI.input('text', s.brideName, set('brideName'))],
        ['Date', UI.input('date', s.weddingDate, set('weddingDate'))],
        ['Ceremony time', UI.input('time', s.weddingTime, set('weddingTime'))],
        ['Groom lives in', UI.input('text', s.groomCity, set('groomCity'))],
        ['Bride lives in', UI.input('text', s.brideCity, set('brideCity'))],
        ['Target budget', UI.moneyInput(s.budgetTarget, set('budgetTarget'))],
        ['$1 in won', h('span.row-ctl', UI.input('number', s.fx, set('fx'), { min: '500', step: '1', style: { width: '110px' } }), s.fxDate ? h('span.tiny.muted', 'ECB ' + s.fxDate) : null)],
      ]))));

      view.appendChild(UI.block('Your account', h('div.card', signed
        ? h('div', { style: { display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' } },
          h('span.avatar.' + S().side(), { style: { width: '28px', height: '28px' } }, S().whoLabel(S().who()).slice(0, 1).toUpperCase()),
          h('div', { style: { flex: 1 } }, h('div', { style: { fontWeight: 600 } }, S().whoLabel(S().who())), h('div.tiny.muted', '@' + S().who() + ' · ' + (S().isAdmin() ? 'admin' : 'member') + ' · synced ' + (WP.sync.lastSync ? U.ago(WP.sync.lastSync) : '—'))),
          h('button.btn.sm', { type: 'button', on: { click: () => WP.signinUI.changePassword() } }, 'Change password'),
          h('button.btn.sm.danger', { type: 'button', on: { click: () => WP.signinUI.signOut() } }, 'Sign out'))
        : h('div', { style: { display: 'flex', alignItems: 'center', gap: '10px' } }, h('span.muted', { style: { flex: 1 } }, 'Not signed in: changes stay in this browser.'), h('button.btn.primary.sm', { type: 'button', on: { click: () => WP.signIn() } }, 'Sign in')))));

      if (signed && S().isAdmin()) view.appendChild(WP.signinUI.usersPanel());
      if (signed) view.appendChild(WP.rsvp.settingsBlock());

      view.appendChild(UI.block('Data', h('div.card', h('div.btn-row',
        h('button.btn', { type: 'button', on: { click: () => U.download(`wedding-plan-${U.iso(new Date())}.json`, S().exportJSON()) } }, '⬇ Backup'),
        h('button.btn', { type: 'button', on: { click: () => importJSON(false) } }, 'Import & merge'),
        h('button.btn', { type: 'button', on: { click: () => importJSON(true) } }, 'Import & replace'),
        h('button.btn.danger', { type: 'button', on: { click: async () => { if (await UI.confirm('Reset everything to the starting template for both of you? A snapshot is kept.', { ok: 'Reset', danger: true })) { WP.history.addSnapshot('Before reset', false); S().resetToDefaults(); } } } }, 'Reset to template')),
        h('div.tiny.muted', { style: { marginTop: '8px' } }, 'The shared plan lives in a private GitHub repo; every save is a version on the History page.'))));

      const src = Object.entries(WP.DEFAULTS.sources).sort((a, b) => String(b[1].date || '').localeCompare(String(a[1].date || '')));
      view.appendChild(h('div.block', UI.toggleBlock('sources', `Sources (${src.length}) · prices collected 29 Nov 2026`, h('div.grid-wrap', h('table.grid',
        h('thead', h('tr', h('th', 'Source'), h('th', 'Date'))),
        h('tbody', src.map(([k, v]) => h('tr', h('td', h('a', { href: v.url, target: '_blank', rel: 'noopener' }, v.label)), h('td.muted.small', v.date || '')))))))));
    },
  };
})();
