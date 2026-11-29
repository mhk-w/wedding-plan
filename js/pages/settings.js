/* Settings & sharing: wedding basics, sign-in/sync, data import/export/reset, sources. */
(function () {
  const WP = window.WP, U = WP.util, UI = WP.ui, h = U.h;
  const S = () => WP.store;

  WP.pages.settings = {
    render(view) {
      const s = S().state.settings.v;
      const set = (k) => (v) => S().setSetting(k, v);
      view.appendChild(UI.pageHead('Settings & sharing', '설정 · 공유', 'Wedding basics are shared with your partner. Layout choices (theme, text size, width) are per device, under “Aa Layout” at the top.'));

      view.appendChild(UI.card('Wedding basics', h('div.form-grid',
        UI.field("Groom's name", UI.input('text', s.groomName, set('groomName'))),
        UI.field("Bride's name", UI.input('text', s.brideName, set('brideName'))),
        UI.field('Wedding date', UI.input('date', s.weddingDate, set('weddingDate')), 'Template tasks move with it'),
        UI.field('Ceremony time', UI.input('time', s.weddingTime, set('weddingTime')), 'The day-of schedule moves with it'),
        UI.field('Groom lives in', UI.input('text', s.groomCity, set('groomCity'))),
        UI.field('Bride lives in', UI.input('text', s.brideCity, set('brideCity'))),
        UI.field('Target budget (total)', UI.moneyInput(s.budgetTarget, set('budgetTarget')), 'Shown on the overview'),
        UI.field('KRW per USD', UI.input('number', s.fx, set('fx'), { min: '500', step: '1' }), s.fxDate ? 'ECB rate of ' + s.fxDate : 'Use the calculator’s Update button for the latest'))));

      // sharing
      const cfg = WP.sync.cfg();
      const signed = S().prefs().signedIn;
      view.appendChild(h('div.section', UI.card('Sign-in & sharing', h('div',
        h('dl.kv',
          h('dt', 'This device'), h('dd', signed ? 'Signed in as ' + S().whoLabel(S().who()) + (cfg.login && WP.sync.enabled() ? ' (@' + cfg.login + ')' : ' (not sharing)') : 'Not signed in'),
          h('dt', 'Shared file'), h('dd', h('code', `${cfg.owner}/${cfg.repo} → ${cfg.path} (${cfg.branch})`)),
          h('dt', 'Sync'), h('dd', WP.sync.enabled() ? `${WP.sync.status}${WP.sync.lastSync ? ', last ' + U.ago(WP.sync.lastSync) : ''}${WP.sync.message ? ' · ' + WP.sync.message : ''}` : 'Off (edits stay in this browser)'),
          h('dt', 'Auto-save'), h('dd', h('label.inline', UI.input('checkbox', cfg.auto !== false, (v) => WP.sync.setCfg({ auto: v })), 'Save to GitHub a few seconds after each change'))),
        h('div', { style: { display: 'flex', gap: '8px', marginTop: '10px', flexWrap: 'wrap' } },
          h('button.btn.primary', { type: 'button', on: { click: () => WP.signIn() } }, signed ? 'Switch person / sign out' : 'Sign in'),
          WP.sync.enabled() ? h('button.btn', { type: 'button', on: { click: async () => { await WP.sync.pull({ thenPush: true }); UI.toast(WP.sync.status === 'error' ? WP.sync.message : 'Synced', { err: WP.sync.status === 'error' }); } } }, 'Sync now') : null),
        h('details', { style: { marginTop: '12px' } }, h('summary', h('strong', 'How sharing works (setup once)')),
          h('div.prose.small',
            h('ol',
              h('li', 'The plan lives in one file, ', h('code', cfg.path), ', in the ', h('strong', 'private'), ' repository ', h('code', cfg.owner + '/' + cfg.repo), '. This website’s own code is public, but your guest list and budget are not in it.'),
              h('li', 'The groom adds the bride as a collaborator: GitHub → ', h('code', cfg.repo), ' → Settings → Collaborators → Add people. She accepts the email invite.'),
              h('li', 'Each of you signs in here with your own token (the sign-in dialog explains which kind). Your name is attached to every change, and each save is a commit, so the History page can restore any earlier version.'),
              h('li', 'If you both edit at once, changes merge row by row: the newer edit to the same row or setting wins, and different rows never overwrite each other.'),
              h('li', 'No token? The site still works in one browser; use Export below to move data between devices.'))))))));

      // data
      view.appendChild(h('div.section', UI.card('Data', h('div',
        h('p.small.ink2', { style: { marginTop: 0 } }, 'Export a full backup any time. Importing merges by default (newer rows win), or can replace everything; a safety snapshot is kept either way.'),
        h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } },
          h('button.btn', { type: 'button', on: { click: () => U.download(`wedding-plan-${U.iso(new Date())}.json`, S().exportJSON()) } }, 'Export backup (JSON)'),
          h('button.btn', { type: 'button', on: { click: () => importJSON(false) } }, 'Import & merge'),
          h('button.btn', { type: 'button', on: { click: () => importJSON(true) } }, 'Import & replace'),
          h('button.btn.danger', { type: 'button', on: { click: resetAll } }, 'Reset to template'))))));

      // sources
      const src = Object.entries(WP.DEFAULTS.sources).sort((a, b) => String(b[1].date || '').localeCompare(String(a[1].date || '')));
      view.appendChild(h('div.section', UI.fold('sources', `Sources (${src.length})`, h('div.table-wrap', h('table',
        h('thead', h('tr', h('th', 'Key'), h('th', 'Source'), h('th', 'Date'))),
        h('tbody', src.map(([k, v]) => h('tr', h('td.small.muted', v.short || k), h('td.small', h('a', { href: v.url, target: '_blank', rel: 'noopener' }, v.label)), h('td.small.nowrap', v.date || '')))))), { open: false })));
      view.appendChild(h('p.tiny.muted', 'Prices were collected on 2026-11-29 from official price lists, the Korea Consumer Agency’s 참가격 wedding survey (Sept 2026 data), vendor pages and recent reviews. They change every season; check them when you contact vendors.'));
    },
  };

  async function importJSON(replace) {
    const f = await U.pickFile('.json,application/json');
    if (!f) return;
    let data;
    try { data = JSON.parse(f.text); } catch (e) { UI.toast('Not a valid JSON file', { err: true }); return; }
    if (!(await UI.confirm(replace ? 'Replace the whole plan with this file? A snapshot of the current plan is kept on this device.' : 'Merge this file into the plan? Newer rows win.', { ok: replace ? 'Replace' : 'Merge', danger: replace }))) return;
    WP.history.addSnapshot('Before import of ' + f.name, false);
    if (replace) WP.store.restore(data); else { WP.store.mergeIn(data); WP.store.changed('all'); }
    UI.toast('Imported ' + f.name);
  }

  async function resetAll() {
    if (!(await UI.confirm('Reset everything to the starting template? Guests, vendors, payments and notes will be removed for both of you (a snapshot is kept on this device and in the shared history).', { ok: 'Reset', danger: true }))) return;
    WP.history.addSnapshot('Before reset', false);
    WP.store.resetToDefaults();
    UI.toast('Reset to template');
  }
})();
