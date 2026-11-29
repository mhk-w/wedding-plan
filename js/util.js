/* Utilities: DOM builder, formatting, dates, CSV, files. No user text is ever set via innerHTML. */
(function () {
  const WP = (window.WP = window.WP || {});
  WP.pages = WP.pages || {};
  const U = (WP.util = {});

  /** h('div.cls#id', {props}, ...children) */
  U.h = function h(sel, props, ...children) {
    let tag = 'div';
    const m = String(sel).match(/^([a-z0-9-]+)?((?:[.#][\w-]+)*)$/i);
    if (m && m[1]) tag = m[1];
    const el = document.createElement(tag);
    if (m && m[2]) {
      m[2].replace(/([.#])([\w-]+)/g, (_, t, v) => {
        if (t === '.') el.classList.add(v);
        else el.id = v;
      });
    }
    if (props && (typeof props !== 'object' || props instanceof Node || Array.isArray(props))) {
      children.unshift(props);
      props = null;
    }
    if (props) {
      for (const [k, v] of Object.entries(props)) {
        if (v == null || v === false) continue;
        if (k === 'class') String(v).split(/\s+/).filter(Boolean).forEach((c) => el.classList.add(c));
        else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
        else if (k === 'on') for (const [ev, fn] of Object.entries(v)) el.addEventListener(ev, fn);
        else if (k === 'dataset') Object.assign(el.dataset, v);
        else if (k in el && k !== 'list' && k !== 'form' && typeof v !== 'string') el[k] = v;
        else if (k === 'value' || k === 'checked' || k === 'selected' || k === 'disabled' || k === 'open') el[k] = v;
        else el.setAttribute(k, v === true ? '' : v);
      }
    }
    U.append(el, children);
    return el;
  };
  U.append = function append(el, children) {
    for (const c of children.flat(Infinity)) {
      if (c == null || c === false || c === true) continue;
      el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
    }
    return el;
  };
  U.svg = function svg(tag, attrs, ...children) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs || {})) if (v != null) el.setAttribute(k, v);
    for (const c of children.flat(Infinity)) {
      if (c == null) continue;
      el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
    }
    return el;
  };
  U.clear = (el) => { while (el.firstChild) el.removeChild(el.firstChild); return el; };

  U.uid = (p = '') => p + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-5);
  U.clone = (o) => (o == null ? o : JSON.parse(JSON.stringify(o)));
  U.num = (v, d = 0) => { const n = typeof v === 'number' ? v : parseFloat(String(v).replace(/[^0-9.\-]/g, '')); return Number.isFinite(n) ? n : d; };
  U.clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  U.sum = (arr, f = (x) => x) => arr.reduce((s, x) => s + (U.num(f(x)) || 0), 0);
  U.debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  U.groupBy = (arr, f) => arr.reduce((m, x) => { const k = f(x); (m[k] = m[k] || []).push(x); return m; }, {});

  /* ---------- money ---------- */
  U.fx = () => (WP.store ? U.num(WP.store.setting('fx'), 1400) : 1400);
  /** KRW per unit of a currency (settings: fx = USD, fxEUR, fxCHF) */
  U.rate = (cur) => ({ KRW: 1, USD: U.fx(), EUR: WP.store ? U.num(WP.store.setting('fxEUR'), 1550) : 1550, CHF: WP.store ? U.num(WP.store.setting('fxCHF'), 1660) : 1660 }[cur || 'KRW'] || 1);
  U.toKRW = (amount, cur) => U.num(amount) * U.rate(cur);
  U.fmtCur = (amount, cur) => { const n = U.num(amount); if (!cur || cur === 'KRW') return U.krw(n); const sym = { USD: '$', EUR: '€', CHF: 'CHF ' }[cur] || ''; return sym + Math.round(n).toLocaleString('en-US'); };
  U.krwStyle = () => (WP.store ? WP.store.setting('krwStyle') || 'man' : 'man');
  U.showUSD = () => (WP.store ? WP.store.setting('showUSD') !== false : true);

  U.krw = function krw(n, opts = {}) {
    n = Math.round(U.num(n));
    const style = opts.style || U.krwStyle();
    if (style === 'won') return '₩' + n.toLocaleString('en-US');
    // 만원 style: 12,345,000 -> 1,234.5만원 ; below 10,000 -> n원
    const abs = Math.abs(n);
    if (abs < 10000) return n.toLocaleString('en-US') + '원';
    const man = n / 10000;
    const dec = abs >= 1e8 ? 0 : (Math.round(man) === man ? 0 : 1);
    return man.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: opts.precise ? 1 : dec }) + '만원';
  };
  U.usd = function usd(krwAmount) {
    const v = U.num(krwAmount) / U.fx();
    return '$' + Math.round(v).toLocaleString('en-US');
  };
  U.usdRaw = (v) => '$' + Math.round(U.num(v)).toLocaleString('en-US');
  /** element with KRW and optional USD */
  U.money = function money(n, opts = {}) {
    const h = U.h;
    const parts = [h('span.krw', U.krw(n, opts))];
    if (U.showUSD() && !opts.noUSD) parts.push(h('span.muted.usd', { style: { marginLeft: '6px', fontSize: '.85em', fontWeight: 400 } }, U.usd(n)));
    return h('span.money.nowrap', parts);
  };
  U.moneyText = (n) => U.krw(n) + (U.showUSD() ? ' (' + U.usd(n) + ')' : '');
  /** KRW on top, USD underneath (when USD display is on) */
  U.money2 = function money2(n, opts = {}) {
    const h = U.h;
    return h('span.money2', { class: opts.cls || null }, h('span.m-krw', U.krw(n)), U.showUSD() && !opts.noUSD ? h('span.m-usd', U.usd(n)) : null);
  };

  /* ---------- dates ---------- */
  U.parseDate = (s) => { if (!s) return null; const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); if (!y) return null; return new Date(y, (m || 1) - 1, d || 1); };
  U.iso = (d) => { if (!d) return ''; const z = (x) => String(x).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; };
  U.today = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
  U.addDays = (d, n) => { const x = new Date(d.getTime()); x.setDate(x.getDate() + n); return x; };
  U.daysBetween = (a, b) => Math.round((U.parseDate(U.iso(b)) - U.parseDate(U.iso(a))) / 86400000);
  U.fmtDate = (s, opts) => { const d = s instanceof Date ? s : U.parseDate(s); if (!d) return ''; return d.toLocaleDateString('en-US', opts || { year: 'numeric', month: 'short', day: 'numeric', weekday: 'short' }); };
  U.fmtMonth = (d) => d.toLocaleDateString('en-US', { year: 'numeric', month: 'long' });
  U.ago = (ts) => {
    if (!ts) return '';
    const s = Math.round((Date.now() - ts) / 1000);
    if (s < 60) return 'just now';
    if (s < 3600) return Math.round(s / 60) + 'm ago';
    if (s < 86400) return Math.round(s / 3600) + 'h ago';
    if (s < 86400 * 30) return Math.round(s / 86400) + 'd ago';
    return new Date(ts).toLocaleDateString();
  };
  U.dday = (dateStr) => { const d = U.parseDate(dateStr); if (!d) return null; return U.daysBetween(U.today(), d); };
  U.ddayLabel = (n) => (n == null ? '' : n > 0 ? 'D-' + n : n === 0 ? 'D-DAY' : 'D+' + -n);

  /* ---------- CSV ---------- */
  U.toCSV = function toCSV(rows, cols) {
    const esc = (v) => { v = v == null ? '' : String(v); return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    return [cols.map((c) => esc(c.label || c.key)).join(','), ...rows.map((r) => cols.map((c) => esc(c.get ? c.get(r) : r[c.key])).join(','))].join('\r\n');
  };
  U.parseCSV = function parseCSV(text) {
    const rows = []; let row = []; let f = ''; let q = false;
    text = text.replace(/^﻿/, '');
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; }
        else f += c;
      } else if (c === '"') q = true;
      else if (c === ',' || c === '\t') { row.push(f); f = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
      else f += c;
    }
    if (f !== '' || row.length) { row.push(f); rows.push(row); }
    return rows.filter((r) => r.some((x) => String(x).trim() !== ''));
  };

  /* ---------- files ---------- */
  U.download = function download(name, text, type = 'application/json') {
    const blob = new Blob([text], { type: type + ';charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  };
  U.pickFile = function pickFile(accept) {
    return new Promise((resolve) => {
      const inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = accept || '';
      inp.onchange = () => {
        const f = inp.files && inp.files[0];
        if (!f) return resolve(null);
        const r = new FileReader();
        r.onload = () => resolve({ name: f.name, text: String(r.result) });
        r.readAsText(f, 'utf-8');
      };
      inp.click();
    });
  };

  /* ---------- base64 (UTF-8 safe) ---------- */
  U.b64encode = (str) => {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  };
  U.b64decode = (b64) => {
    const bin = atob(String(b64).replace(/\s/g, ''));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  };

  /* ---------- localStorage (guarded) ---------- */
  U.lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  U.lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  U.lsDel = (k) => { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } };
})();
