// 老一点的手机浏览器（iOS 15.0–15.3、Chrome 92 以前）还没有的几个小函数，活页里用到了：补上，免得点开就报错。
// 语法上的兼容由构建目标管（vite.config.js 的 target：iOS 15 / Chrome 87）
const def = (o, k, v) => { if (!(k in o)) Object.defineProperty(o, k, { value: v, configurable: true, writable: true }); };
function at(i) { i = Math.trunc(i) || 0; if (i < 0) i += this.length; return i < 0 || i >= this.length ? undefined : this[i]; }
for (const C of [Array, String, Int8Array, Uint8Array, Uint8ClampedArray, Int16Array, Uint16Array, Int32Array, Uint32Array, Float32Array, Float64Array]) def(C.prototype, 'at', at);
def(Object, 'hasOwn', (o, k) => Object.prototype.hasOwnProperty.call(o, k));

if (typeof CanvasRenderingContext2D !== 'undefined') {
  def(CanvasRenderingContext2D.prototype, 'roundRect', function roundRect(x, y, w, h, radii = 0) {
    const x0 = w < 0 ? x + w : x, y0 = h < 0 ? y + h : y, aw = Math.abs(w), ah = Math.abs(h);
    const list = Array.isArray(radii) ? radii : [radii];
    const norm = (r) => Math.max(0, Number(typeof r === 'object' && r ? r.x : r) || 0);
    const r0 = norm(list[0]), r1 = list.length > 1 ? norm(list[1]) : r0;
    const r2 = list.length > 2 ? norm(list[2]) : r0, r3 = list.length > 3 ? norm(list[3]) : r1;
    const k = Math.min(1,
      aw / Math.max(1e-6, r0 + r1),
      ah / Math.max(1e-6, r1 + r2),
      aw / Math.max(1e-6, r2 + r3),
      ah / Math.max(1e-6, r3 + r0));
    const [tl, tr, br, bl] = [r0 * k, r1 * k, r2 * k, r3 * k];
    this.moveTo(x0 + tl, y0);
    this.arcTo(x0 + aw, y0, x0 + aw, y0 + ah, tr);
    this.arcTo(x0 + aw, y0 + ah, x0, y0 + ah, br);
    this.arcTo(x0, y0 + ah, x0, y0, bl);
    this.arcTo(x0, y0, x0 + aw, y0, tl);
    this.closePath();
  });
}

function fallbackClone(val, seen = new WeakMap()) {
  if (val === null || typeof val !== 'object') return val;
  if (seen.has(val)) return seen.get(val);
  if (val instanceof Date) return new Date(val.getTime());
  if (val instanceof RegExp) return new RegExp(val.source, val.flags);
  if (val instanceof ArrayBuffer) return val.slice(0);
  if (ArrayBuffer.isView(val)) {
    const buf = val.buffer.slice(val.byteOffset, val.byteOffset + val.byteLength);
    return val instanceof DataView ? new DataView(buf) : new val.constructor(buf);
  }
  if (Array.isArray(val)) {
    const out = [];
    seen.set(val, out);
    for (let i = 0; i < val.length; i++) out[i] = fallbackClone(val[i], seen);
    return out;
  }
  if (val instanceof Map) {
    const out = new Map();
    seen.set(val, out);
    for (const [k, v] of val) out.set(fallbackClone(k, seen), fallbackClone(v, seen));
    return out;
  }
  if (val instanceof Set) {
    const out = new Set();
    seen.set(val, out);
    for (const v of val) out.add(fallbackClone(v, seen));
    return out;
  }
  const out = {};
  seen.set(val, out);
  for (const [k, v] of Object.entries(val)) out[k] = fallbackClone(v, seen);
  return out;
}
def(globalThis, 'structuredClone', (v) => fallbackClone(v));
