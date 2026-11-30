/* UI kit: Notion/Airtable-style blocks. Grid, board, calendar, gallery, record drawer, pills, checklists, charts, dialogs. */
(function () {
  const WP = (window.WP = window.WP || {});
  const U = WP.util, h = U.h;
  const UI = (WP.ui = {});
  const S = () => WP.store;

  /* ================= feedback & dialogs ================= */
  let toastTimer;
  UI.toast = function (msg, opts = {}) {
    document.querySelectorAll('.toast').forEach((t) => t.remove());
    const t = h('div.toast' + (opts.err ? '.err' : ''), { role: 'status' }, msg,
      opts.action ? h('button.toast-act', { type: 'button', on: { click: () => { t.remove(); opts.action.onClick(); } } }, opts.action.label) : null);
    document.body.appendChild(t);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.remove(), opts.ms || (opts.err ? 6000 : 2800));
  };

  UI.modal = function ({ title, body, actions = [], width }) {
    const back = h('div.modal-back');
    const close = () => { back.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    const box = h('div.modal', { role: 'dialog', 'aria-modal': 'true', 'aria-label': title, style: width ? { width: `min(${width}, 100%)` } : null },
      h('h2', title), body,
      actions.length ? h('div.foot', actions.map((a) => h('button.btn' + (a.primary ? '.primary' : '') + (a.danger ? '.danger' : ''), {
        type: 'button', on: { click: async (ev) => { const b = ev.currentTarget; b.disabled = true; const r = a.onClick ? await a.onClick() : undefined; b.disabled = false; if (r !== false) close(); } },
      }, a.label))) : null);
    back.appendChild(box);
    back.addEventListener('mousedown', (e) => { if (e.target === back) close(); });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(back);
    return { close, el: box };
  };
  function settle(m, resolve, fallback) {
    const obs = new MutationObserver(() => { if (!document.body.contains(m.el)) { obs.disconnect(); resolve(fallback()); } });
    obs.observe(document.body, { childList: true });
  }
  UI.confirm = (msg, opts = {}) => new Promise((resolve) => {
    let v = false;
    const m = UI.modal({ title: opts.title || 'Are you sure?', width: '420px', body: h('p.ink2', { style: { margin: 0 } }, msg),
      actions: [{ label: 'Cancel' }, { label: opts.ok || 'OK', primary: !opts.danger, danger: opts.danger, onClick: () => { v = true; } }] });
    settle(m, resolve, () => v);
  });
  UI.prompt = (title, opts = {}) => new Promise((resolve) => {
    const inp = h('input.input-lg', { type: opts.type || 'text', value: opts.value || '', placeholder: opts.placeholder || '', autocomplete: opts.type === 'password' ? 'current-password' : 'off' });
    let v = null;
    const m = UI.modal({ title, width: '440px', body: inp, actions: [{ label: 'Cancel' }, { label: opts.ok || 'Save', primary: true, onClick: () => { v = inp.value; } }] });
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { v = inp.value; m.close(); } });
    setTimeout(() => inp.focus(), 30);
    settle(m, resolve, () => v);
  });

  /* ================= drawer (side panel) ================= */
  UI.drawer = function ({ body, top, onClose }) {
    UI.closeDrawers();
    const back = h('div.drawer-back');
    let closed = false;
    const close = () => {
      if (closed) return; closed = true;
      back.remove(); panel.remove(); document.removeEventListener('keydown', onKey);
      onClose && onClose();
      document.dispatchEvent(new Event('drawerclose'));
    };
    const onKey = (e) => { if (e.key === 'Escape' && !document.querySelector('.modal-back')) close(); };
    const panel = h('aside.drawer', { role: 'dialog', 'aria-modal': 'true' },
      h('div.drawer-top', h('button.icon-btn', { type: 'button', 'aria-label': 'Close', on: { click: close } }, '»'), h('span.spacer'), top || null),
      h('div.drawer-body', body));
    back.addEventListener('mousedown', close);
    document.addEventListener('keydown', onKey);
    document.body.append(back, panel);
    panel.closeDrawer = close;
    return { close, el: panel };
  };
  UI.closeDrawers = () => document.querySelectorAll('.drawer').forEach((d) => d.closeDrawer && d.closeDrawer());

  /* ================= small building blocks ================= */
  UI.pageHead = function (icon, title, ko, sub, actions, about) {
    return h('header.page-head',
      icon ? h('div.page-icon', { 'aria-hidden': 'true' }, icon) : null,
      h('div.page-title-row', h('h1', title), ko ? h('span.ko', ko) : null, actions && actions.length ? h('div.actions', actions) : null),
      sub ? h('div.page-sub', sub) : null,
      about ? h('details.about', h('summary', 'ⓘ How this works'), h('div.about-body', about)) : null);
  };
  UI.block = (title, body, opts = {}) => h('section.block', { id: opts.id || null },
    title || opts.actions ? h('div.block-head', title ? h('h2', title) : null, opts.count != null ? h('span.count', String(opts.count)) : null, opts.actions ? h('div.actions', opts.actions) : null) : null,
    body);
  UI.card = (title, body, opts = {}) => h('section.card', title || opts.actions ? h('div.block-head', { style: { marginBottom: '8px', minHeight: 0 } }, title ? h('h3', { style: { fontSize: '.95rem' } }, title) : null, opts.actions ? h('div.actions', opts.actions) : null) : null, body);
  UI.kpis = (items) => h('div.kpis', items.filter(Boolean).map((t) => h('div.kpi', { title: t.title || null }, h('div.label', t.label), h('div.value' + (t.accent ? '.accent' : ''), t.value), t.sub ? h('div.sub', t.sub) : null)));
  UI.tiles = UI.kpis;
  UI.callout = function (icon, text, kind, more) {
    const body = more ? h('details', h('summary', text, h('span.more', 'more')), h('div.c-more', more)) : text;
    return h('div.callout' + (kind ? '.' + kind : ''), h('span.c-ico', icon), h('div.c-body', body));
  };
  UI.toggleBlock = function (id, title, body, opts = {}) {
    const coll = S().prefs().collapsed || {};
    const open = coll[id] == null ? !!opts.open : !coll[id];
    const d = h('details.toggle', { open }, h('summary', title), h('div.toggle-body', body));
    d.addEventListener('toggle', () => { const c = Object.assign({}, S().prefs().collapsed || {}); c[id] = !d.open; S().prefs().collapsed = c; U.lsSet('wp.prefs.v1', S().prefs()); });
    return d;
  };
  UI.fold = (id, title, body, opts) => UI.toggleBlock(id, title, body, opts);
  UI.empty = (text) => h('div.empty', text);
  UI.legend = (items) => h('div.legend', items.map((i) => h('span', h('span.swatch', { style: { background: i.color } }), i.label)));
  UI.props = (rows) => h('div.props', rows.filter(Boolean).map(([label, value, wrap]) => [h('div.p-label', label), h('div.p-value' + (wrap ? '.wrap' : ''), value)]));

  UI.seg = function (options, value, onChange, opts = {}) {
    const g = h('div.seg', { role: 'group', 'aria-label': opts.label || null });
    options.forEach((o) => {
      const b = h('button' + (o.value === value ? '.on' : ''), { type: 'button', 'aria-pressed': String(o.value === value), title: o.title || null }, o.label);
      b.addEventListener('click', () => { g.querySelectorAll('button').forEach((x) => { x.classList.remove('on'); x.setAttribute('aria-pressed', 'false'); }); b.classList.add('on'); b.setAttribute('aria-pressed', 'true'); onChange(o.value); });
      g.appendChild(b);
    });
    return g;
  };
  UI.toggle = function (value, onChange, label) {
    const b = h('button.switch' + (value ? '.on' : ''), { type: 'button', role: 'switch', 'aria-checked': String(!!value), 'aria-label': label || null });
    b.addEventListener('click', () => { const v = !b.classList.contains('on'); b.classList.toggle('on', v); b.setAttribute('aria-checked', String(v)); onChange(v); });
    return b;
  };
  UI.select = function (options, value, onChange, attrs = {}) {
    const s = h('select', attrs, options.map((o) => { const x = typeof o === 'object' ? o : { value: o, label: o }; return h('option', { value: x.value, selected: String(x.value) === String(value) }, x.label); }));
    s.addEventListener('change', () => onChange(s.value));
    return s;
  };
  UI.input = function (type, value, onChange, attrs = {}) {
    const i = h('input', Object.assign({ type, value: value == null ? '' : value }, attrs));
    if (type === 'checkbox') { i.checked = !!value; i.addEventListener('change', () => onChange(i.checked)); }
    else i.addEventListener('change', () => onChange(type === 'number' ? (i.value === '' ? null : U.num(i.value)) : i.value));
    return i;
  };
  UI.field = (label, control, hint) => h('label.field', h('span', label), control, hint ? h('span.tiny.muted', hint) : null);

  /* pills */
  const colorOf = (options, v) => { const o = (options || []).find((x) => String(x.value) === String(v)); return o ? o.color || 'gray' : 'none'; };
  const labelOf = (options, v) => { const o = (options || []).find((x) => String(x.value) === String(v)); return o ? o.label : (v || ''); };
  UI.pill = (options, v) => (v == null || v === '' ? h('span.muted.tiny', '—') : h('span.pill.c-' + colorOf(options, v), labelOf(options, v)));
  UI.tag = (text, color) => h('span.pill.c-' + (color || 'gray'), text);
  UI.pillSelect = function (options, value, onChange, attrs = {}) {
    const opts = [{ value: '', label: '—' }].concat(options);
    const s = h('select.pill-select', { 'aria-label': attrs.label || 'Select' }, opts.map((o) => h('option', { value: o.value, selected: String(o.value) === String(value == null ? '' : value) }, o.label)));
    const paint = () => { s.className = 'pill-select c-' + (s.value === '' ? 'none' : colorOf(options, s.value)); };
    paint();
    s.addEventListener('change', () => { paint(); onChange(s.value); });
    return s;
  };

  /* money */
  U.parseKRW = function (s) {
    if (s == null) return null;
    s = String(s).trim().replace(/\s|원|₩/g, '');
    if (s === '') return null;
    if (/^\$/.test(s)) return Math.round(U.num(s.slice(1)) * U.fx());
    if (/^€|eur$/i.test(s)) return Math.round(U.num(s.replace(/€|eur/ig, '')) * U.rate('EUR'));
    if (/^chf|chf$/i.test(s)) return Math.round(U.num(s.replace(/chf/ig, '')) * U.rate('CHF'));
    let total = 0, m, matched = false;
    const re = /([\d.,]+)(억|천만|만|천)?/g;
    while ((m = re.exec(s))) { if (!m[1]) continue; matched = true; total += parseFloat(m[1].replace(/,/g, '')) * ({ '억': 1e8, '천만': 1e7, '만': 1e4, '천': 1e3 }[m[2]] || 1); }
    return matched ? Math.round(total) : null;
  };
  UI.moneyInput = function (value, onChange, attrs = {}) {
    const fmt = (v) => (v == null || v === '' ? '' : Math.round(U.num(v)).toLocaleString('en-US'));
    const i = h('input', Object.assign({ type: 'text', inputmode: 'decimal', value: fmt(value), placeholder: '', title: 'Type 150만, 1.2억, 1500000, $1200, €850 or CHF 120' }, attrs));
    i.addEventListener('change', () => { const v = U.parseKRW(i.value); i.value = fmt(v); onChange(v); });
    return i;
  };

  /* sources */
  UI.src = function (keys) {
    if (!keys || !keys.length) return null;
    const SRC = WP.DEFAULTS.sources || {};
    return h('span.src', keys.map((k, i) => { const s = SRC[k]; if (!s) return null; return [i ? ' · ' : '', h('a', { href: s.url, target: '_blank', rel: 'noopener', title: s.label + (s.date ? ' (' + s.date + ')' : '') }, s.short || k)]; }));
  };
  UI.conf = function (c) {
    if (!c) return null;
    const t = { high: 'Verified price', med: 'Single source', low: 'Estimate' }[c] || c;
    return h('span.conf-dot.' + c, { title: t, 'aria-label': t, role: 'img' });
  };
  UI.confLabel = (c) => (c ? h('span.row-ctl.tiny.muted', UI.conf(c), { high: 'verified', med: 'one source', low: 'estimate' }[c] || '') : null);

  /* tooltip */
  let tipEl;
  UI.tipShow = function (e, content) {
    if (!tipEl) { tipEl = h('div.tooltip', { role: 'tooltip' }); document.body.appendChild(tipEl); }
    U.clear(tipEl); U.append(tipEl, [content]); tipEl.style.display = 'block';
    const r0 = e.target && e.target.getBoundingClientRect ? e.target.getBoundingClientRect() : { left: 0, top: 0 };
    const x = e.clientX != null ? e.clientX : r0.left, y = e.clientY != null ? e.clientY : r0.top;
    const r = tipEl.getBoundingClientRect();
    tipEl.style.left = Math.max(8, Math.min(window.innerWidth - r.width - 8, x + 14)) + 'px';
    tipEl.style.top = Math.max(8, y - r.height - 10) + 'px';
  };
  UI.tipHide = () => { if (tipEl) tipEl.style.display = 'none'; };
  UI.tip = function (el, fn) {
    el.addEventListener('mousemove', (e) => UI.tipShow(e, fn()));
    el.addEventListener('mouseleave', UI.tipHide);
    el.addEventListener('focus', (e) => UI.tipShow(e, fn()));
    el.addEventListener('blur', UI.tipHide);
    return el;
  };

  /* ================= view tabs ================= */
  UI.viewState = (id, dflt) => ((S().prefs().views || {})[id] || dflt);
  UI.views = function (id, tabs, active, onChange, tools) {
    const bar = h('div.views', { role: 'tablist' });
    tabs.forEach((t) => {
      const b = h('button.view-tab' + (t.id === active ? '.on' : ''), { type: 'button', role: 'tab', 'aria-selected': String(t.id === active) }, t.icon ? h('span', t.icon) : null, t.label);
      b.addEventListener('click', () => { const v = Object.assign({}, S().prefs().views || {}); v[id] = t.id; S().prefs().views = v; U.lsSet('wp.prefs.v1', S().prefs()); onChange(t.id); });
      bar.appendChild(b);
    });
    if (tools && tools.length) bar.appendChild(h('div.tools', tools));
    return bar;
  };

  /* ================= field helpers ================= */
  const FICON = { text: 'Aa', number: '#', money: '₩', date: '📅', select: '◉', check: '☑', computed: 'ƒ', time: '🕑', long: '¶' };
  UI.FICON = FICON;
  UI.fieldEditor = function (f, r, set, opts = {}) {
    const v = r[f.key];
    switch (f.type) {
      case 'number': return UI.input('number', v, set, { step: f.step || 'any', min: f.min, 'aria-label': f.label, placeholder: f.placeholder || '' });
      case 'money': return UI.moneyInput(v, set, { 'aria-label': f.label, placeholder: f.placeholder || '', style: opts.grid ? { textAlign: 'right' } : null });
      case 'date': return UI.input('date', v, set, { 'aria-label': f.label });
      case 'time': return UI.input('time', v, set, { 'aria-label': f.label });
      case 'check': return UI.input('checkbox', v, set, { 'aria-label': f.label });
      case 'select': return UI.pillSelect(typeof f.options === 'function' ? f.options(r) : f.options, v == null ? f.dflt : v, set, { label: f.label });
      case 'long': { const t = h('textarea', { rows: 4, placeholder: f.placeholder || 'Write…', 'aria-label': f.label }); t.value = v || ''; t.addEventListener('change', () => set(t.value)); return t; }
      case 'computed': return h('span', f.fmt ? f.fmt(f.get(r), r) : String(f.get(r) == null ? '' : f.get(r)));
      default: return UI.input('text', v, set, { placeholder: f.placeholder || '', 'aria-label': f.label });
    }
  };

  /* ================= record drawer ================= */
  UI.record = function (cfg, row) {
    let changed = false;
    const rec = Object.assign({}, row);
    const set = (key) => (val) => {
      const fields = { [key]: val };
      const f = cfg.fields.find((x) => x.key === key);
      if (f && f.also) Object.assign(fields, f.also(val, rec));
      const r = S().patch(cfg.collection, rec.id, fields, { silent: true });
      if (r) Object.assign(rec, r);
      changed = true;
    };
    const titleKey = cfg.titleKey || 'name';
    const title = h('input.drawer-title', { type: 'text', value: rec[titleKey] || '', placeholder: cfg.titlePlaceholder || 'Untitled', 'aria-label': 'Title' });
    title.addEventListener('change', () => set(titleKey)(title.value));
    const shortFields = cfg.fields.filter((f) => f.key !== titleKey && f.type !== 'long' && !f.gridOnly);
    const longFields = cfg.fields.filter((f) => f.type === 'long');
    const body = h('div',
      title,
      UI.props(shortFields.map((f) => [[h('span.tiny', FICON[f.type] || 'Aa'), f.label], f.render ? f.render(rec, set(f.key)) : UI.fieldEditor(Object.assign({}, f, f.type === 'money' ? { placeholder: 'e.g. 150만' } : {}), rec, set(f.key))])),
      longFields.map((f) => [h('h3', f.label), UI.fieldEditor(f, rec, set(f.key))]),
      cfg.recordExtra ? cfg.recordExtra(rec) : null,
      h('div.drawer-meta', rec.updatedAt ? `Edited by ${S().whoLabel(rec.updatedBy)} · ${U.ago(rec.updatedAt)}` : 'Template item'));
    const del = h('button.btn.ghost.sm.danger', { type: 'button', on: { click: async () => { if (await UI.confirm('Delete “' + (rec[titleKey] || 'this item') + '”?', { danger: true, ok: 'Delete' })) { changed = false; d.close(); S().remove(cfg.collection, rec.id); } } } }, 'Delete');
    const d = UI.drawer({ body, top: del, onClose: () => { if (changed) S().changed(cfg.collection); } });
    if (!rec[titleKey]) setTimeout(() => title.focus(), 60);
    return d;
  };

  /* ================= grid ================= */
  /**
   * cfg: { collection, rows, fields, titleKey, groupBy(row)→key, groupOrder(keys), groupLabel(key, rows),
   *        defaultSort {key, dir}, onChange(), newRecord() → record, rowClass(row), empty, hidden:Set, onOpen(row) }
   * Long-text fields stay out of the grid (open the row to edit them); ¶ marks rows that have notes.
   */
  UI.grid = function (cfg) {
    const wrap = h('div.grid-wrap');
    let sortKey = cfg.defaultSort ? cfg.defaultSort.key : null, sortDir = cfg.defaultSort ? cfg.defaultSort.dir || 1 : 1;
    const titleKey = cfg.titleKey || 'name';
    const visible = () => cfg.fields.filter((f) => f.type !== 'long' && !f.recordOnly && !(cfg.hidden && cfg.hidden.has(f.key)));
    const longs = cfg.fields.filter((f) => f.type === 'long');
    const val = (r, f) => (f.sortValue ? f.sortValue(r) : f.get ? f.get(r) : r[f.key]);
    const collapsedKey = (k) => 'grp:' + cfg.collection + ':' + k;

    const render = () => {
      const F = visible();
      let rows = cfg.rows.slice();
      if (sortKey) { const f = cfg.fields.find((x) => x.key === sortKey); if (f) rows.sort((a, b) => cmp(val(a, f), val(b, f)) * sortDir); }
      const ncol = F.length + 1;
      const thead = h('thead', h('tr', h('th', { style: { width: '44px' } }, ''), F.map((f) => {
        const th = h('th.sortable', { style: f.width ? { width: f.width, minWidth: f.width } : f.minWidth ? { minWidth: f.minWidth } : null, title: f.title || 'Click to sort' },
          h('span.ftype', FICON[f.type] || 'Aa'), f.label, sortKey === f.key ? (sortDir > 0 ? ' ↑' : ' ↓') : '');
        th.addEventListener('click', () => { if (sortKey === f.key) { if (sortDir > 0) sortDir = -1; else { sortKey = null; sortDir = 1; } } else { sortKey = f.key; sortDir = 1; } render(); });
        return th;
      })));
      const tbody = h('tbody');
      let n = 0;
      const addRows = (list) => list.forEach((r) => { n++; tbody.appendChild(rowEl(r, F, n)); });
      if (!rows.length) tbody.appendChild(h('tr', h('td', { colspan: ncol }, UI.empty(cfg.empty || 'Nothing here yet.'))));
      else if (cfg.groupBy && !sortKey) {
        const groups = U.groupBy(rows, cfg.groupBy);
        const keys = cfg.groupOrder ? cfg.groupOrder(Object.keys(groups)) : Object.keys(groups);
        keys.forEach((k) => {
          const coll = (S().prefs().collapsed || {})[collapsedKey(k)];
          const tr = h('tr.grp' + (coll ? '' : '.open'), h('td', { colspan: ncol }, h('span.caret', '▸'), cfg.groupLabel ? cfg.groupLabel(k, groups[k]) : k, h('span.grp-meta', cfg.groupMeta ? cfg.groupMeta(k, groups[k]) : String(groups[k].length))));
          tr.addEventListener('click', () => { const c = Object.assign({}, S().prefs().collapsed || {}); c[collapsedKey(k)] = !coll; S().prefs().collapsed = c; U.lsSet('wp.prefs.v1', S().prefs()); render(); });
          tbody.appendChild(tr);
          if (!coll) addRows(groups[k]);
        });
      } else addRows(rows);
      if (cfg.newRecord) {
        const add = h('tr.add-row', h('td', { colspan: ncol }, '＋ New'));
        add.addEventListener('click', () => { const rec = S().upsert(cfg.collection, cfg.newRecord()); UI.record(cfg, rec); });
        tbody.appendChild(add);
      }
      const sums = F.some((f) => f.sum);
      const tfoot = sums ? h('tfoot', h('tr', h('td', ''), F.map((f, i) => h('td' + (f.sum ? '.num' : ''), f.sum ? (f.sumFmt || String)(U.sum(rows, (r) => (f.get ? f.get(r) : r[f.key]))) : i === 0 ? rows.length + ' rows' : '')))) : null;
      U.clear(wrap).appendChild(h('table.grid', thead, tbody, tfoot));
    };

    const rowEl = (r, F, n) => {
      const tr = h('tr', { class: cfg.rowClass ? cfg.rowClass(r) || null : null });
      const open = h('button.open-btn', { type: 'button', title: 'Open', 'aria-label': 'Open row', on: { click: () => (cfg.onOpen ? cfg.onOpen(r) : UI.record(cfg, r)) } }, '↗');
      tr.appendChild(h('td.rownum', h('span.n', String(n)), open));
      F.forEach((f) => tr.appendChild(cellEl(r, f, tr)));
      return tr;
    };
    const commit = (r, f, v, tr) => {
      const fields = { [f.key]: v };
      if (f.also) Object.assign(fields, f.also(v, r));
      const rec = S().patch(cfg.collection, r.id, fields, { silent: true });
      Object.assign(r, rec);
      if (cfg.rowClass && tr) tr.className = cfg.rowClass(r) || '';
      cfg.onChange && cfg.onChange(r, f.key, v);
    };
    const cellEl = (r, f, tr) => {
      const isTitle = f.key === titleKey;
      const t = f.type || 'text';
      const cls = t === 'select' ? '.c-pill' : t === 'check' ? '.c-check' : t === 'computed' || f.render ? '' : '.c-input';
      const td = h('td' + cls + (isTitle ? '.c-title' : '') + (t === 'number' || t === 'money' || f.num ? '.num' : ''), { style: f.minWidth ? { minWidth: f.minWidth } : null });
      if (f.render) td.appendChild(f.render(r, (v) => commit(r, f, v, tr)));
      else if (t === 'computed') td.appendChild(document.createTextNode(f.fmt ? f.fmt(f.get(r), r) : f.get(r) == null ? '' : f.get(r)));
      else td.appendChild(UI.fieldEditor(f, r, (v) => commit(r, f, v, tr), { grid: true }));
      if (isTitle && longs.some((l) => r[l.key])) { td.style.position = 'relative'; td.appendChild(h('span.note-ind', { title: 'Has notes (open the row)', style: { position: 'absolute', right: '6px', top: '50%', transform: 'translateY(-50%)' } }, '¶')); }
      return td;
    };
    render();
    wrap.refresh = (rows) => { if (rows) cfg.rows = rows; render(); };
    return wrap;
  };
  UI.table = UI.grid;
  function cmp(a, b) {
    if (a == null || a === '') return b == null || b === '' ? 0 : 1;
    if (b == null || b === '') return -1;
    if (typeof a === 'number' && typeof b === 'number') return a - b;
    return String(a).localeCompare(String(b), 'ko');
  }

  /** column visibility (saved per device) */
  UI.columnPicker = function (prefKey, fields, onChange) {
    const hidden = new Set(S().prefs()[prefKey] || fields.filter((c) => c.hiddenByDefault).map((c) => c.key));
    const btn = h('button.btn.ghost.sm', { type: 'button' }, '⚙ Fields');
    btn.addEventListener('click', () => {
      const body = h('div.stack', fields.filter((c) => c.hideable !== false && c.type !== 'long' && !c.recordOnly).map((c) => h('label.inline', UI.input('checkbox', !hidden.has(c.key), (v) => { if (v) hidden.delete(c.key); else hidden.add(c.key); S().prefs()[prefKey] = Array.from(hidden); U.lsSet('wp.prefs.v1', S().prefs()); onChange(hidden); }), c.label)));
      UI.modal({ title: 'Fields shown in the table', width: '360px', body, actions: [{ label: 'Done', primary: true }] });
    });
    return { btn, hidden };
  };

  /* ================= board ================= */
  /** cfg: { collection, rows, field, options:[{value,label,color}], titleKey, cardProps(row)→nodes, onOpen, newRecord(value), dflt } */
  UI.board = function (cfg) {
    const board = h('div.board');
    const titleKey = cfg.titleKey || 'name';
    cfg.options.forEach((o) => {
      const items = cfg.rows.filter((r) => String(cfg.valueOf ? cfg.valueOf(r) : r[cfg.field] == null || r[cfg.field] === '' ? cfg.dflt || '' : r[cfg.field]) === String(o.value));
      const col = h('div.board-col', { dataset: { value: o.value } },
        h('div.board-col-head', h('span.pill.c-' + (o.color || 'gray'), o.label), h('span.count', String(items.length))),
        items.map((r) => {
          const card = h('div.board-card', { draggable: 'true', tabindex: '0' },
            h('div.bc-title', r[titleKey] || h('span.muted', 'Untitled')),
            cfg.cardProps ? h('div.bc-props', cfg.cardProps(r)) : null);
          card.addEventListener('click', () => (cfg.onOpen ? cfg.onOpen(r) : null));
          card.addEventListener('keydown', (e) => { if (e.key === 'Enter') card.click(); });
          card.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/plain', r.id); card.classList.add('dragging'); });
          card.addEventListener('dragend', () => card.classList.remove('dragging'));
          return card;
        }),
        cfg.newRecord ? h('button.board-add', { type: 'button', on: { click: () => { const rec = S().upsert(cfg.collection, cfg.newRecord(o.value)); cfg.onOpen && cfg.onOpen(rec); } } }, '＋ New') : null);
      col.addEventListener('dragover', (e) => { e.preventDefault(); col.classList.add('drag-over'); });
      col.addEventListener('dragleave', () => col.classList.remove('drag-over'));
      col.addEventListener('drop', (e) => {
        e.preventDefault(); col.classList.remove('drag-over');
        const id = e.dataTransfer.getData('text/plain');
        if (!id) return;
        if (cfg.onDrop) cfg.onDrop(id, o.value);
        else S().patch(cfg.collection, id, Object.assign({ [cfg.field]: o.value }, cfg.onMove ? cfg.onMove(o.value) : {}));
      });
      board.appendChild(col);
    });
    return board;
  };

  /* ================= calendar ================= */
  const calMonths = {};
  /** cfg: { id, items:[{date, title, color, done, onClick}], start: Date } */
  UI.calendar = function (cfg) {
    const wrap = h('div');
    if (!calMonths[cfg.id]) { const s = cfg.start || U.today(); calMonths[cfg.id] = new Date(s.getFullYear(), s.getMonth(), 1); }
    const draw = () => {
      const m = calMonths[cfg.id];
      const first = new Date(m.getFullYear(), m.getMonth(), 1);
      const start = U.addDays(first, -first.getDay());
      const wedding = S().setting('weddingDate');
      const byDate = U.groupBy(cfg.items.filter((x) => x.date), (x) => String(x.date).slice(0, 10));
      const go = (d) => { calMonths[cfg.id] = d; draw(); };
      const head = h('div.cal-head',
        h('span.title', m.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })),
        h('button.btn.sm', { type: 'button', 'aria-label': 'Previous month', on: { click: () => go(new Date(m.getFullYear(), m.getMonth() - 1, 1)) } }, '‹'),
        h('button.btn.sm', { type: 'button', on: { click: () => { const t = U.today(); go(new Date(t.getFullYear(), t.getMonth(), 1)); } } }, 'Today'),
        h('button.btn.sm', { type: 'button', 'aria-label': 'Next month', on: { click: () => go(new Date(m.getFullYear(), m.getMonth() + 1, 1)) } }, '›'),
        wedding ? h('button.btn.ghost.sm', { type: 'button', on: { click: () => { const w = U.parseDate(wedding); go(new Date(w.getFullYear(), w.getMonth(), 1)); } } }, '💍 Wedding month') : null);
      const grid = h('div.cal-grid', ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => h('div.cal-dow', d)));
      for (let i = 0; i < 42; i++) {
        const d = U.addDays(start, i);
        if (i >= 35 && d.getMonth() !== m.getMonth()) break;
        const iso = U.iso(d);
        const list = byDate[iso] || [];
        grid.appendChild(h('div.cal-day' + (d.getMonth() !== m.getMonth() ? '.other' : '') + (iso === U.iso(U.today()) ? '.today' : '') + (iso === wedding ? '.wedding' : ''),
          h('span.d', iso === wedding ? '💍 ' + d.getDate() : String(d.getDate())),
          list.slice(0, 4).map((it) => h('div.cal-item.c-' + (it.color || 'gray') + (it.done ? '.done' : ''), { title: it.title, tabindex: '0', on: { click: () => it.onClick && it.onClick(), keydown: (e) => { if (e.key === 'Enter' && it.onClick) it.onClick(); } } }, it.title)),
          list.length > 4 ? h('span.tiny.muted', '+' + (list.length - 4) + ' more') : null));
      }
      U.clear(wrap); wrap.append(head, grid);
    };
    draw();
    return wrap;
  };

  /* ================= checklist (Notion to-dos) ================= */
  /** cfg: { list, placeholder, onChange } ; items live in the shared 'checklist' collection */
  UI.checklist = function (cfg) {
    const box = h('div');
    const draw = () => {
      const items = S().list('checklist').filter((x) => x.list === cfg.list).sort((a, b) => (a.order || 0) - (b.order || 0) || (a.createdAt || 0) - (b.createdAt || 0));
      U.clear(box);
      items.forEach((it) => {
        const row = h('div.todo' + (it.done ? '.done' : ''));
        const cb = UI.input('checkbox', it.done, (v) => { S().patch('checklist', it.id, { done: v }, { silent: true }); row.classList.toggle('done', v); cfg.onChange && cfg.onChange(); });
        const txt = UI.input('text', it.text, (v) => S().patch('checklist', it.id, { text: v }, { silent: true }), { placeholder: cfg.placeholder || 'To-do', 'aria-label': 'To-do' });
        txt.addEventListener('keydown', (e) => { if (e.key === 'Enter') { txt.blur(); add(); } });
        U.append(row, [cb, txt, it.done && it.updatedBy ? h('span.todo-meta', '✓ ' + S().whoLabel(it.updatedBy)) : null,
          h('button.icon-btn.del', { type: 'button', 'aria-label': 'Delete', on: { click: () => { S().remove('checklist', it.id); } } }, '✕')]);
        box.appendChild(row);
      });
      box.appendChild(h('button.todo-add', { type: 'button', on: { click: add } }, '＋ Add item'));
    };
    const add = () => {
      const max = Math.max(0, ...S().list('checklist').filter((x) => x.list === cfg.list).map((x) => x.order || 0));
      S().upsert('checklist', { id: U.uid('ck-'), list: cfg.list, text: '', done: false, order: max + 1 }, { silent: true });
      draw();
      const inputs = box.querySelectorAll('.todo input[type=text]');
      if (inputs.length) inputs[inputs.length - 1].focus();
    };
    draw();
    return box;
  };
  UI.checkProgress = (list) => { const it = S().list('checklist').filter((x) => x.list === list); return { done: it.filter((x) => x.done).length, total: it.length }; };

  /* ================= charts ================= */
  UI.SERIES = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)', 'var(--s6)', 'var(--s7)', 'var(--s8)'];
  UI.hbars = function (rows, opts = {}) {
    const max = Math.max(1, ...rows.map((r) => r.value));
    const fmt = opts.fmt || U.krw;
    return h('div.chart', rows.map((r) => {
      const row = h('div.hbar-row', { tabindex: '0' }, h('span.lab', { title: r.label }, r.label), h('div.hbar-track', h('div.hbar-fill', { style: { width: (100 * r.value / max) + '%', background: r.color || 'var(--s1)' } })), h('span.val', fmt(r.value)));
      UI.tip(row, () => r.tip || h('div', h('div', r.label), h('b', opts.fmt ? fmt(r.value) : U.moneyText(r.value))));
      return row;
    }));
  };
  UI.stackbar = (parts) => h('div.stackbar', parts.filter((p) => p.value > 0).map((p) => h('div', { style: { flex: String(p.value), background: p.color }, title: p.label + ': ' + U.krw(p.value) })));
  UI.stacks = function (rows, opts = {}) {
    const max = Math.max(1, ...rows.map((r) => r.total));
    return h('div.chart', rows.map((r) => {
      const track = h('div.stack-track', { style: { width: (100 * r.total / max) + '%' } }, r.parts.filter((p) => p.value > 0).map((p) => {
        const seg = h('div', { style: { flex: String(p.value), background: p.color }, tabindex: '0' });
        UI.tip(seg, () => h('div', h('strong', r.label), h('div', p.label + ': ', h('b', U.moneyText(p.value))), h('div.muted', Math.round(100 * p.value / r.total) + '%')));
        return seg;
      }));
      return h('div.stack-row', h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, title: r.label }, r.label), h('div', track), h('span.num', (opts.fmt || U.krw)(r.total)));
    }));
  };
  UI.lineChart = function (opts) {
    const wrap = h('div.chart', { style: { position: 'relative' } });
    const draw = () => {
      const W = Math.max(280, wrap.clientWidth || 600), H = opts.height || 240;
      const longest = Math.max(...opts.series.map((s) => String(s.name).length));
      const m = { l: 64, r: Math.min(180, 20 + longest * 7.2), t: 12, b: 34 };
      const xs = opts.series.flatMap((s) => s.points.map((p) => p.x)), ys = opts.series.flatMap((s) => s.points.map((p) => p.y));
      const x0 = Math.min(...xs), x1 = Math.max(...xs), yMax = niceMax(Math.max(...ys));
      const X = (x) => m.l + (W - m.l - m.r) * (x - x0) / Math.max(1, x1 - x0);
      const Y = (y) => H - m.b - (H - m.t - m.b) * y / yMax;
      const SV = U.svg;
      const svg = SV('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-label': opts.label || 'line chart' });
      for (let i = 0; i <= 4; i++) { const v = yMax * i / 4; svg.appendChild(SV('line', { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v), class: i === 0 ? 'base-line' : 'grid-line' })); svg.appendChild(SV('text', { x: m.l - 8, y: Y(v) + 4, 'text-anchor': 'end', class: 'axis-label' }, (opts.yFmt || U.krw)(v))); }
      const uniqX = xs.filter((v, i, a) => a.indexOf(v) === i).sort((a, b) => a - b);
      uniqX.forEach((v) => svg.appendChild(SV('text', { x: X(v), y: H - m.b + 18, 'text-anchor': 'middle', class: 'axis-label' }, (opts.xFmt || String)(v))));
      if (opts.xLabel) svg.appendChild(SV('text', { x: (m.l + W - m.r) / 2, y: H - 1, 'text-anchor': 'middle', class: 'axis-label' }, opts.xLabel));
      const ends = [];
      opts.series.forEach((s) => {
        svg.appendChild(SV('path', { d: s.points.map((p, i) => (i ? 'L' : 'M') + X(p.x).toFixed(1) + ',' + Y(p.y).toFixed(1)).join(' '), fill: 'none', stroke: s.color, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
        const last = s.points[s.points.length - 1];
        ends.push({ name: s.name, x: X(last.x) + 8, y: Y(last.y) + 4 });
      });
      ends.sort((a, b) => a.y - b.y);
      for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 15) ends[i].y = ends[i - 1].y + 15;
      ends.forEach((e) => svg.appendChild(SV('text', { x: e.x, y: e.y, style: 'font-weight:600' }, e.name)));
      const cross = SV('line', { y1: m.t, y2: H - m.b, stroke: 'var(--axis)', 'stroke-width': 1, visibility: 'hidden' });
      svg.appendChild(cross);
      const dots = opts.series.map((s) => { const c = SV('circle', { r: 4.5, fill: s.color, stroke: 'var(--surface)', 'stroke-width': 2, visibility: 'hidden' }); svg.appendChild(c); return c; });
      const hit = SV('rect', { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b, fill: 'transparent' });
      svg.appendChild(hit);
      hit.addEventListener('mousemove', (e) => {
        const r = svg.getBoundingClientRect(), px = (e.clientX - r.left) * (W / r.width);
        let best = uniqX[0]; uniqX.forEach((v) => { if (Math.abs(X(v) - px) < Math.abs(X(best) - px)) best = v; });
        cross.setAttribute('x1', X(best)); cross.setAttribute('x2', X(best)); cross.setAttribute('visibility', 'visible');
        const rowsT = [];
        opts.series.forEach((s, i) => { const p = s.points.find((q) => q.x === best); if (!p) return; dots[i].setAttribute('cx', X(p.x)); dots[i].setAttribute('cy', Y(p.y)); dots[i].setAttribute('visibility', 'visible'); rowsT.push(h('div', h('span.swatch', { style: { background: s.color, marginRight: '6px' } }), s.name + ': ', h('b', U.moneyText(p.y)), p.note ? h('div.muted.tiny', p.note) : null)); });
        UI.tipShow(e, h('div', h('strong', (opts.xFmt || String)(best) + (opts.xUnit || '')), rowsT));
      });
      hit.addEventListener('mouseleave', () => { cross.setAttribute('visibility', 'hidden'); dots.forEach((d) => d.setAttribute('visibility', 'hidden')); UI.tipHide(); });
      U.clear(wrap).appendChild(svg);
    };
    const ro = new ResizeObserver(U.debounce(draw, 60));
    ro.observe(wrap);
    requestAnimationFrame(draw);
    return wrap;
  };
  function niceMax(v) { if (v <= 0) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))); const n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p; }
})();
