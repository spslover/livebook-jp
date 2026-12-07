import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

function makeMockCanvas(log = []) {
  return {
    width: 0,
    height: 0,
    getContext() {
      return {
        fillStyle: '',
        fillRect() {},
        moveTo: (...a) => log.push(['moveTo', ...a]),
        arcTo: (...a) => log.push(['arcTo', ...a]),
        closePath: () => log.push(['closePath']),
      };
    },
  };
}

test('polyfills add working roundRect and structuredClone when absent', async () => {
  const prevSC = globalThis.structuredClone;
  const prevC2D = globalThis.CanvasRenderingContext2D;
  const FakeC2D = function FakeC2D() {};
  FakeC2D.prototype = {};

  try {
    delete globalThis.structuredClone;
    globalThis.CanvasRenderingContext2D = FakeC2D;
    await import(`../src/polyfills.js?cov=${Date.now()}`);

    assert.equal(typeof FakeC2D.prototype.roundRect, 'function');
    const calls = [];
    const ctx = makeMockCanvas(calls).getContext('2d');
    FakeC2D.prototype.roundRect.call(ctx, 10, 20, -40, 20, [5, 10]);
    assert.equal(calls[0][0], 'moveTo');
    assert.equal(calls.filter((c) => c[0] === 'arcTo').length, 4);
    assert.equal(calls.at(-1)[0], 'closePath');
    for (const c of calls) {
      for (const v of c.slice(1)) assert.equal(Number.isFinite(v), true);
    }

    assert.equal(typeof globalThis.structuredClone, 'function');
    const sym = { a: 1 };
    const orig = {
      num: 42,
      arr: [1, { b: 2 }],
      dt: new Date('2026-01-02T03:04:05Z'),
      re: /abc/gi,
      map: new Map([['k', { v: 9 }]]),
      set: new Set([1, 2]),
      u8: new Uint8Array([3, 4, 5]),
      ref: sym,
    };
    orig.self = orig;
    const copy = globalThis.structuredClone(orig);
    assert.notEqual(copy, orig);
    assert.equal(copy.self, copy);
    assert.equal(copy.dt.getTime(), orig.dt.getTime());
    assert.notEqual(copy.dt, orig.dt);
    assert.equal(copy.re.source, 'abc');
    assert.equal(copy.re.flags, 'gi');
    assert.equal(copy.map.get('k').v, 9);
    assert.notEqual(copy.map.get('k'), orig.map.get('k'));
    assert.deepEqual([...copy.set], [1, 2]);
    assert.deepEqual([...copy.u8], [3, 4, 5]);
    copy.u8[0] = 99;
    assert.equal(orig.u8[0], 3);
  } finally {
    if (prevSC !== undefined) globalThis.structuredClone = prevSC;
    else delete globalThis.structuredClone;
    if (prevC2D !== undefined) globalThis.CanvasRenderingContext2D = prevC2D;
    else delete globalThis.CanvasRenderingContext2D;
  }
});

test('ink.disposeTree disposes non-shared material & shader uniform textures while preserving shared ones', async () => {
  const prevLoc = globalThis.location;
  globalThis.location = { search: '' };
  try {
    const ink = await import('../src/live/ink.js');

    let dispNonShared = 0;
    let dispNormal = 0;
    let dispUniformSingle = 0;
    let dispUniformArr = 0;
    let dispSharedTex = 0;

    const mkTex = (onDisp, shared = false) => {
      const t = new THREE.DataTexture(new Uint8Array([1, 2, 3, 4]), 1, 1);
      if (shared) t.userData.shared = true;
      const orig = t.dispose.bind(t);
      t.dispose = () => { onDisp(); orig(); };
      return t;
    };

    const tMap = mkTex(() => dispNonShared++);
    const tNorm = mkTex(() => dispNormal++);
    const tUni1 = mkTex(() => dispUniformSingle++);
    const tUni2 = mkTex(() => dispUniformArr++);
    const tShared = mkTex(() => dispSharedTex++, true);

    const mStd = new THREE.MeshStandardMaterial({ map: tMap, normalMap: tNorm });
    let matStdDisp = 0;
    const origStdDisp = mStd.dispose.bind(mStd);
    mStd.dispose = () => { matStdDisp++; origStdDisp(); };

    const mShader = new THREE.ShaderMaterial({
      uniforms: {
        uTex: { value: tUni1 },
        uList: { value: [tUni2, tShared] },
      },
    });
    let matShaderDisp = 0;
    const origShaderDisp = mShader.dispose.bind(mShader);
    mShader.dispose = () => { matShaderDisp++; origShaderDisp(); };

    const mShared = ink.paint(0x336699);
    let matSharedDisp = 0;
    const origSharedDisp = mShared.dispose.bind(mShared);
    mShared.dispose = () => { matSharedDisp++; origSharedDisp(); };

    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mStd));
    g.add(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mShader));
    g.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mShared));

    ink.disposeTree(g);

    assert.equal(dispNonShared, 1);
    assert.equal(dispNormal, 1);
    assert.equal(dispUniformSingle, 1);
    assert.equal(dispUniformArr, 1);
    assert.equal(dispSharedTex, 0);
    assert.equal(matStdDisp, 1);
    assert.equal(matShaderDisp, 1);
    assert.equal(matSharedDisp, 0);
  } finally {
    if (prevLoc !== undefined) globalThis.location = prevLoc;
    else delete globalThis.location;
  }
});

test('PageTextures guards late async loads after dispose and evicts non-wanted hi entries cleanly', async () => {
  const prevDoc = globalThis.document;
  globalThis.document = { createElement: () => makeMockCanvas() };
  try {
    const { PageTextures } = await import('../src/book/PageTextures.js');
    const renderer = { capabilities: { getMaxAnisotropy: () => 4 } };

    // 1. Late resolve after dispose must close/dispose bitmap immediately without caching
    let pendingResolve;
    const lateSource = {
      image: () => new Promise((res) => { pendingResolve = res; }),
    };
    const pt1 = new PageTextures(lateSource, 20, renderer);
    pt1.want([0]);
    pt1.dispose();

    let closedCount = 0;
    pendingResolve({ close: () => { closedCount++; } });
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(pt1.hi.size, 0);
    assert.equal(closedCount, 1);

    // 2. LRU eviction skips currently wanted pages without breaking prematurely
    let evictedClosed = 0;
    const fastSource = {
      image: async (_kind, i) => ({ page: i, close: () => { evictedClosed++; } }),
    };
    const pt2 = new PageTextures(fastSource, 20, renderer);
    pt2.want([0, 1, 2, 3, 4, 5, 6, 7]);
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(pt2.hi.size, 8);

    // Now want pages [0, 8, 9, 10, 11, 12] -> page 0 is still wanted, so LRU must skip 0 and evict 1, 2, 3!
    pt2.want([0, 8, 9, 10, 11, 12]);
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(pt2.hi.size, 10);
    assert.equal(pt2.hi.has(0), true);
    assert.equal(pt2.hi.has(1), false);
    assert.equal(pt2.hi.has(2), false);
    assert.equal(pt2.hi.has(3), false);
    assert.equal(evictedClosed, 3);
    pt2.dispose();
  } finally {
    if (prevDoc !== undefined) globalThis.document = prevDoc;
    else delete globalThis.document;
  }
});

test('InkPost.render restores scene state in finally even when renderer.render throws', async () => {
  const { InkPost } = await import('../src/stage/InkPost.js');

  const visObj = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
  const lineObj = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial());
  const scene = new THREE.Scene();
  const origBg = new THREE.Color(0xe9e1d3);
  const origFog = new THREE.Fog(0xe9e1d3, 7, 18);
  scene.background = origBg;
  scene.fog = origFog;
  scene.add(visObj, lineObj);

  const targets = [];
  const fake = {
    renderer: {
      setRenderTarget: (t) => targets.push(t),
      setClearColor: () => {},
      clear: () => {},
      render: () => { throw new Error('simulated GL error'); },
    },
    scene,
    camera: new THREE.PerspectiveCamera(),
    normalTarget: {},
    normalMat: new THREE.MeshNormalMaterial(),
    inkPass: { uniforms: { near: { value: 0 }, far: { value: 0 } } },
    composer: { render: () => {} },
  };

  assert.throws(() => InkPost.prototype.render.call(fake, 0.016), /simulated GL error/);
  assert.equal(scene.overrideMaterial, null);
  assert.equal(scene.background, origBg);
  assert.equal(scene.fog, origFog);
  assert.equal(lineObj.visible, true);
  assert.equal(visObj.visible, true);
  assert.equal(targets.at(-1), null);
});

test('Panel cancels pending unlock/seal timers on close and pageCrop guards division by zero', async () => {
  const prevDoc = globalThis.document;
  const prevLoc = globalThis.location;
  const prevLS = globalThis.localStorage;
  const prevCE = globalThis.CustomEvent;
  const prevDE = globalThis.dispatchEvent;

  const store = new Map();
  let stampedEvents = 0;

  class FakeEl {
    constructor(tag) {
      this.tagName = tag.toUpperCase();
      this.children = [];
      this.style = {};
      this.attrs = {};
      this.hidden = false;
      this.disabled = false;
      this._classList = new Set();
      this._innerHTML = '';
      this._listeners = {};
      this.offsetHeight = 100;
      const self = this;
      this.classList = {
        add: (...cs) => cs.forEach((c) => self._classList.add(c)),
        remove: (...cs) => cs.forEach((c) => self._classList.delete(c)),
        contains: (c) => self._classList.has(c),
        toggle: (c, force) => {
          const on = force === undefined ? !self._classList.has(c) : !!force;
          if (on) self._classList.add(c);
          else self._classList.delete(c);
          return on;
        },
      };
    }
    set className(v) { this._classList = new Set(String(v).split(/\s+/).filter(Boolean)); }
    get className() { return [...this._classList].join(' '); }
    set innerHTML(v) { this._innerHTML = String(v); }
    get innerHTML() { return this._innerHTML; }
    setAttribute(k, v) { this.attrs[k] = String(v); }
    addEventListener(k, fn) { (this._listeners[k] ||= []).push(fn); }
    append(...nodes) {
      for (const n of nodes) if (n && typeof n === 'object') this.children.push(n);
    }
    after() {}
    querySelector(sel) {
      if (sel === 'small') return new FakeEl('small');
      if (sel === 'span') return new FakeEl('span');
      if (sel === '.p-body') return new FakeEl('div');
      if (sel === 'a[target="_blank"]' || sel === ':scope > .board-ear, :scope > .board-tab' || sel === 'details[open]' || sel === 'tbody tr' || sel === 'table' || sel === 'canvas') return null;
      return null;
    }
    querySelectorAll(sel) {
      const r = this.querySelector(sel);
      return r ? [r] : [];
    }
  }

  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
  globalThis.location = { search: '' };
  globalThis.CustomEvent = function CustomEvent(t) { this.type = t; };
  globalThis.dispatchEvent = (e) => { if (e.type === 'stamp') stampedEvents++; };
  globalThis.document = {
    createElement: (tag) => new FakeEl(tag),
    createTextNode: (t) => ({ nodeType: 3, textContent: String(t) }),
  };

  try {
    const { Panel, pageCrop } = await import('../src/ui/Panel.js');

    // 1. pageCrop full-width (dw === 0) and explicit PH must not produce NaN%
    const crop = pageCrop({ base: '/b/', PW: 500, PH: 700, real: true }, 1, [0, 100, 500, 300]);
    assert.equal(crop.style.backgroundPosition.includes('NaN'), false);
    assert.equal(crop.style.backgroundSize, '100% auto');
    assert.equal(crop.style.backgroundPosition, '0% 20%');

    // 2. Panel.close cancels pending _sealT before stamp fires
    const host = new FakeEl('section');
    const panel = new Panel(host);
    const def = {
      id: 'panel-timer-test',
      fig: '图1',
      title: '测试实验',
      need: '做一次',
      predict: { q: '猜？', options: ['A', 'B'], answer: 0 },
      conclusion: { quote: '结论', src: '第1页' },
    };
    const api = panel.open(def, { pageLabel: '第1页', onClose: () => {}, closeText: '关闭' });
    api.unlock();
    panel._openFlap();
    assert.equal(panel.sealEl.classList.contains('on'), false);
    panel.close();

    // Wait longer than 950ms seal timeout
    await new Promise((r) => setTimeout(r, 1020));
    assert.equal(panel.sealEl.classList.contains('on'), false);
    assert.equal(stampedEvents, 0);
  } finally {
    if (prevDoc !== undefined) globalThis.document = prevDoc; else delete globalThis.document;
    if (prevLoc !== undefined) globalThis.location = prevLoc; else delete globalThis.location;
    if (prevLS !== undefined) globalThis.localStorage = prevLS; else delete globalThis.localStorage;
    if (prevCE !== undefined) globalThis.CustomEvent = prevCE; else delete globalThis.CustomEvent;
    if (prevDE !== undefined) globalThis.dispatchEvent = prevDE; else delete globalThis.dispatchEvent;
  }
});
