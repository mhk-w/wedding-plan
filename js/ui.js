/* Shared UI components: dialogs, inputs, tiles, editable tables, charts. */
(function () {
  const WP = (window.WP = window.WP || {});
  const U = WP.util;
  const h = U.h;
  const UI = (WP.ui = {});

  /* ---------- feedback ---------- */
  let toastTimer;
  UI.toast = function (msg, opts = {}) {
    document.querySelectorAll('.toast').forEach((t) => t.remove());
    const t = h('div.toast' + (opts.err ? '.err' : ''), { role: 'status' }, msg);
    document.body.appendChild(t);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.remove(), opts.ms || (opts.err ? 6000 : 2600));
  };

  UI.modal = function ({ title, body, actions = [], width }) {
    const back = h('div.modal-back');
    const close = () => { back.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    const box = h('div.modal', { role: 'dialog', 'aria-modal': 'true', 'aria-label': title, style: width ? { width: `min(${width}, 100%)` } : null },
      h('h2', title),
      body,
      actions.length ? h('div.foot', actions.map((a) => h('button.btn' + (a.primary ? '.primary' : '') + (a.danger ? '.danger' : ''), {
        type: 'button', on: { click: async () => { const r = a.onClick ? await a.onClick() : undefined; if (r !== false) close(); } },
      }, a.label))) : null);
    back.appendChild(box);
    back.addEventListener('mousedown', (e) => { if (e.target === back) close(); });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(back);
    const first = box.querySelector('input, select, textarea, button.primary');
    if (first) setTimeout(() => first.focus(), 30);
    return { close, el: box };
  };
  UI.confirm = (msg, opts = {}) => new Promise((resolve) => {
    let done = false;
    const m = UI.modal({
      title: opts.title || 'Please confirm',
      body: h('p', { style: { whiteSpace: 'pre-line' } }, msg),
      actions: [
        { label: 'Cancel', onClick: () => { done = true; resolve(false); } },
        { label: opts.ok || 'OK', primary: !opts.danger, danger: opts.danger, onClick: () => { done = true; resolve(true); } },
      ],
    });
    const obs = new MutationObserver(() => { if (!document.body.contains(m.el)) { obs.disconnect(); if (!done) resolve(false); } });
    obs.observe(document.body, { childList: true });
  });
  UI.prompt = (title, opts = {}) => new Promise((resolve) => {
    const inp = h('input', { type: 'text', value: opts.value || '', placeholder: opts.placeholder || '', style: { width: '100%' } });
    let done = false;
    const finish = (v) => { done = true; resolve(v); };
    const m = UI.modal({
      title,
      body: h('div', opts.label ? h('p.small.ink2', opts.label) : null, inp),
      actions: [{ label: 'Cancel', onClick: () => finish(null) }, { label: opts.ok || 'Save', primary: true, onClick: () => finish(inp.value) }],
    });
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { finish(inp.value); m.close(); } });
    const obs = new MutationObserver(() => { if (!document.body.contains(m.el)) { obs.disconnect(); if (!done) resolve(null); } });
    obs.observe(document.body, { childList: true });
  });

  /* ---------- layout bits ---------- */
  UI.pageHead = function (title, ko, desc, actions) {
    return h('div.page-head',
      h('div', h('h1', title, ko ? h('span.ko', ko) : null), desc ? h('p', desc) : null),
      actions && actions.length ? h('div.actions', actions) : null);
  };
  UI.card = (title, body, opts = {}) => h('section.card' + (opts.cls ? '.' + opts.cls : ''),
    title || opts.actions ? h('div.card-head', title ? h(opts.h || 'h2', title) : null, opts.actions ? h('div.actions', opts.actions) : null) : null,
    body);
  /** collapsible card whose open/closed state is remembered per device */
  UI.fold = function (id, title, body, opts = {}) {
    const collapsed = WP.store.prefs().collapsed || {};
    const open = collapsed[id] == null ? opts.open !== false : !collapsed[id];
    const d = h('details.card' + (opts.cls ? '.' + opts.cls : ''), { open },
      h('summary', typeof title === 'string' ? h('strong', title) : title),
      body);
    d.addEventListener('toggle', () => {
      const c = Object.assign({}, WP.store.prefs().collapsed || {});
      c[id] = !d.open;
      WP.store.prefs().collapsed = c;
      U.lsSet('wp.prefs.v1', WP.store.prefs());
    });
    return d;
  };
  UI.tiles = (items) => h('div.tiles', items.filter(Boolean).map((t) =>
    h('div.tile' + (t.accent ? '.accent' : ''), { title: t.title || null },
      h('div.label', t.label), h('div.value', t.value), t.sub ? h('div.sub', t.sub) : null)));
  UI.badge = (text, kind) => h('span.badge' + (kind ? '.' + kind : ''), text);
  UI.empty = (text) => h('div.empty', text);
  UI.legend = (items) => h('div.legend', items.map((i) => h('span', h('span.swatch', { style: { background: i.color } }), i.label)));

  UI.seg = function (options, value, onChange, opts = {}) {
    const g = h('div.btn-group', { role: 'group', 'aria-label': opts.label || null });
    options.forEach((o) => {
      const b = h('button' + (o.value === value ? '.on' : ''), { type: 'button', 'aria-pressed': String(o.value === value), title: o.title || null }, o.label);
      b.addEventListener('click', () => {
        g.querySelectorAll('button').forEach((x) => { x.classList.remove('on'); x.setAttribute('aria-pressed', 'false'); });
        b.classList.add('on'); b.setAttribute('aria-pressed', 'true');
        onChange(o.value);
      });
      g.appendChild(b);
    });
    return g;
  };
  UI.select = function (options, value, onChange, attrs = {}) {
    const s = h('select', attrs, options.map((o) => {
      const opt = typeof o === 'object' ? o : { value: o, label: o };
      return h('option', { value: opt.value, selected: String(opt.value) === String(value) }, opt.label);
    }));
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

  /** money input that accepts 150만, 1.2억, 1,500,000, or $1,200 (converted at the current rate) */
  U.parseKRW = function (s) {
    if (s == null) return null;
    s = String(s).trim().replace(/\s|원|₩/g, '');
    if (s === '') return null;
    if (/^\$/.test(s)) return Math.round(U.num(s.slice(1)) * U.fx());
    let total = 0, m;
    const re = /([\d.,]+)(억|천만|만|천)?/g;
    let matched = false;
    while ((m = re.exec(s))) {
      if (!m[1]) continue;
      matched = true;
      const n = parseFloat(m[1].replace(/,/g, ''));
      const mult = { '억': 1e8, '천만': 1e7, '만': 1e4, '천': 1e3 }[m[2]] || 1;
      total += n * mult;
    }
    return matched ? Math.round(total) : null;
  };
  UI.moneyInput = function (value, onChange, attrs = {}) {
    const fmt = (v) => (v == null || v === '' ? '' : Math.round(U.num(v)).toLocaleString('en-US'));
    const i = h('input', Object.assign({ type: 'text', inputmode: 'decimal', value: fmt(value), placeholder: '예: 150만', title: 'Type 150만, 1.2억, 1500000 or $1200' }, attrs));
    i.addEventListener('change', () => { const v = U.parseKRW(i.value); i.value = fmt(v); onChange(v); });
    return i;
  };

  /* ---------- sources & confidence ---------- */
  UI.src = function (keys) {
    if (!keys || !keys.length) return null;
    const S = WP.DEFAULTS.sources || {};
    return h('span.src', keys.map((k, i) => {
      const s = S[k];
      if (!s) return null;
      return [i ? ' ' : '', h('a', { href: s.url, target: '_blank', rel: 'noopener', title: s.label + (s.date ? ' (' + s.date + ')' : '') }, '[' + (s.short || k) + ']')];
    }));
  };
  UI.conf = function (c) {
    if (!c) return null;
    const map = { high: ['good', 'verified'], med: ['warn', 'one source'], low: ['bad', 'estimate'] };
    const [k, t] = map[c] || ['', c];
    return UI.badge(t, k);
  };

  /* ---------- tooltip ---------- */
  let tipEl;
  UI.tipShow = function (e, content) {
    if (!tipEl) { tipEl = h('div.tooltip', { role: 'tooltip' }); document.body.appendChild(tipEl); }
    U.clear(tipEl);
    U.append(tipEl, [content]);
    tipEl.style.display = 'block';
    const x = e.clientX != null ? e.clientX : e.target.getBoundingClientRect().left;
    const y = e.clientY != null ? e.clientY : e.target.getBoundingClientRect().top;
    const r = tipEl.getBoundingClientRect();
    tipEl.style.left = Math.min(window.innerWidth - r.width - 8, x + 14) + 'px';
    tipEl.style.top = Math.max(8, y - r.height - 10) + 'px';
  };
  UI.tipHide = () => { if (tipEl) tipEl.style.display = 'none'; };
  UI.tip = function (el, contentFn) {
    el.addEventListener('mousemove', (e) => UI.tipShow(e, contentFn()));
    el.addEventListener('mouseleave', UI.tipHide);
    el.addEventListener('focus', (e) => UI.tipShow(e, contentFn()));
    el.addEventListener('blur', UI.tipHide);
    return el;
  };

  /* ---------- charts ---------- */
  UI.SERIES = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)', 'var(--s6)', 'var(--s7)', 'var(--s8)'];

  /** horizontal bars, one series. rows: [{label, value, color?, tip?}] */
  UI.hbars = function (rows, opts = {}) {
    const max = Math.max(1, ...rows.map((r) => r.value));
    const fmt = opts.fmt || U.krw;
    return h('div.chart', rows.map((r) => {
      const row = h('div.hbar-row', { tabindex: '0' },
        h('span.lab', { title: r.label }, r.label),
        h('div.hbar-track', h('div.hbar-fill', { style: { width: (100 * r.value / max) + '%', background: r.color || 'var(--s1)' } })),
        h('span.val', fmt(r.value)));
      UI.tip(row, () => r.tip || h('div', h('div', r.label), h('b', U.moneyText(r.value))));
      return row;
    }));
  };

  /** stacked horizontal bars. rows: [{label, parts:[{key,label,value,color}], total}] */
  UI.stacks = function (rows, opts = {}) {
    const max = Math.max(1, ...rows.map((r) => r.total));
    return h('div.chart', rows.map((r) => {
      const track = h('div.stack-track', { style: { width: (100 * r.total / max) + '%' } },
        r.parts.filter((p) => p.value > 0).map((p) => {
          const seg = h('div', { style: { flex: String(p.value), background: p.color }, tabindex: '0' });
          UI.tip(seg, () => h('div', h('div', h('strong', r.label)), h('div', p.label + ': ', h('b', U.moneyText(p.value))), h('div.muted', Math.round(100 * p.value / r.total) + '% of total')));
          return seg;
        }));
      return h('div.stack-row', h('span.lab', { title: r.label, style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, r.label), h('div', track), h('span.val.num', (opts.fmt || U.krw)(r.total)));
    }));
  };

  /** line chart with crosshair tooltip. series: [{name, color, points:[{x,y}]}] */
  UI.lineChart = function (opts) {
    const wrap = h('div.chart', { style: { position: 'relative' } });
    const draw = () => {
      const W = Math.max(280, wrap.clientWidth || 600);
      const H = opts.height || 260;
      const longest = Math.max(...opts.series.map((s) => String(s.name).length));
      const m = { l: 64, r: Math.min(180, 20 + longest * 7.2), t: 12, b: 36 };
      const xs = opts.series.flatMap((s) => s.points.map((p) => p.x));
      const ys = opts.series.flatMap((s) => s.points.map((p) => p.y));
      const x0 = Math.min(...xs), x1 = Math.max(...xs);
      const yMax = niceMax(Math.max(...ys));
      const X = (x) => m.l + (W - m.l - m.r) * (x - x0) / Math.max(1, x1 - x0);
      const Y = (y) => H - m.b - (H - m.t - m.b) * y / yMax;
      const S = U.svg;
      const svg = S('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-label': opts.label || 'line chart' });
      const ticks = 4;
      for (let i = 0; i <= ticks; i++) {
        const v = yMax * i / ticks;
        svg.appendChild(S('line', { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v), class: i === 0 ? 'base-line' : 'grid-line' }));
        svg.appendChild(S('text', { x: m.l - 8, y: Y(v) + 4, 'text-anchor': 'end', class: 'axis-label' }, (opts.yFmt || U.krw)(v)));
      }
      const xt = opts.xTicks || xs.filter((v, i, a) => a.indexOf(v) === i);
      xt.forEach((v) => svg.appendChild(S('text', { x: X(v), y: H - m.b + 18, 'text-anchor': 'middle', class: 'axis-label' }, (opts.xFmt || String)(v))));
      if (opts.xLabel) svg.appendChild(S('text', { x: (m.l + W - m.r) / 2, y: H - 2, 'text-anchor': 'middle', class: 'axis-label' }, opts.xLabel));
      const ends = [];
      opts.series.forEach((s) => {
        const d = s.points.map((p, i) => (i ? 'L' : 'M') + X(p.x).toFixed(1) + ',' + Y(p.y).toFixed(1)).join(' ');
        svg.appendChild(S('path', { d, fill: 'none', stroke: s.color, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
        const last = s.points[s.points.length - 1];
        ends.push({ name: s.name, x: X(last.x) + 8, y: Y(last.y) + 4 });
      });
      // direct labels: push apart labels that would overlap (lines that converge at the right edge)
      ends.sort((a, b) => a.y - b.y);
      for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 15) ends[i].y = ends[i - 1].y + 15;
      ends.forEach((e) => svg.appendChild(S('text', { x: e.x, y: e.y, style: 'font-weight:600' }, e.name)));
      const cross = S('line', { y1: m.t, y2: H - m.b, stroke: 'var(--axis)', 'stroke-width': 1, visibility: 'hidden' });
      svg.appendChild(cross);
      const dots = opts.series.map((s) => { const c = S('circle', { r: 4.5, fill: s.color, stroke: 'var(--surface)', 'stroke-width': 2, visibility: 'hidden' }); svg.appendChild(c); return c; });
      const hit = S('rect', { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b, fill: 'transparent' });
      svg.appendChild(hit);
      const uniqX = xs.filter((v, i, a) => a.indexOf(v) === i).sort((a, b) => a - b);
      hit.addEventListener('mousemove', (e) => {
        const r = svg.getBoundingClientRect();
        const px = (e.clientX - r.left) * (W / r.width);
        let best = uniqX[0];
        uniqX.forEach((v) => { if (Math.abs(X(v) - px) < Math.abs(X(best) - px)) best = v; });
        cross.setAttribute('x1', X(best)); cross.setAttribute('x2', X(best)); cross.setAttribute('visibility', 'visible');
        const rowsT = [];
        opts.series.forEach((s, i) => {
          const p = s.points.find((q) => q.x === best);
          if (!p) return;
          dots[i].setAttribute('cx', X(p.x)); dots[i].setAttribute('cy', Y(p.y)); dots[i].setAttribute('visibility', 'visible');
          rowsT.push(h('div', h('span.swatch', { style: { background: s.color, marginRight: '6px' } }), s.name + ': ', h('b', U.moneyText(p.y)), p.note ? h('div.muted.tiny', p.note) : null));
        });
        UI.tipShow(e, h('div', h('div', h('strong', (opts.xFmt || String)(best) + (opts.xUnit || ''))), rowsT));
      });
      hit.addEventListener('mouseleave', () => { cross.setAttribute('visibility', 'hidden'); dots.forEach((d) => d.setAttribute('visibility', 'hidden')); UI.tipHide(); });
      U.clear(wrap).appendChild(svg);
    };
    const ro = new ResizeObserver(U.debounce(draw, 60));
    ro.observe(wrap);
    requestAnimationFrame(draw);
    return wrap;
  };
  function niceMax(v) {
    if (v <= 0) return 1;
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    const n = v / p;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
  }

  /* ---------- editable table ---------- */
  /**
   * cfg: { collection, rows, columns:[{key,label,type,options,width,num,sum,render,get,placeholder,hideable}],
   *        rowClass, onChange(row,key,val), actions(row), deletable, empty, hidden:Set, sortKey, groupBy, groupLabel, defaultSort }
   */
  UI.table = function (cfg) {
    const wrap = h('div.table-wrap');
    let sortKey = cfg.defaultSort ? cfg.defaultSort.key : null;
    let sortDir = cfg.defaultSort ? cfg.defaultSort.dir || 1 : 1;
    const cols = () => cfg.columns.filter((c) => !(cfg.hidden && cfg.hidden.has(c.key)));
    const valueOf = (r, c) => (c.sortValue ? c.sortValue(r) : c.get ? c.get(r) : r[c.key]);

    const render = () => {
      const C = cols();
      let rows = cfg.rows.slice();
      if (sortKey) {
        const c = C.find((x) => x.key === sortKey) || cfg.columns.find((x) => x.key === sortKey);
        if (c) rows.sort((a, b) => cmp(valueOf(a, c), valueOf(b, c)) * sortDir);
      }
      const thead = h('thead', h('tr', C.map((c) => {
        const th = h('th' + (c.num ? '.num' : '') + (c.nosort ? '' : '.sortable'), { style: c.width ? { width: c.width, minWidth: c.minWidth || null } : (c.minWidth ? { minWidth: c.minWidth } : null), title: c.title || null },
          c.label, sortKey === c.key ? (sortDir > 0 ? ' ▲' : ' ▼') : '');
        if (!c.nosort) th.addEventListener('click', () => { if (sortKey === c.key) sortDir = -sortDir; else { sortKey = c.key; sortDir = 1; } render(); });
        return th;
      }), cfg.deletable !== false || cfg.actions ? h('th', '') : null));
      const body = h('tbody');
      if (!rows.length) {
        body.appendChild(h('tr', h('td', { colspan: C.length + 1 }, UI.empty(cfg.empty || 'Nothing here yet.'))));
      } else if (cfg.groupBy && !sortKey) {
        const groups = U.groupBy(rows, cfg.groupBy);
        const keys = cfg.groupOrder ? cfg.groupOrder(Object.keys(groups)) : Object.keys(groups);
        keys.forEach((k) => {
          body.appendChild(h('tr.group-row', h('td', { colspan: C.length + 1 }, cfg.groupLabel ? cfg.groupLabel(k, groups[k]) : k)));
          groups[k].forEach((r) => body.appendChild(rowEl(r, C)));
        });
      } else rows.forEach((r) => body.appendChild(rowEl(r, C)));
      const sums = C.some((c) => c.sum);
      const foot = sums ? h('tfoot', h('tr', C.map((c, i) => h('td' + (c.num ? '.num' : ''), c.sum ? (c.sumFmt || String)(U.sum(rows, (r) => (c.get ? c.get(r) : r[c.key]))) : i === 0 ? 'Total' : '')), h('td'))) : null;
      U.clear(wrap).appendChild(h('table', thead, body, foot));
    };

    const rowEl = (r, C) => {
      const tr = h('tr', { class: cfg.rowClass ? cfg.rowClass(r) || null : null });
      C.forEach((c) => tr.appendChild(cellEl(r, c, tr)));
      const act = [];
      if (cfg.actions) act.push(...[].concat(cfg.actions(r) || []));
      if (cfg.deletable !== false) {
        act.push(h('button.btn.ghost.sm.danger', {
          type: 'button', title: 'Delete', 'aria-label': 'Delete row',
          on: { click: async () => { if (await UI.confirm('Delete this row?', { ok: 'Delete', danger: true })) { WP.store.remove(cfg.collection, r.id); } } },
        }, '✕'));
      }
      if (cfg.deletable !== false || cfg.actions) tr.appendChild(h('td.actions', h('span.mini-actions', act)));
      return tr;
    };

    const commit = (r, c, v, tr) => {
      const fields = { [c.key]: v };
      if (c.also) Object.assign(fields, c.also(v, r));
      const rec = WP.store.patch(cfg.collection, r.id, fields, { silent: true });
      Object.assign(r, rec);
      if (cfg.rowClass && tr) tr.className = cfg.rowClass(r) || '';
      cfg.onChange && cfg.onChange(r, c.key, v);
    };

    const cellEl = (r, c, tr) => {
      const cls = (c.num ? '.num' : '') + (c.type && c.type !== 'static' ? '.edit' : '');
      const td = h('td' + cls, { style: c.minWidth ? { minWidth: c.minWidth } : null });
      if (c.render) { td.appendChild(c.render(r, (v) => commit(r, c, v, tr))); return td; }
      const v = r[c.key];
      const label = c.label;
      switch (c.type) {
        case 'text': case 'url': td.appendChild(UI.input('text', v, (x) => commit(r, c, x, tr), { placeholder: c.placeholder || '', 'aria-label': label, class: c.key === 'title' || c.key === 'name' ? 'cell-title' : null })); break;
        case 'number': td.appendChild(UI.input('number', v, (x) => commit(r, c, x, tr), { step: c.step || 'any', min: c.min, 'aria-label': label, style: { textAlign: 'right' } })); break;
        case 'money': td.appendChild(UI.moneyInput(v, (x) => commit(r, c, x, tr), { 'aria-label': label, style: { textAlign: 'right' } })); break;
        case 'date': td.appendChild(UI.input('date', v, (x) => commit(r, c, x, tr), { 'aria-label': label })); break;
        case 'time': td.appendChild(UI.input('time', v, (x) => commit(r, c, x, tr), { 'aria-label': label })); break;
        case 'check': td.appendChild(UI.input('checkbox', v, (x) => commit(r, c, x, tr), { 'aria-label': label })); break;
        case 'select': td.appendChild(UI.select(typeof c.options === 'function' ? c.options(r) : c.options, v == null ? (c.dflt || '') : v, (x) => commit(r, c, x, tr), { 'aria-label': label })); break;
        case 'textarea': {
          const t = h('textarea', { rows: 1, 'aria-label': label, placeholder: c.placeholder || '', class: c.key === 'title' ? 'cell-title' : null });
          t.value = v || '';
          const grow = () => { t.style.height = 'auto'; t.style.height = Math.max(30, t.scrollHeight + 2) + 'px'; };
          t.addEventListener('input', grow);
          t.addEventListener('change', () => commit(r, c, t.value, tr));
          td.appendChild(t);
          requestAnimationFrame(grow);
          break;
        }
        default: td.appendChild(document.createTextNode(c.get ? c.get(r) : v == null ? '' : v));
      }
      return td;
    };

    render();
    wrap.refresh = (rows) => { if (rows) cfg.rows = rows; render(); };
    return wrap;
  };
  function cmp(a, b) {
    if (a == null || a === '') return b == null || b === '' ? 0 : 1;
    if (b == null || b === '') return -1;
    if (typeof a === 'number' && typeof b === 'number') return a - b;
    return String(a).localeCompare(String(b), 'ko');
  }

  /** column visibility chooser (saved per device) */
  UI.columnPicker = function (prefKey, columns, onChange) {
    const hidden = new Set(WP.store.prefs()[prefKey] || columns.filter((c) => c.hiddenByDefault).map((c) => c.key));
    const btn = h('button.btn.sm', { type: 'button' }, 'Columns ▾');
    btn.addEventListener('click', () => {
      const body = h('div', columns.filter((c) => c.hideable !== false && c.label).map((c) => {
        const cb = h('input', { type: 'checkbox', checked: !hidden.has(c.key) });
        cb.addEventListener('change', () => {
          if (cb.checked) hidden.delete(c.key); else hidden.add(c.key);
          WP.store.setPref(prefKey, Array.from(hidden));
          onChange(hidden);
        });
        return h('label.inline', { style: { display: 'flex', margin: '6px 0' } }, cb, c.label);
      }));
      UI.modal({ title: 'Show columns', body, actions: [{ label: 'Done', primary: true }] });
    });
    return { btn, hidden };
  };
})();
