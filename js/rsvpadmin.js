/* RSVP: invite links, admin setup (Google Sheet + Apps Script), reading responses, syncing them into the guest lists. */
(function () {
  const WP = window.WP, U = WP.util, UI = WP.ui, h = U.h;
  const S = () => WP.store;
  const SITE_URL = 'https://mhk-w.github.io/wedding-plan/';

  const fb = () => S().setting('rsvpFb') || {};
  const unb64 = (x) => Uint8Array.from(atob(x), (c) => c.charCodeAt(0));
  const R = (WP.rsvp = {
    configured: () => !!(fb().projectId && fb().apiKey && S().setting('rsvpPub') && S().setting('rsvpPriv')),
    published: () => !!S().setting('invitePub'),
    ready: () => R.configured() && R.published(),
    link: (side) => SITE_URL + 'rsvp.html' + (side ? '?side=' + side : ''),
    cache: null,
    rules: () => `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /rsvps/{id} {
      // Replies are encrypted in the guest's browser; only the couple's private key can read them.
      allow read: if true;
      allow create: if request.resource.data.keys().hasOnly(['k', 'iv', 'ct', 'side'])
        && request.resource.data.k is string && request.resource.data.k.size() < 1000
        && request.resource.data.iv is string && request.resource.data.iv.size() < 40
        && request.resource.data.ct is string && request.resource.data.ct.size() < 12000
        && request.resource.data.side in ['groom', 'bride'];
      allow update, delete: if false;
    }
  }
}`,

    async ensureKeys() {
      if (S().setting('rsvpPub') && S().setting('rsvpPriv')) return;
      const kp = await crypto.subtle.generateKey({ name: 'RSA-OAEP', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['encrypt', 'decrypt']);
      S().setSetting('rsvpPub', await crypto.subtle.exportKey('jwk', kp.publicKey));
      S().setSetting('rsvpPriv', await crypto.subtle.exportKey('jwk', kp.privateKey));
    },
    async decrypt(doc) {
      const priv = await crypto.subtle.importKey('jwk', S().setting('rsvpPriv'), { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['decrypt']);
      const f = doc.fields || {};
      const raw = await crypto.subtle.decrypt({ name: 'RSA-OAEP' }, priv, unb64(f.k.stringValue));
      const aes = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
      const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(f.iv.stringValue) }, aes, unb64(f.ct.stringValue));
      return JSON.parse(new TextDecoder().decode(pt));
    },
    async fetch(force) {
      if (!R.configured()) throw new Error('The RSVP database is not set up yet.');
      if (R.cache && !force && Date.now() - R.cache.at < 45000) return R.cache.rows;
      const c = fb();
      const docs = [];
      let token = '';
      for (let i = 0; i < 20; i++) {
        const res = await fetch(`https://firestore.googleapis.com/v1/projects/${encodeURIComponent(c.projectId)}/databases/(default)/documents/rsvps?pageSize=300&key=${encodeURIComponent(c.apiKey)}${token ? '&pageToken=' + encodeURIComponent(token) : ''}`, { cache: 'no-store' });
        if (!res.ok) throw new Error('Replies: HTTP ' + res.status + (res.status === 403 ? ' (check the Firestore rules)' : res.status === 404 ? ' (database not created yet?)' : ''));
        const j = await res.json();
        (j.documents || []).forEach((d) => docs.push(d));
        if (!j.nextPageToken) break;
        token = j.nextPageToken;
      }
      const rows = [];
      for (const d of docs) {
        try { const p = await R.decrypt(d); if (p.name === '__test__') continue; rows.push(Object.assign({ id: d.name.split('/').pop(), time: d.createTime }, p)); } catch (e) { /* not ours / corrupted */ }
      }
      const latest = new Map();
      rows.forEach((r) => { const k = (r.side || '') + '|' + norm(r.name); const prev = latest.get(k); if (!prev || String(r.time) > String(prev.time)) latest.set(k, r); });
      R.cache = { at: Date.now(), rows: Array.from(latest.values()).sort((a, b) => (String(b.time) > String(a.time) ? 1 : -1)) };
      return R.cache.rows;
    },

    /** merge replies into the guest list: match by reply id, then by name within the side; otherwise add a row */
    sync(rows, side) {
      let added = 0, updated = 0;
      const guests = S().list('guests');
      rows.filter((r) => !side || r.side === side).forEach((r) => {
        const fields = {
          rsvp: r.attending === 'yes' ? 'yes' : r.attending === 'no' ? 'no' : 'maybe',
          size: Number(r.people) || 1,
          prob: r.attending === 'yes' ? 100 : r.attending === 'no' ? 0 : 50,
          rsvpId: r.id, rsvpAt: String(r.time || ''), rsvpSrc: 'online',
        };
        if (r.contact) fields.contact = String(r.contact);
        if (r.message) fields.rsvpMsg = String(r.message);
        if (r.answers && Object.keys(r.answers).length) fields.rsvpAns = Object.entries(r.answers).map(([k, v]) => k + ': ' + v).join(' · ');
        const g = guests.find((x) => x.rsvpId === r.id) || guests.find((x) => x.side === r.side && norm(x.name) === norm(r.name));
        if (g) {
          if (g.rsvpId === r.id && g.rsvpAt === fields.rsvpAt) return;
          S().patch('guests', g.id, fields, { silent: true }); updated++;
        } else {
          S().upsert('guests', Object.assign({ id: U.uid('g-'), side: r.side || 'groom', name: String(r.name || '').slice(0, 60), group: r.group || 'other', invite: 'mobile', sent: true, notes: 'From the online RSVP' }, fields), { silent: true }); added++;
        }
      });
      if (added || updated) S().changed('guests');
      return { added, updated };
    },

    /** Firebase setup block (admin) */
    setupBlock() {
      const c = fb();
      const cfgIn = h('textarea', { rows: 4, placeholder: 'Paste the firebaseConfig block here (or just projectId and apiKey)', style: { fontFamily: 'ui-monospace, monospace', fontSize: '.8rem' } });
      cfgIn.value = c.projectId ? `projectId: "${c.projectId}"\napiKey: "${c.apiKey}"` : '';
      const st = h('div.small', { style: { minHeight: '1.3em' } });
      const copy = (txt) => (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => UI.toast('Copied'), () => UI.toast('Copy failed', { err: true }));
      return h('div.stack', { style: { gap: '12px' } },
        h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center' } }, h('strong', 'Reply database'), R.configured() ? UI.tag('Connected', 'green') : UI.tag('Not set up', 'gray')),
        h('ol.steps',
          h('li', 'Open ', h('a', { href: 'https://console.firebase.google.com/', target: '_blank', rel: 'noopener' }, 'Firebase console ↗'), ' → Create a project (e.g. “wedding-rsvp”; Analytics off).'),
          h('li', 'Build → Firestore Database → Create database → location asia-northeast3 (Seoul) → production mode.'),
          h('li', 'Firestore → Rules → replace with the rules below → Publish.'),
          h('li', 'Project settings ⚙ → Your apps → Web (</>) → register → copy the firebaseConfig block and paste it here.')),
        h('div', { style: { position: 'relative' } }, h('pre.card', { style: { maxHeight: '170px', overflow: 'auto', fontSize: '.74rem', margin: 0, whiteSpace: 'pre' } }, R.rules()), h('div', { style: { position: 'absolute', top: '8px', right: '8px' } }, h('button.btn.sm', { type: 'button', on: { click: () => copy(R.rules()) } }, 'Copy rules'))),
        cfgIn,
        h('div.btn-row', h('button.btn.primary', { type: 'button', on: { click: async () => {
          const txt = cfgIn.value;
          const pid = (txt.match(/projectId["']?\s*[:=]\s*["']([^"']+)/) || [])[1];
          const key = (txt.match(/apiKey["']?\s*[:=]\s*["']([^"']+)/) || [])[1];
          if (!pid || !key) { st.textContent = 'Could not find projectId and apiKey in what you pasted.'; return; }
          st.textContent = 'Creating your key pair and testing…';
          try {
            S().setSetting('rsvpFb', { projectId: pid.trim(), apiKey: key.trim() });
            await R.ensureKeys();
            await window.Invite.submit({ backend: { projectId: pid.trim(), apiKey: key.trim() }, publicKey: S().setting('rsvpPub') }, { side: 'groom', name: '__test__', attending: 'maybe', time: new Date().toISOString() });
            await R.fetch(true);
            st.textContent = '';
            UI.toast('Reply database connected');
            WP.render();
          } catch (e) { st.textContent = 'Test failed: ' + e.message + '. Check the rules (step 3) and that the database exists (step 2).'; }
        } } }, R.configured() ? 'Save & re-test' : 'Connect')),
        st,
        h('div.tiny.muted', 'Replies are encrypted in each guest’s browser with a key created here; the private half is stored only in your private plan, so the database holds unreadable data. Keep a backup (Settings → Backup): losing the plan’s key makes old replies unreadable.'));
    },
  });
  function norm(s) { return String(s || '').replace(/\s+/g, '').toLowerCase(); }

  /* Settings card: points to the Invitation page */
  R.settingsBlock = function () {
    return UI.block('Invitation & RSVP', h('div.card', { style: { display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' } },
      h('span', { style: { flex: 1 } }, 'Design the mobile invitation, preview it, publish it, and collect replies.'),
      R.ready() ? UI.tag('Live', 'green') : UI.tag(R.configured() ? 'Not published' : 'Not set up', 'gray'),
      h('a.btn.primary.sm', { href: '#/invite' }, 'Open')));
  };

  /* Guests page: Responses tab: one row per reply, from the online form and from replies logged by hand */
  let autoDone = {};
  function logReply(side) {
    const f = { name: '', attending: 'yes', people: 1, group: 'friends', contact: '', message: '', side: side || 'groom' };
    UI.modal({
      title: 'Log a reply', width: '440px',
      body: h('div.stack',
        side ? null : UI.field('Side', UI.seg([{ value: 'groom', label: 'Groom side' }, { value: 'bride', label: 'Bride side' }], 'groom', (v) => (f.side = v))),
        UI.field('Name', UI.input('text', '', (v) => (f.name = v), { placeholder: '이름' })),
        UI.field('Reply', UI.seg([{ value: 'yes', label: 'Attending' }, { value: 'no', label: 'Not attending' }, { value: 'maybe', label: 'Maybe' }], 'yes', (v) => (f.attending = v))),
        UI.field('People', UI.input('number', 1, (v) => (f.people = v), { min: '1', max: '10' })),
        UI.field('Relation', UI.select(WP.OPT.guestGroups, 'friends', (v) => (f.group = v))),
        UI.field('Contact', UI.input('text', '', (v) => (f.contact = v))),
        UI.field('Message / note', UI.input('text', '', (v) => (f.message = v), { placeholder: 'e.g. via KakaoTalk' }))),
      actions: [{ label: 'Cancel' }, { label: 'Save', primary: true, onClick: () => {
        if (!f.name.trim()) { UI.toast('Name is required', { err: true }); return false; }
        const fields = { rsvp: f.attending, size: Number(f.people) || 1, prob: f.attending === 'yes' ? 100 : f.attending === 'no' ? 0 : 50, rsvpAt: new Date().toISOString(), rsvpMsg: f.message, rsvpSrc: 'manual' };
        if (f.contact) fields.contact = f.contact;
        const sd = side || f.side || 'groom';
        const g = S().list('guests').find((x) => x.side === sd && norm(x.name) === norm(f.name));
        if (g) S().patch('guests', g.id, fields); else S().upsert('guests', Object.assign({ id: U.uid('g-'), side: sd, name: f.name.trim(), group: f.group, invite: 'mobile', sent: true }, fields));
        UI.toast('Reply saved');
      } }],
    });
  }

  R.responsesView = function (side) {
    const host = h('div');
    const render = (formRows, err) => {
      const guests = S().list('guests');
      const fromForm = (formRows || []).filter((r) => !side || r.side === side).map((r) => ({ src: 'form', side: r.side, time: r.time, name: r.name, reply: r.attending === 'yes' ? 'yes' : r.attending === 'no' ? 'no' : 'maybe', people: Number(r.people) || 1, group: r.group, contact: r.contact, message: [r.message, r.answers && Object.keys(r.answers).length ? Object.entries(r.answers).map(([k, v]) => k + ': ' + v).join(' · ') : ''].filter(Boolean).join(' — '), inList: guests.some((g) => g.rsvpId === r.id || (g.side === r.side && norm(g.name) === norm(r.name))) }));
      const seen = new Set(fromForm.map((r) => norm(r.name)));
      const fromList = guests.filter((g) => (!side || g.side === side) && g.rsvp && g.rsvp !== 'unknown' && !seen.has(norm(g.name)))
        .map((g) => ({ src: g.rsvpSrc === 'manual' ? 'manual' : 'list', side: g.side, time: g.rsvpAt || '', name: g.name, reply: g.rsvp, people: U.num(g.size, 1), group: g.group, contact: g.contact, message: [g.rsvpMsg, g.rsvpAns].filter(Boolean).join(' — '), inList: true, g }));
      const rows = fromForm.concat(fromList).sort((a, b) => (String(b.time) > String(a.time) ? 1 : -1));
      const yes = rows.filter((r) => r.reply === 'yes');
      U.clear(host);
      if (!R.ready()) host.appendChild(h('div', { style: { marginBottom: '10px' } }, UI.callout('💌', h('span', 'Online replies appear here once the invitation is published. ', h('a', { href: '#/invite' }, 'Open Invitation & RSVP'), '. Meanwhile, log replies you get by phone or KakaoTalk.'), 'info')));
      if (err) host.appendChild(h('div', { style: { marginBottom: '10px' } }, UI.callout('⚠️', err, 'warn')));
      host.appendChild(h('div', { style: { marginBottom: '10px' } }, UI.kpis([
        { label: 'Replies', value: String(rows.length), sub: `${fromForm.length} online · ${rows.length - fromForm.length} logged` },
        { label: 'Attending', value: String(yes.length), sub: U.sum(yes, (r) => r.people) + ' people', accent: true },
        { label: 'Not attending', value: String(rows.filter((r) => r.reply === 'no').length) },
        { label: 'Maybe', value: String(rows.filter((r) => r.reply === 'maybe').length) },
      ])));
      host.appendChild(h('div.btn-row', { style: { marginBottom: '8px' } },
        h('button.btn.primary.sm', { type: 'button', on: { click: () => logReply(side) } }, '＋ Log a reply'),
        R.configured() ? h('button.btn.sm', { type: 'button', on: { click: () => { const r = R.sync((formRows || []).filter((x) => !side || x.side === side), side); UI.toast(`${r.added} added · ${r.updated} updated`); } } }, 'Sync online replies to the list') : null,
        R.configured() ? h('button.btn.ghost.sm', { type: 'button', on: { click: () => R.fetch(true).then((x) => render(x), (e) => render(formRows, e.message)) } }, 'Refresh') : null,
        R.configured() ? h('label.inline.small', UI.toggle(S().setting('rsvpAuto') !== false, (v) => S().setSetting('rsvpAuto', v)), 'Auto-sync') : null,
        h('span.spacer'),
        h('button.btn.ghost.sm', { type: 'button', on: { click: () => { const url = R.link(side); (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => UI.toast('Invite link copied'), () => {}); } } }, '💌 Copy invite link')));
      host.appendChild(h('div.grid-wrap', h('table.grid',
        h('thead', h('tr', h('th', { style: { width: '44px' } }, '#'), h('th', 'Name'), side ? null : h('th', 'Side'), h('th', 'Reply'), h('th', { style: { textAlign: 'right' } }, 'People'), h('th', 'Relation'), h('th', 'Contact'), h('th', 'Message'), h('th', 'Received'), h('th', 'Source'))),
        h('tbody', rows.length ? rows.map((r, i) => h('tr' + (r.reply === 'no' ? '.done' : ''), { style: r.g ? { cursor: 'pointer' } : null, on: r.g ? { click: () => UI.record({ collection: 'guests', fields: WP.guestFields() }, r.g) } : {} },
          h('td.rownum', String(i + 1)),
          h('td', h('strong', r.name)),
          side ? null : h('td', UI.tag(r.side === 'bride' ? 'Bride' : 'Groom', r.side === 'bride' ? 'pink' : 'blue')),
          h('td', UI.pill(WP.OPT.rsvp, r.reply)),
          h('td.num', String(r.people)),
          h('td', r.group ? UI.pill(WP.OPT.guestGroups, r.group) : ''),
          h('td.small', r.contact || ''),
          h('td.small', { style: { whiteSpace: 'normal', minWidth: '200px', maxWidth: '360px' } }, r.message || h('span.muted', '—')),
          h('td.small.muted', r.time ? new Date(r.time).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : ''),
          h('td', r.src === 'form' ? UI.tag(r.inList ? 'online ✓' : 'online · new', r.inList ? 'blue' : 'yellow') : r.src === 'manual' ? UI.tag('logged', 'purple') : UI.tag('in list', 'gray'))))
          : h('tr', h('td', { colspan: side ? 9 : 10 }, UI.empty('No replies yet. Share the invite link, or log a reply.')))))));
    };
    render([]);
    if (R.configured()) {
      R.fetch().then((rows) => {
        if (S().setting('rsvpAuto') !== false && !autoDone[side || 'all']) { autoDone[side || 'all'] = true; const r = R.sync(rows.filter((x) => !side || x.side === side), side); if (r.added || r.updated) UI.toast(`RSVPs: ${r.added} added · ${r.updated} updated`); }
        render(rows);
      }, (e) => render([], e.message));
    }
    return host;
  };
})();
