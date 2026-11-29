/* RSVP: invite links, admin setup (Google Sheet + Apps Script), reading responses, syncing them into the guest lists. */
(function () {
  const WP = window.WP, U = WP.util, UI = WP.ui, h = U.h;
  const S = () => WP.store;
  const SITE_URL = 'https://mhk-w.github.io/wedding-plan/';

  const R = (WP.rsvp = {
    endpoint: () => S().setting('rsvpEndpoint') || '',
    secret: () => S().setting('rsvpSecret') || '',
    ready: () => !!(R.endpoint() && R.secret()),
    link: (side) => SITE_URL + 'rsvp.html' + (side ? '?side=' + side : ''),
    cache: null,

    async fetch(force) {
      if (!R.ready()) throw new Error('RSVP form is not set up yet.');
      if (R.cache && !force && Date.now() - R.cache.at < 60000) return R.cache.rows;
      const res = await fetch(R.endpoint() + '?key=' + encodeURIComponent(R.secret()) + '&_=' + Date.now(), { cache: 'no-store' });
      if (!res.ok) throw new Error('Responses: HTTP ' + res.status);
      const j = await res.json();
      if (j.error) throw new Error('Responses: ' + j.error + ' (check the secret in the script)');
      // keep only each person's latest reply (re-submitting updates it)
      const latest = new Map();
      (j.rows || []).forEach((r) => { const k = (r.side || '') + '|' + norm(r.name); const prev = latest.get(k); if (!prev || String(r.time) > String(prev.time)) latest.set(k, r); });
      R.cache = { at: Date.now(), rows: Array.from(latest.values()).sort((a, b) => (String(b.time) > String(a.time) ? 1 : -1)) };
      return R.cache.rows;
    },

    /** merge responses into the guest list: match by response id, then by name within the side; otherwise add a row */
    sync(rows, side) {
      let added = 0, updated = 0;
      const guests = S().list('guests');
      rows.filter((r) => !side || r.side === side).forEach((r) => {
        const fields = {
          rsvp: r.attending === 'yes' ? 'yes' : r.attending === 'no' ? 'no' : 'maybe',
          size: Number(r.people) || 1,
          prob: r.attending === 'yes' ? 100 : r.attending === 'no' ? 0 : 50,
          rsvpId: r.id, rsvpAt: String(r.time || ''),
        };
        if (r.contact) fields.contact = String(r.contact);
        if (r.message) fields.rsvpMsg = String(r.message);
        const g = guests.find((x) => x.rsvpId === r.id) || guests.find((x) => x.side === r.side && norm(x.name) === norm(r.name));
        if (g) {
          if (g.rsvpId === r.id && g.rsvpAt === fields.rsvpAt) return; // already up to date
          S().patch('guests', g.id, fields, { silent: true }); updated++;
        } else {
          S().upsert('guests', Object.assign({ id: U.uid('g-'), side: r.side || 'groom', name: String(r.name || '').slice(0, 60), group: r.group || 'other', invite: 'mobile', sent: true, notes: 'From the RSVP form' }, fields), { silent: true }); added++;
        }
      });
      if (added || updated) S().changed('guests');
      return { added, updated };
    },
  });
  function norm(s) { return String(s || '').replace(/\s+/g, '').toLowerCase(); }

  R.script = (secret) => `// Wedding RSVP: paste into Extensions → Apps Script of a new Google Sheet, then
// Deploy → New deployment → Web app → Execute as: Me · Who has access: Anyone.
const SECRET = '${secret}';
const HEAD = ['id', 'time', 'side', 'name', 'attending', 'people', 'group', 'contact', 'message'];

function sheet_() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
  if (sh.getLastRow() === 0) sh.appendRow(HEAD);
  return sh;
}
function clip_(v, n) {
  let s = String(v == null ? '' : v).slice(0, n);
  if (/^[=+\\-@]/.test(s)) s = "'" + s; // never let a reply become a formula
  return s;
}
function doPost(e) {
  const p = JSON.parse((e.postData && e.postData.contents) || '{}');
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    sheet_().appendRow([Utilities.getUuid(), new Date().toISOString(), clip_(p.side, 10), clip_(p.name, 60),
      clip_(p.attending, 10), Number(p.people) || 1, clip_(p.group, 20), clip_(p.contact, 80), clip_(p.message, 500)]);
  } finally { lock.releaseLock(); }
  return ContentService.createTextOutput('{"ok":true}').setMimeType(ContentService.MimeType.JSON);
}
function doGet(e) {
  if (!e.parameter || e.parameter.key !== SECRET) {
    return ContentService.createTextOutput('{"error":"forbidden"}').setMimeType(ContentService.MimeType.JSON);
  }
  const v = sheet_().getDataRange().getValues();
  const head = v.shift();
  const rows = v.map(function (r) { const o = {}; head.forEach(function (k, i) { o[k] = r[i]; }); return o; });
  return ContentService.createTextOutput(JSON.stringify({ rows: rows })).setMimeType(ContentService.MimeType.JSON);
}`;

  function copyBtn(label, text) {
    return h('button.btn.sm', { type: 'button', on: { click: () => (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(() => UI.toast('Copied'), () => UI.toast('Copy failed', { err: true })) } }, label);
  }

  R.inviteBlock = function () {
    return h('div.stack', { style: { gap: '6px' } }, ['groom', 'bride'].map((side) => h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' } },
      UI.tag(side === 'groom' ? 'Groom side' : 'Bride side', side === 'groom' ? 'blue' : 'pink'),
      h('code.small', { style: { flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, R.link(side)),
      copyBtn('Copy', R.link(side)), h('a.btn.ghost.sm', { href: R.link(side), target: '_blank', rel: 'noopener' }, 'Open ↗'))));
  };

  /* Settings card */
  R.settingsBlock = function () {
    const admin = S().isAdmin();
    let secret = R.secret() || Array.from(crypto.getRandomValues(new Uint8Array(12))).map((b) => b.toString(16).padStart(2, '0')).join('');
    const url = h('input', { type: 'text', value: R.endpoint(), placeholder: 'https://script.google.com/macros/s/…/exec', style: { width: '100%' } });
    const st = h('div.small', { style: { minHeight: '1.3em' } });
    const status = R.ready() ? UI.tag('Open', 'green') : UI.tag('Not set up', 'gray');
    const body = h('div.stack', { style: { gap: '12px' } },
      R.ready() ? h('div', h('div.small', { style: { fontWeight: 650, marginBottom: '6px' } }, 'Invite links (put them in the mobile invitation)'), R.inviteBlock()) : null,
      admin ? UI.toggleBlock('rsvp-setup', R.ready() ? 'Change the form setup' : 'Set up the RSVP form (once, ~5 minutes)', h('div.stack', { style: { gap: '10px' } },
        h('ol.steps',
          h('li', 'Create a Google Sheet: ', h('a', { href: 'https://sheets.new', target: '_blank', rel: 'noopener' }, 'sheets.new ↗'), ' (name it “Wedding RSVP”).'),
          h('li', 'In the sheet: Extensions → Apps Script. Replace everything with the code below (it already contains your secret), then Save.'),
          h('li', 'Deploy → New deployment → type “Web app” → Execute as: Me · Who has access: Anyone → Deploy → allow access → copy the Web app URL (ends in /exec).'),
          h('li', 'Paste the URL below and press Save & publish.')),
        h('div', { style: { position: 'relative' } }, h('pre.card', { style: { maxHeight: '220px', overflow: 'auto', fontSize: '.75rem', margin: 0, whiteSpace: 'pre' } }, R.script(secret)), h('div', { style: { position: 'absolute', top: '8px', right: '8px' } }, copyBtn('Copy code', R.script(secret)))),
        UI.field('Web app URL', url),
        h('div.btn-row', h('button.btn.primary', { type: 'button', on: { click: async () => {
          const ep = url.value.trim();
          if (!/^https:\/\/script\.google\.com\/macros\/s\/.+\/exec$/.test(ep)) { st.textContent = 'That doesn’t look like an Apps Script web-app URL (…/exec).'; return; }
          st.textContent = 'Testing…';
          try {
            const res = await fetch(ep + '?key=' + encodeURIComponent(secret) + '&_=' + Date.now(), { cache: 'no-store' });
            const j = await res.json();
            if (j.error) throw new Error('the script answered “' + j.error + '”: is the SECRET line the one shown here?');
          } catch (e) { st.textContent = 'Test failed: ' + e.message; return; }
          try {
            const ak = WP.auth.adminKey() || (await (async () => { const pw = await UI.prompt('Confirm your password', { placeholder: 'Your password', ok: 'Unlock' }); if (!pw) throw new Error('Cancelled'); const p = await WP.auth.signIn(S().prefs().me, pw); WP.auth.setAdminKey(p.a); return p.a; })());
            const s = S().state.settings.v;
            const venue = WP.calc.option('venue', WP.calc.resolve(S().selection())['cat:venue']);
            await WP.auth.publishFile('rsvp.json', { endpoint: ep, couple: `${s.groomName || ''} & ${s.brideName || ''}`, date: s.weddingDate, time: s.weddingTime, venue: venue ? (venue.venueId === 'snu' ? '서울대학교 연구공원 웨딩홀' : venue.venueId === 'sarang' ? '사랑의교회 언약채플' : '') : '' }, ak, 'Publish RSVP form settings');
            S().setSetting('rsvpEndpoint', ep); S().setSetting('rsvpSecret', secret);
            UI.toast('RSVP form is live');
          } catch (e) { st.textContent = 'Publishing failed: ' + e.message; }
        } } }, 'Save & publish'), R.ready() ? h('button.btn', { type: 'button', on: { click: async () => { try { const rows = await R.fetch(true); UI.toast(rows.length + ' responses so far'); } catch (e) { UI.toast(e.message, { err: true }); } } } }, 'Test') : null),
        st), { open: !R.ready() }) : (R.ready() ? null : h('div.muted.small', 'The admin sets up the form in Settings.')),
      h('div.tiny.muted', 'Replies go to a Google Sheet you own; the site reads them with the secret and adds them to the guest lists. The invite link is public, so share it only in the invitation.'));
    return UI.block('RSVP form', h('div.card', body), { actions: [status] });
  };

  /* Guests page: Responses tab */
  let autoDone = {};
  R.responsesView = function (side) {
    const host = h('div');
    if (!R.ready()) {
      host.appendChild(UI.callout('💌', h('span', 'Collect RSVPs from an invite link. ', S().isAdmin() ? h('a', { href: '#/settings' }, 'Set up the form in Settings') : 'Ask the admin to set up the form in Settings.'), 'info'));
      return host;
    }
    host.appendChild(h('div.empty', 'Loading responses…'));
    const draw = (rows) => {
      const mine = rows.filter((r) => r.side === side);
      const guests = S().list('guests');
      const inList = (r) => guests.some((g) => g.rsvpId === r.id || (g.side === r.side && norm(g.name) === norm(r.name)));
      U.clear(host);
      const yes = mine.filter((r) => r.attending === 'yes');
      host.appendChild(h('div', { style: { marginBottom: '10px' } }, UI.kpis([
        { label: 'Replies', value: String(mine.length) },
        { label: 'Attending', value: String(yes.length), sub: U.sum(yes, (r) => Number(r.people) || 1) + ' people', accent: true },
        { label: 'Not attending', value: String(mine.filter((r) => r.attending === 'no').length) },
        { label: 'Not yet in your list', value: String(mine.filter((r) => !inList(r)).length) },
      ])));
      host.appendChild(h('div.btn-row', { style: { marginBottom: '8px' } },
        h('button.btn.primary.sm', { type: 'button', on: { click: () => { const r = R.sync(mine, side); UI.toast(`${r.added} added · ${r.updated} updated`); } } }, 'Sync to guest list'),
        h('button.btn.sm', { type: 'button', on: { click: () => R.fetch(true).then(draw, (e) => UI.toast(e.message, { err: true })) } }, 'Refresh'),
        h('label.inline.small', UI.toggle(S().setting('rsvpAuto') !== false, (v) => S().setSetting('rsvpAuto', v)), 'Sync automatically'),
        h('span.spacer'), h('span.tiny.muted', 'Invite: '), h('code.tiny', R.link(side))));
      host.appendChild(h('div.grid-wrap', h('table.grid',
        h('thead', h('tr', h('th', 'Received'), h('th', 'Name'), h('th', 'Reply'), h('th', { style: { textAlign: 'right' } }, 'People'), h('th', 'Relation'), h('th', 'Contact'), h('th', 'Message'), h('th', 'In list'))),
        h('tbody', mine.length ? mine.map((r) => h('tr',
          h('td.small.muted', r.time ? new Date(r.time).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : ''),
          h('td', h('strong', r.name)),
          h('td', UI.pill(WP.OPT.rsvp, r.attending === 'yes' ? 'yes' : r.attending === 'no' ? 'no' : 'maybe')),
          h('td.num', String(r.people || 1)),
          h('td', UI.pill(WP.OPT.guestGroups, r.group)),
          h('td.small', r.contact || ''),
          h('td.small', { style: { whiteSpace: 'normal', minWidth: '180px' } }, r.message || ''),
          h('td', inList(r) ? UI.tag('✓', 'green') : UI.tag('new', 'yellow')))) : h('tr', h('td', { colspan: 8 }, UI.empty('No replies yet. Share the invite link.')))))));
    };
    R.fetch().then((rows) => {
      if (S().setting('rsvpAuto') !== false && !autoDone[side]) { autoDone[side] = true; const r = R.sync(rows.filter((x) => x.side === side), side); if (r.added || r.updated) UI.toast(`RSVPs: ${r.added} added · ${r.updated} updated`); }
      draw(rows);
    }, (e) => { U.clear(host).appendChild(UI.callout('⚠️', e.message, 'warn')); });
    return host;
  };
})();
