import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';

test('tags.updateTags batches DOM reads strictly before style writes and caches element sizes', async () => {
  const prevWin = globalThis.window;
  const prevDoc = globalThis.document;
  const prevMM = globalThis.matchMedia;
  const prevAdd = globalThis.addEventListener;
  const prevIW = globalThis.innerWidth;
  const prevIH = globalThis.innerHeight;
  const prevLoc = globalThis.location;

  const ops = [];
  const resizeListeners = [];
  const noop = () => {};

  class MockElement {
    constructor(cls = '', w = 80, h = 24) {
      this._cls = cls;
      this._w = w;
      this._h = h;
      this._innerHTML = '';
      this.hidden = false;
      this._styleData = { opacity: '', pointerEvents: '', transform: '' };
      const self = this;
      this.classList = {
        contains: (c) => self._cls.split(/\s+/).includes(c),
        add: noop,
        remove: noop,
        toggle: noop,
      };
      this.style = new Proxy(this._styleData, {
        set(target, prop, val) {
          ops.push(`write:${prop}:${self._cls}`);
          target[prop] = val;
          return true;
        },
      });
    }
    set className(v) { this._cls = String(v); }
    get className() { return this._cls; }
    set innerHTML(v) { this._innerHTML = String(v); }
    get innerHTML() { return this._innerHTML; }
    get offsetWidth() { ops.push(`read:offsetWidth:${this._cls}`); return this._w; }
    get offsetHeight() { ops.push(`read:offsetHeight:${this._cls}`); return this._h; }
    getBoundingClientRect() { ops.push('read:rect:panel'); return { right: 320 }; }
    addEventListener() {}
    setProperty() {}
    remove() {}
  }

  const panelEl = new MockElement('panel');
  const rootEl = { classList: { add: noop, toggle: noop }, style: { setProperty: noop } };
  const bodyEl = { classList: { contains: () => false }, appendChild: noop };

  globalThis.innerWidth = 1280;
  globalThis.innerHeight = 800;
  globalThis.location = { search: '' };
  globalThis.matchMedia = () => ({ matches: false });
  globalThis.addEventListener = (ev, fn) => { if (ev === 'resize') resizeListeners.push(fn); };
  globalThis.window = { visualViewport: null, addEventListener: globalThis.addEventListener, dispatchEvent: noop };
  globalThis.document = {
    documentElement: rootEl,
    body: bodyEl,
    createElement: () => new MockElement(),
    getElementById: (id) => (id === 'panel' ? panelEl : null),
  };

  let createdTags = [];
  try {
    const { tag, updateTags } = await import('../src/ui/tags.js');
    const cam = new THREE.PerspectiveCamera(45, 1.6, 0.1, 100);
    cam.position.set(0, 0, 5);
    cam.lookAt(0, 0, 0);
    cam.updateMatrixWorld();

    const c1 = tag('标签一', 'cond').at(-0.5, 0, 0);
    const c2 = tag('标签二', 'cond').at(0.5, 0, 0);
    const p1 = tag('标注', 'pill').at(0, 0.5, 0);
    createdTags = [c1, c2, p1];

    // Frame 1: cold cache measures once, then writes all styles (zero read-after-write!)
    ops.length = 0;
    updateTags(cam);
    const firstWriteIdx = ops.findIndex((x) => x.startsWith('write:'));
    assert.equal(firstWriteIdx > 0, true);
    assert.equal(ops.slice(firstWriteIdx).some((x) => x.startsWith('read:')), false, `Read after write detected: ${ops.join(', ')}`);

    // Frame 2: steady camera & unchanged text -> 0 offsetWidth reads
    ops.length = 0;
    updateTags(cam);
    assert.equal(ops.some((x) => x.startsWith('read:offset')), false, `Unexpected offset read on cached frame: ${ops.join(', ')}`);

    // Frame 3: updating c1 text invalidates only c1's size cache, still reads before writes
    c1.text('新标签');
    cam.position.x = 0.2;
    cam.updateMatrixWorld();
    ops.length = 0;
    updateTags(cam);
    const offsetReads = ops.filter((x) => x.startsWith('read:offsetWidth'));
    assert.equal(offsetReads.length, 1);
    const wIdx = ops.findIndex((x) => x.startsWith('write:'));
    assert.equal(wIdx > 0, true);
    assert.equal(ops.slice(wIdx).some((x) => x.startsWith('read:')), false);
  } finally {
    for (const t of createdTags) t.remove();
    if (prevWin !== undefined) globalThis.window = prevWin; else delete globalThis.window;
    if (prevDoc !== undefined) globalThis.document = prevDoc; else delete globalThis.document;
    if (prevMM !== undefined) globalThis.matchMedia = prevMM; else delete globalThis.matchMedia;
    if (prevAdd !== undefined) globalThis.addEventListener = prevAdd; else delete globalThis.addEventListener;
    if (prevIW !== undefined) globalThis.innerWidth = prevIW; else delete globalThis.innerWidth;
    if (prevIH !== undefined) globalThis.innerHeight = prevIH; else delete globalThis.innerHeight;
    if (prevLoc !== undefined) globalThis.location = prevLoc; else delete globalThis.location;
  }
});

test('pdfStore pools IndexedDB connection across operations and reopens on close/versionchange', async () => {
  const prevIDB = globalThis.indexedDB;
  const prevKeyRange = globalThis.IDBKeyRange;

  let openCount = 0;
  let lastDb = null;
  const stores = { pdf: new Map(), lo: new Map() };

  globalThis.IDBKeyRange = { bound: (a, b) => ({ a, b }) };
  globalThis.indexedDB = {
    open() {
      openCount++;
      const req = { result: null, onupgradeneeded: null, onsuccess: null, onerror: null, onblocked: null };
      queueMicrotask(() => {
        const db = {
          closed: false,
          onversionchange: null,
          onclose: null,
          objectStoreNames: { contains: () => true },
          close() { this.closed = true; },
          transaction(names) {
            if (this.closed) {
              const err = new Error('closed');
              err.name = 'InvalidStateError';
              throw err;
            }
            const t = {
              oncomplete: null,
              onerror: null,
              onabort: null,
              objectStore(storeName) {
                const map = stores[storeName];
                return {
                  get(k) { const r = { result: map.get(k) }; queueMicrotask(() => t.oncomplete?.()); return r; },
                  put(v, k) { map.set(k, v); queueMicrotask(() => t.oncomplete?.()); return {}; },
                  delete() { queueMicrotask(() => t.oncomplete?.()); return {}; },
                  openCursor() {
                    const c = { onsuccess: null };
                    queueMicrotask(() => {
                      for (const [key, value] of map) c.onsuccess?.({ target: { result: { key, value, continue: () => {} } } });
                      c.onsuccess?.({ target: { result: null } });
                      t.oncomplete?.();
                    });
                    return c;
                  },
                };
              },
            };
            return t;
          },
        };
        lastDb = db;
        req.result = db;
        req.onsuccess?.();
      });
      return req;
    },
  };

  try {
    const store = await import('../src/book/pdfStore.js');
    await store.putPdf('b1', { name: 'test.pdf', size: 10, pages: 5 });
    assert.deepEqual(await store.getPdf('b1'), { name: 'test.pdf', size: 10, pages: 5 });
    await store.putLo('b1', 0, 'blob0');
    assert.equal(await store.getLo('b1', 0), 'blob0');
    assert.equal((await store.allPdfs()).length, 1);
    await store.removePdf('b1');
    assert.equal(openCount, 1);

    // Simulate external close without onclose firing -> InvalidStateError recovery reopens cleanly
    lastDb.close();
    assert.equal(await store.getLo('b1', 0), 'blob0');
    assert.equal(openCount, 2);

    // Simulate onversionchange -> closes & invalidates pool so next op reopens cleanly
    lastDb.onversionchange();
    assert.equal(lastDb.closed, true);
    assert.equal(await store.getLo('b1', 0), 'blob0');
    assert.equal(openCount, 3);
  } finally {
    if (prevIDB !== undefined) globalThis.indexedDB = prevIDB; else delete globalThis.indexedDB;
    if (prevKeyRange !== undefined) globalThis.IDBKeyRange = prevKeyRange; else delete globalThis.IDBKeyRange;
  }
});

test('LineGeometry supports in-place segment updates matching GeoWorld drawThreads buffer reuse', () => {
  const SEGS = 28;
  const g = new LineGeometry();
  g.setPositions(new Float32Array((SEGS + 1) * 3));
  assert.equal(g.instanceCount, SEGS);

  const buf = g.attributes.instanceStart.data;
  const arr = buf.array;
  assert.equal(arr.length, SEGS * 6);

  const v0 = buf.version;
  for (let j = 0; j < SEGS; j++) {
    const o = j * 6;
    arr[o] = j; arr[o + 1] = 1; arr[o + 2] = 2;
    arr[o + 3] = j + 1; arr[o + 4] = 3; arr[o + 5] = 4;
  }
  buf.needsUpdate = true;

  assert.equal(buf.version, v0 + 1);
  assert.equal(arr[0], 0);
  assert.equal(arr[(SEGS - 1) * 6 + 3], SEGS);
  assert.equal(g.attributes.instanceStart.data, buf);
  g.dispose();
});
