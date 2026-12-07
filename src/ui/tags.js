import { viewport } from './viewport.js';
import { tTag, T } from '../i18n/i18n.js';
import * as THREE from 'three';

// 钉在 3D 位置上的 HTML 小标签（字比贴图清楚，也方便用课本字体）。
const tags = new Set();
const v = new THREE.Vector3();
const mouse = { x: -1e4, y: -1e4 };
let sizeVer = 0;
addEventListener('pointermove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; });
addEventListener('resize', () => { sizeVer++; });

function applyVis(t, vis) {
  const op = vis ? (t._alpha < 1 ? String(t._alpha) : '') : '0';
  const pe = vis && t._alpha > 0 ? '' : 'none';
  t._vis = vis;
  if (t._op !== op) { t._op = op; t.el.style.opacity = op; }
  if (t._pe !== pe) { t._pe = pe; t.el.style.pointerEvents = pe; }
}

export function tag(text, cls = '', onClick) {
  const el = document.createElement('div');
  el.className = `tag3d ${cls}${onClick ? ' btn' : ''}`;
  el.innerHTML = tTag(text);
  if (onClick) el.addEventListener('click', (e) => { e.stopPropagation(); onClick(); });
  document.body.appendChild(el);
  const t = {
    el, pos: new THREE.Vector3(), obj: null, visible: true,
    _ver: -1, _w: 0, _h: 0, _vis: null, _alpha: 1, _op: null, _pe: null, _xform: '',
    at(x, y, z) { if (x.isVector3) this.pos.copy(x); else this.pos.set(x, y, z); return this; },
    follow(obj, offset = new THREE.Vector3()) { this.obj = obj; this.offset = offset; return this; },
    /** 钉在 obj 的局部坐标 (x, y, z) 上，每帧跟着 obj 走。 */
    loc(obj, x, y, z) { this.obj = obj; (this.offset ||= new THREE.Vector3()).set(x, y, z); return this; },
    text(s) { if (el._t !== s) { el.innerHTML = tTag(s); el._t = s; t._ver = -1; } return this; },
    show(on) { this.visible = on; return this; },
    fade(a) {
      const next = Math.max(0, Math.min(1, Number(a)));
      if (this._alpha !== next) {
        this._alpha = next;
        if (this._vis === true) applyVis(this, true);
      }
      return this;
    },
    remove() { el.remove(); tags.delete(t); },
  };
  tags.add(t);
  return t;
}

// 凑近看（look）时：比看的那一点更远的标签（在器材后面）先藏起来，免得盖在表盘上
let focus = null;
export function tagFocus(target, depth) { focus = target ? { target: target.clone(), depth } : null; }

export function updateTags(camera) {
  const w = viewport.width / viewport.scale, h = viewport.height / viewport.scale;
  const fd = focus && camera.position.distanceTo(focus.target) + focus.depth;
  const hideC = hideCards(), mx = mouse.x / viewport.scale, my = mouse.y / viewport.scale;
  const toHide = [], direct = [], conds = [], pinned = [];

  // 1. 纯数学计算可见性与投影位置
  for (const t of tags) {
    if (t.obj) { v.copy(t.offset); t.obj.localToWorld(v); } else v.copy(t.pos);
    let vis = t.visible && (!t.obj || isShown(t.obj));
    if (focus && camera.position.distanceTo(v) > fd) vis = false;
    v.project(camera);
    if (v.z > 1) vis = false;
    if (!vis) { toHide.push(t); continue; }
    const x = ((v.x + 1) / 2) * w, y = ((1 - v.y) / 2) * h;
    const isCond = t.el.classList.contains('cond');
    if (isCond && hideC && Math.hypot(x - mx, y - my) > 70) { toHide.push(t); continue; }
    if (isCond) conds.push({ t, x, y });
    else direct.push({ t, x, y, mwGo: t.el.classList.contains('mw-go') });
  }

  // 2. 批量测量未缓存的 DOM 尺寸（所有写入前集中读取，消除帧内回流抖动）
  const measure = (item) => {
    const { t } = item;
    if (t._ver !== sizeVer || !t._w) {
      t._w = t.el.offsetWidth + 8;
      t._h = t.el.offsetHeight + 6;
      t._ver = sizeVer;
    }
    return { w: t._w, h: t._h };
  };
  let panelLeft = 10;
  if (conds.length) {
    for (const c of conds) Object.assign(c, measure(c));
    for (const d of direct) if (d.mwGo) { const s = measure(d); pinned.push({ x: d.x, y: d.y, w: s.w, h: s.h }); }
    const panel = w > 760 ? document.getElementById('panel') : null;
    if (panel && !panel.hidden && !panel.classList.contains('folded')) {
      panelLeft = panel.getBoundingClientRect().right / viewport.scale + 10;
    }
  }

  // 3. 纯 JS 避让排版后批量写样式（仅变更时写 DOM）
  for (const t of toHide) { applyVis(t, false); t._p = null; }
  for (const d of direct) {
    applyVis(d.t, true);
    const xf = `translate(${d.x}px, ${d.y}px) translate(-50%, -50%)`;
    if (d.t._xform !== xf) { d.t._xform = xf; d.t.el.style.transform = xf; }
  }
  if (conds.length) {
    const crowd = conds.map((c) => {
      const [dx, dy] = c.t.px || [0, 0];
      return { t: c.t, x: c.x + dx, y: c.y + dy, w: c.w, h: c.h };
    });
    layoutCards(crowd, w, h, pinned, panelLeft);
    for (const c of crowd) applyVis(c.t, true);
  }
}

// 卡片（.cond）就放在物体旁边，互相让开：几轮两两推开（沿重叠少的方向），收进画面里，再平滑地挪过去，不会一帧一跳
// pinned：钉在原地的按钮（“钻进…看”）：卡片整张让开，不压住它们
function layoutCards(crowd, w, h, pinned = [], left = 10) {
  const right = w - 64, top = 58, bottom = h - 92;            // 右边留给视角按钮，下边留给步骤栏
  for (let it = 0; it < 8; it++) {
    for (let i = 0; i < crowd.length; i++) for (let j = i + 1; j < crowd.length; j++) {
      const a = crowd[i], b = crowd[j];
      const ox = (a.w + b.w) / 2 - Math.abs(a.x - b.x), oy = (a.h + b.h) / 2 - Math.abs(a.y - b.y);
      if (ox <= 0 || oy <= 0) continue;
      if (oy < ox * 1.6) { const d = (oy / 2 + 0.5) * Math.sign(a.y - b.y || i - j); a.y += d; b.y -= d; }
      else { const d = (ox / 2 + 0.5) * Math.sign(a.x - b.x || i - j); a.x += d; b.x -= d; }
    }
    for (const a of crowd) for (const b of pinned) {
      const ox = (a.w + b.w) / 2 - Math.abs(a.x - b.x), oy = (a.h + b.h) / 2 - Math.abs(a.y - b.y);
      if (ox <= 0 || oy <= 0) continue;
      a.x += (ox + 1) * Math.sign(a.x - b.x || 1);        // 往旁边让：卡片本来就在器材旁边，上下挪容易压到器材
    }
    for (const c of crowd) { c.x = Math.min(right - c.w / 2, Math.max(left + c.w / 2, c.x)); c.y = Math.min(bottom - c.h / 2, Math.max(top + c.h / 2, c.y)); }
  }
  for (const c of crowd) {
    const p = c.t._p || (c.t._p = { x: c.x, y: c.y });
    p.x += (c.x - p.x) * 0.25; p.y += (c.y - p.y) * 0.25;
    const xf = `translate(${p.x}px, ${p.y}px) translate(-50%, -50%)`;
    if (c.t._xform !== xf) { c.t._xform = xf; c.t.el.style.transform = xf; }
  }
}

const hideCards = () => document.body.classList.contains('hide-cards') && !document.body.classList.contains('cards-force');

function isShown(o) {
  for (let p = o; p; p = p.parent) if (!p.visible) return false;
  return true;
}
