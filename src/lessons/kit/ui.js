// 实验面板里常用的控件。每个函数返回 { el, ... }，el 直接 append 到 ui.controls / ui.data 里。
import { h } from '../../ui/Panel.js';
import { T, tHTML, tTag } from '../../i18n/i18n.js';

export { h };

/** 一排选项按钮。options: [{ label, value? }] 或字符串；onChange(value, index)。 */
export function seg(label, options, onChange, { value = 0 } = {}) {
  const opts = options.map((o) => (typeof o === 'string' ? { label: o, value: o } : { value: o.label, ...o }));
  let cur = value;
  const btns = opts.map((o, i) => h('button', { onclick: () => api.set(i, true) }, o.label));
  const api = {
    el: h('div', { class: 'ctl' }, label ? h('div', { class: 'ctl-label' }, label) : null, h('div', { class: 'seg' }, btns)),
    get index() { return cur; },
    get value() { return opts[cur]?.value; },
    set(i, fire = false) {
      cur = i;
      if (i < 0) { btns.forEach((b) => b.classList.remove('on')); return; }
      btns.forEach((b, k) => b.classList.toggle('on', k === i));
      if (fire) onChange?.(opts[i].value, i);
    },
    tick(i, on = true) {
      btns[i].innerHTML = tHTML(opts[i].label) + (on ? '<span class="tick">✓</span>' : '');
    },
    disable(i, on = true) { btns[i].disabled = on; },
  };
  api.set(value);
  return api;
}

/** 滑块。fmt(v) 返回显示文字。 */
export function slider(label, { min, max, step = 1, value = min, fmt = (v) => String(v), onInput }) {
  const out = h('output');
  const input = h('input', { type: 'range', min, max, step, value });
  const api = {
    el: h('div', { class: 'ctl' }, h('div', { class: 'ctl-label' }, label, out), input),
    input,
    get value() { return Number(input.value); },
    set(v, fire = false) { input.value = v; out.textContent = fmt(Number(input.value)); if (fire) onInput?.(Number(input.value)); },
  };
  input.oninput = () => { out.textContent = fmt(Number(input.value)); onInput?.(Number(input.value)); };
  api.set(value);
  return api;
}

/** 一排按钮。items: [{ text, ghost?, onClick }] */
export function buttons(items) {
  const btns = items.map((it) => h('button', { class: `go ${it.ghost ? 'ghost' : ''}`, onclick: it.onClick }, it.text));
  return { el: h('div', { class: 'btn-row', style: 'margin-bottom:12px' }, btns), btns };
}

/** 读数卡片。items: [{ key, label, unit?, span? }]；set(key, 数值或文字)。 */
/**
 * 读数卡片。items: [{ key, label, unit?, span?, secret? }]
 * secret：这是学生要自己从器材上读出来的量——默认不显示数字，只写“看器材读”，旁边一个小“偷看”按钮作为求助；
 * 学生把这个量读对、记录之后，实验调用 reveal(key) 打开它。
 */
export function readout(items) {
  const cells = {};
  const peekBtn = (key) => h('button', { class: 'peek', title: T('先自己读，实在读不出再看'), onclick: () => { api.reveal(key); } }, T('偷看'));
  const el = h('div', { class: 'readout' }, items.map((it) => {
    const c = cells[it.key] = { b: h('b'), unit: it.unit || '', secret: !!it.secret, hint: typeof it.secret === 'string' ? it.secret : '看器材读', open: !it.secret, shownAt: null, last: null };
    c.peek = it.secret ? peekBtn(it.key) : null;
    c.label = h('span', { html: it.label }, c.peek);
    return h('div', { style: it.span ? 'grid-column: span 2' : '' }, c.label, c.b);
  }));
  const same = (a, b) => (typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) < 1e-6 + Math.abs(b) * 0.002 : a === b);
  const api = {
    el,
    set(key, v, digits = 2) {
      const c = cells[key];
      if (!c) return;
      c.last = v; c.digits = digits;
      // 学生要自己读的量：只在读对 / 偷看的那一刻打开；器材一变（读数变了），就又藏起来
      if (c.secret && c.open && c.shownAt !== null && !same(v, c.shownAt)) { c.open = false; c.shownAt = null; if (!c.peek.parentNode) c.label.append(c.peek); }
      let html;
      if (!c.open) html = `<small class="readself">${tHTML(c.hint)}</small>`;
      else {
        const text = typeof v === 'number' ? (Number.isFinite(v) ? v.toFixed(digits) : '—') : tHTML(v ?? '—');
        html = c.unit && typeof v === 'number' && Number.isFinite(v) ? `${text}<i>${c.unit}</i>` : text;
      }
      if (c.b._h !== html) { c.b.innerHTML = html; c.b._h = html; }
    },
    reveal(key) { const c = cells[key]; if (!c || !c.secret) return; c.open = true; c.shownAt = c.last; c.peek.remove(); api.set(key, c.last ?? '—', c.digits); },
    isOpen: (key) => cells[key]?.open,
  };
  return api;
}

/** 数据表。headers 支持 html。add(cells) 返回行号。 */
export function table(headers, { note } = {}) {
  const tbody = h('tbody');
  const rows = [];
  const el = h('div', {},
    h('table', { class: 'data' }, h('thead', {}, h('tr', {}, headers.map((t) => h('th', { html: t })))), tbody),
    note ? h('p', { class: 'note', html: note }) : null);
  return {
    el, rows,
    add(cells, { highlight = true } = {}) {
      rows.push(cells);
      tbody.append(h('tr', { class: highlight ? 'new' : '' }, cells.map((c) => h('td', { html: typeof c === 'number' ? fmtNum(c) : String(c) }))));
      return rows.length;
    },
    /** 改第 i 行（从 0 数）：同一行越记越多的时候用（比如一种金属的现象一样样长出来） */
    set(i, cells) {
      const tr = tbody.children[i]; if (!tr) return;
      rows[i] = cells; cells.forEach((c, j) => { if (tr.children[j]) tr.children[j].innerHTML = typeof c === 'number' ? fmtNum(c) : tHTML(String(c)); });
      tr.classList.remove('new'); void tr.offsetWidth; tr.classList.add('new');
    },
    clear() { rows.length = 0; tbody.innerHTML = ''; },
  };
}

function fmtNum(x) {
  if (!Number.isFinite(x)) return '—';
  const a = Math.abs(x);
  return a >= 100 ? x.toFixed(0) : a >= 10 ? x.toFixed(1) : x.toFixed(2);
}

/**
 * 坐标图。x/y: { label, min, max, ticks? }；series: [{ color, points: [[x,y]], line?, dots?, dash? }]
 * 调 draw() 重画；points 可以随时改。fit=true 时按数据自动放大坐标范围。
 */
export function chart({ x, y, series = [], height = 170, fit = false, legend, preserveAspect = false } = {}) {
  // 画布按 2 倍再放大 2 倍画（共 4 倍），点一下图表可以放大看（投屏、手机上都看得清）
  const SC = 2;
  const canvas = h('canvas', { class: 'chart', width: 680 * SC, height: height * 2 * SC, title: T('点一下放大') });
  canvas.style.height = preserveAspect ? 'auto' : `${height}px`;
  canvas.addEventListener('click', () => zoomChart(canvas, preserveAspect ? null : height));
  const api = {
    el: h('div', {}, canvas, legend ? h('p', { class: 'note', html: legend }) : null),
    canvas, x, y, series,
    extra: null,         // (g, X, Y) => {} 额外的标注
    draw() {
      const g = canvas.getContext('2d'), W = canvas.width / SC, H = canvas.height / SC;
      const L = 74, R = 22, T = 26, B = 56;
      g.save();
      g.scale(SC, SC);
      g.clearRect(0, 0, W, H);
      let { min: x0, max: x1 } = api.x, { min: y0, max: y1 } = api.y;
      if (fit) {
        for (const s of api.series) for (const [px, py] of s.points) { x1 = Math.max(x1, px); y1 = Math.max(y1, py); y0 = Math.min(y0, py); }
      }
      const X = (v) => L + ((v - x0) / (x1 - x0 || 1)) * (W - L - R);
      const Y = (v) => H - B - ((v - y0) / (y1 - y0 || 1)) * (H - T - B);
      function stroke(xa, ya, xb, yb) {
        g.beginPath(); g.moveTo(xa, ya); g.lineTo(xb, yb); g.stroke();
      }
      function drawScale(axis, min, max, horizontal) {
        const step = niceStep((max - min) / (horizontal ? 6 : 4));
        const values = axis.ticks ?? [];
        if (!axis.ticks) {
          for (let i = Math.ceil(min / step); i <= Math.floor(max / step + 1e-9); i++) values.push(i * step);
        }
        if (!values.length) return;
        const grid = (v) => horizontal ? stroke(X(v), T, X(v), H - B) : stroke(L, Y(v), W - R, Y(v));
        const first = values[0], last = values[values.length - 1];
        const bounds = [first - (values[1] - first || step), ...values, last + (last - values[values.length - 2] || step)];
        g.strokeStyle = '#e4ecf6'; g.lineWidth = 1;
        for (let i = 1; i < bounds.length; i++) {
          for (let j = 1; j < 5; j++) {
            const v = bounds[i - 1] + (bounds[i] - bounds[i - 1]) * j / 5;
            if (v >= min && v <= max) grid(v);
          }
        }
        g.font = '22px PingFang SC, sans-serif'; g.fillStyle = '#4b5263';
        g.textAlign = horizontal ? 'center' : 'right';
        for (const v of values) {
          g.strokeStyle = '#c8d5e3'; g.lineWidth = 1.5;
          grid(v);
          g.strokeStyle = '#5d6577'; g.lineWidth = 2;
          if (horizontal) {
            stroke(X(v), H - B, X(v), H - B + 6);
            g.fillText(fmtTick(v), X(v), H - B + 26);
          } else {
            stroke(L - 6, Y(v), L, Y(v));
            g.fillText(fmtTick(v), L - 10, Y(v) + 7);
          }
        }
      }
      drawScale(api.x, x0, x1, true);
      drawScale(api.y, y0, y1, false);
      g.strokeStyle = '#5d6577'; g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(L, T - 10); g.lineTo(L, H - B); g.lineTo(W - R + 8, H - B); g.stroke();
      g.textAlign = 'left'; g.font = 'italic 22px "Times New Roman", serif';
      g.fillText(tTag(api.y.label || ''), L + 8, T - 4);    // 纵轴名写在轴的右边，不和最上面的刻度数字挤在一起
      g.textAlign = 'right';
      g.fillText(tTag(api.x.label || ''), W - 6, H - 8);
      g.textAlign = 'left';
      for (const s of api.series) {
        if (!s.points.length) continue;
        g.strokeStyle = g.fillStyle = s.color || '#1f6fb8';
        if (s.line !== false && s.points.length > 1) {
          g.lineWidth = s.width || 3.5;
          g.setLineDash(s.dash ? [10, 8] : []);
          g.beginPath();
          s.points.forEach(([px, py], i) => (i ? g.lineTo(X(px), Y(py)) : g.moveTo(X(px), Y(py))));
          g.stroke();
          g.setLineDash([]);
        }
        if (s.dots) for (const [px, py] of s.points) { g.beginPath(); g.arc(X(px), Y(py), 6, 0, Math.PI * 2); g.fill(); }
      }
      api.extra?.(g, X, Y);
      g.restore();
    },
  };
  api.draw();
  return api;
}

// 放大看图表：把画布本身搬到屏幕中间的一张大纸上，再点一下放回原处（画布还是同一个，实验继续往上画）
function zoomChart(canvas, height) {
  const open = document.querySelector('.chart-zoom');
  if (open) { open.click(); return; }
  const home = canvas.parentNode, next = canvas.nextSibling;
  const wrap = h('div', { class: 'chart-zoom' }, h('div', { class: 'chart-zoom-paper' }, canvas, h('small', {}, T('点一下放回去'))));
  canvas.style.height = '';
  if (height === null && canvas.height > 0) wrap.firstElementChild.style.width = `min(1100px, 92vw, calc((100vh - 100px) * ${canvas.width / canvas.height}))`;
  wrap.addEventListener('click', () => { canvas.style.height = height === null ? 'auto' : `${height}px`; if (home?.isConnected) home.insertBefore(canvas, next); wrap.remove(); });
  document.body.append(wrap);
}

function niceStep(raw) {
  const p = Math.pow(10, Math.floor(Math.log10(raw || 1)));
  const n = raw / p;
  return (n < 1.5 ? 1 : n < 3 ? 2 : n < 7 ? 5 : 10) * p;
}
function fmtTick(v) { return Math.abs(v) >= 1000 ? v.toFixed(0) : String(+v.toFixed(3)); }

/**
 * 实验目标清单：全部完成才能掀开结论。
 * goals(ui, [['towel', '在毛巾上滑一次'], ...]) → done('towel')
 */
export function goals(ui, list, { prefix = '还需要：' } = {}) {
  const left = new Map(list);
  const show = () => {
    if (!left.size) ui.unlock();
    else ui.need(prefix + [...left.values()].join('；'));
  };
  show();
  return {
    done(id) { if (left.delete(id)) show(); return !left.size; },
    /** 这一步的证据作废了（比如重新开始、换了配重）：重新列回“还需要” */
    undo(...ids) { let ch = false; for (const [k, v] of list) if (ids.includes(k) && !left.has(k)) { left.set(k, v); ch = true; } if (ch) { const order = new Map(list.filter(([k]) => left.has(k))); left.clear(); for (const [k, v] of order) left.set(k, v); show(); } },
    has(id) { return !left.has(id); },
    get finished() { return !left.size; },
  };
}

/**
 * 待答题的“条件快照”：出题时 arm() 记下 snap() 的值；之后每帧 check()——器材条件变了（换了位置、量程、读数……），
 * 就把题目撤掉并调用 onDrop（一般是提示“条件变了，重新读”）。答完题 el 隐藏后自动解除。
 */
export function guard(el, snap, onDrop) {
  let key = null;
  return {
    arm() { key = snap(); },
    clear() { key = null; },
    check() {
      if (key == null) return false;
      if (el.hidden) { key = null; return false; }
      if (snap() !== key) { key = null; el.hidden = true; onDrop?.(); return true; }
      return false;
    },
  };
}

export function note(text, cls = '') { return h('p', { class: `note ${cls}`, html: text }); }
export function title(text) { return h('div', { class: 'bar-title' }, text); }

