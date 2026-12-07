import * as THREE from 'three';

// 每页两档贴图：低清（全部预载，翻页动画用）和高清（只给当前摊开的几页，最多留 MAX_HI 张）。
const MAX_HI = 10;

export class PageTextures {
  constructor(source, count, renderer) {
    this.source = source;          // 书页从哪来：导入的 PDF / 本地书页图片 / 占位页（见 PageSource.js）
    this.count = count;
    this.aniso = renderer.capabilities.getMaxAnisotropy();
    this.lo = new Array(count).fill(null);
    this.hi = new Map();          // 页序 -> 纹理（Map 的插入顺序当 LRU 用）
    this.pendingHi = new Set();
    this.listeners = new Set();
    this._wanted = new Set();
    this.disposed = false;
    this.blank = this._paper();
  }

  _paper() {
    const c = document.createElement('canvas');
    c.width = c.height = 4;
    const g = c.getContext('2d');
    g.fillStyle = '#fbf9f3'; g.fillRect(0, 0, 4, 4);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  _load(kind, i) {
    return this.source.image(kind, i).then((bitmap) => {
      const t = new THREE.Texture(bitmap);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = kind === 'hi' ? this.aniso : 4;
      t.flipY = false;            // ImageBitmap 已经上下翻转过
      t.needsUpdate = true;
      return t;
    });
  }

  /** 预载全部低清页；先加载 first 里的页，其余并发 6 张慢慢来。 */
  async preload(first = [], onProgress) {
    const order = [...new Set([...first, ...Array.from({ length: this.count }, (_, i) => i)])];
    let done = 0;
    const firstSet = new Set(first), firstDone = new Set();
    const worker = async () => {
      while (order.length && !this.disposed) {
        const i = order.shift();
        try {
          const t = await this._load('lo', i);
          if (this.disposed) { t.image?.close?.(); t.dispose(); return; }
          this.lo[i] = t;
          this._emit(i);
        } catch (e) { /* 缺页就用白纸 */ }
        finally {
          if (!this.disposed) {
            if (firstSet.has(i)) firstDone.add(i);
            done++;
            onProgress?.(done / this.count, firstSet.size > 0 && firstDone.size === firstSet.size);
          }
        }
      }
    };
    await Promise.all(Array.from({ length: 6 }, worker));
  }

  /** 请求高清页（当前摊开的页）。 */
  want(pages) {
    if (this.disposed) return;
    this._wanted = new Set(pages.filter((i) => i != null && i >= 0 && i < this.count));
    for (const i of pages) {
      if (i == null || i < 0 || i >= this.count) continue;
      if (this.hi.has(i)) {          // 刷新 LRU 顺序
        const t = this.hi.get(i); this.hi.delete(i); this.hi.set(i, t);
        continue;
      }
      if (this.pendingHi.has(i)) continue;
      this.pendingHi.add(i);
      this._load('hi', i).then((t) => {
        this.pendingHi.delete(i);
        if (this.disposed) {
          t.image?.close?.();
          t.dispose();
          return;
        }
        this.hi.set(i, t);
        if (this.hi.size > MAX_HI) {
          for (const [old, ot] of this.hi) {
            if (this.hi.size <= MAX_HI) break;
            if (old === i || this._wanted.has(old)) continue;
            this.hi.delete(old);
            ot.image?.close?.();
            ot.dispose();
          }
        }
        this._emit(i);
      }).catch(() => this.pendingHi.delete(i));
    }
  }

  get(i) {
    if (i == null) return this.blank;
    return this.hi.get(i) || this.lo[i] || this.blank;
  }

  hiRes(i) { return this.hi.get(i) || null; }

  onChange(fn) { this.listeners.add(fn); }
  _emit(i) { for (const fn of this.listeners) fn(i); }

  dispose() {
    this.disposed = true;
    this.pendingHi.clear();
    this.listeners.clear();
    this._wanted.clear();
    for (let i = 0; i < this.lo.length; i++) {
      const t = this.lo[i];
      if (t) { t.image?.close?.(); t.dispose(); this.lo[i] = null; }
    }
    for (const t of this.hi.values()) { t.image?.close?.(); t.dispose(); }
    this.hi.clear();
    this.blank?.dispose();
  }
}
