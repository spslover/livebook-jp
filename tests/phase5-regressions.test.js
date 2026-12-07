import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';

function makeMockCanvas() {
  const noop = () => {};
  const grad = { addColorStop: noop };
  const ctx = {
    clearRect: noop,
    fillRect: noop,
    strokeRect: noop,
    fillText: noop,
    strokeText: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    arc: noop,
    quadraticCurveTo: noop,
    bezierCurveTo: noop,
    fill: noop,
    stroke: noop,
    save: noop,
    restore: noop,
    translate: noop,
    rotate: noop,
    scale: noop,
    setTransform: noop,
    drawImage: noop,
    createRadialGradient: () => grad,
    createLinearGradient: () => grad,
    createPattern: () => ({}),
    measureText: (s) => ({ width: String(s || '').length * 8 }),
    getImageData: () => ({ data: new Uint8ClampedArray(16) }),
    putImageData: noop,
  };
  return {
    width: 64,
    height: 64,
    getContext: () => ctx,
  };
}

function makeFakeElement(tag = 'div', cls = '') {
  const noop = () => {};
  const classSet = new Set(String(cls).split(/\s+/).filter(Boolean));
  const styleData = { opacity: '', pointerEvents: '', transform: '', visibility: '' };
  const el = {
    tagName: tag.toUpperCase(),
    hidden: false,
    children: [],
    attrs: {},
    offsetWidth: 80,
    offsetHeight: 24,
    style: styleData,
    classList: {
      add: (...cs) => cs.forEach((c) => classSet.add(c)),
      remove: (...cs) => cs.forEach((c) => classSet.delete(c)),
      contains: (c) => classSet.has(c),
      toggle: (c, force) => {
        const on = force === undefined ? !classSet.has(c) : !!force;
        if (on) classSet.add(c);
        else classSet.delete(c);
        return on;
      },
    },
    set className(v) {
      classSet.clear();
      for (const c of String(v).split(/\s+/).filter(Boolean)) classSet.add(c);
    },
    get className() { return [...classSet].join(' '); },
    setAttribute(k, v) { el.attrs[k] = String(v); },
    addEventListener: noop,
    append(...nodes) { for (const n of nodes) if (n && typeof n === 'object') el.children.push(n); },
    appendChild(n) { el.children.push(n); return n; },
    after: noop,
    remove: noop,
    getBoundingClientRect: () => ({ right: 320 }),
    querySelector(sel) {
      if (sel === 'small') return makeFakeElement('small');
      if (sel === 'span') return makeFakeElement('span');
      if (sel === '.p-body') return makeFakeElement('div');
      return null;
    },
    querySelectorAll() { return []; },
  };
  return el;
}

test('shared singleton textures are marked userData.shared = true and survive ink.disposeTree()', async () => {
  const prevDoc = globalThis.document;
  const prevLoc = globalThis.location;
  const prevIH = globalThis.innerHeight;
  const prevDPR = globalThis.devicePixelRatio;
  globalThis.location = { search: '' };
  globalThis.innerHeight = 800;
  globalThis.devicePixelRatio = 1;
  globalThis.document = { createElement: () => makeMockCanvas() };
  try {
    const ink = await import('../src/live/ink.js');
    const { canvasTex } = await import('../src/lessons/kit/props.js');
    const { paperSheet } = await import('../src/lessons/kit/chemlesson.js');
    const { inviteRing } = await import('../src/lessons/kit/invite.js');
    const { smoke2 } = await import('../src/lessons/kit/chemfx.js');

    const transientTex = canvasTex(16, 16, () => {});
    const sharedTex = canvasTex(16, 16, () => {}, { shared: true });
    assert.notEqual(transientTex.userData?.shared, true);
    assert.equal(sharedTex.userData?.shared, true);

    const g = new THREE.Group();
    const sheet = paperSheet(g);
    inviteRing(g);
    const smk = smoke2({ max: 8 });
    g.add(smk.mesh);

    const textures = new Set();
    g.traverse((o) => {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (!m) continue;
        if (m.map) textures.add(m.map);
        if (m.uniforms?.map?.value) textures.add(m.uniforms.map.value);
      }
    });
    assert.equal(textures.has(sheet.material.map), true);
    assert.equal(textures.has(smk.mesh.material.uniforms.map.value), true);
    assert.equal(textures.size >= 3, true);

    let disposedCount = 0;
    for (const tex of textures) {
      assert.equal(tex.userData?.shared, true, 'expected shared singleton texture to have userData.shared === true');
      const orig = tex.dispose.bind(tex);
      tex.dispose = () => { disposedCount++; orig(); };
    }

    ink.disposeTree(g);
    assert.equal(disposedCount, 0, 'disposeTree() must not dispose cached singleton textures');

    // Verify additional cached textures in circuit.js, terrain.js, GeoWorld.js, WorldEarth.js
    for (const [rel, pattern] of [
      ['src/lessons/kit/circuit.js', /_plus\s*\|\|=\s*canvasTex\([\s\S]*?shared:\s*true/],
      ['src/lessons/kit/circuit.js', /_coil\s*\|\|=\s*canvasTex\([\s\S]*?shared:\s*true/],
      ['src/world/terrain.js', /tex\.userData\.shared\s*=\s*true/],
      ['src/world/geoShared.js', /MOON\.userData\.shared\s*=\s*true/],
      ['src/live/WorldEarth.js', /_glowTex\s*\|\|=\s*canvasTex\([\s\S]*?shared:\s*true/],
    ]) {
      const src = fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
      assert.match(src, pattern, `${rel} must mark cached texture with shared = true`);
    }
  } finally {
    if (prevDoc !== undefined) globalThis.document = prevDoc; else delete globalThis.document;
    if (prevLoc !== undefined) globalThis.location = prevLoc; else delete globalThis.location;
    if (prevIH !== undefined) globalThis.innerHeight = prevIH; else delete globalThis.innerHeight;
    if (prevDPR !== undefined) globalThis.devicePixelRatio = prevDPR; else delete globalThis.devicePixelRatio;
  }
});

test('tags.js fade() cooperates with updateTags() so hidden/behind-camera tags stay at opacity 0', async () => {
  const prevWin = globalThis.window;
  const prevDoc = globalThis.document;
  const prevMM = globalThis.matchMedia;
  const prevAdd = globalThis.addEventListener;
  const prevIW = globalThis.innerWidth;
  const prevIH = globalThis.innerHeight;
  const prevLoc = globalThis.location;

  const noop = () => {};
  const panelEl = makeFakeElement('aside', 'panel');
  const rootEl = makeFakeElement('html');
  rootEl.style.setProperty = noop;
  const bodyEl = makeFakeElement('body');

  globalThis.innerWidth = 1280;
  globalThis.innerHeight = 800;
  globalThis.location = { search: '' };
  globalThis.matchMedia = () => ({ matches: false });
  globalThis.addEventListener = noop;
  globalThis.window = { visualViewport: null, addEventListener: noop, dispatchEvent: noop };
  globalThis.document = {
    documentElement: rootEl,
    body: bodyEl,
    createElement: (t) => makeFakeElement(t),
    getElementById: (id) => (id === 'panel' ? panelEl : null),
  };

  let tg = null;
  try {
    const { tag, updateTags } = await import('../src/ui/tags.js');
    const cam = new THREE.PerspectiveCamera(45, 1.6, 0.1, 100);
    cam.position.set(0, 0, 5);
    cam.lookAt(0, 0, 0);
    cam.updateMatrixWorld();

    // Place behind camera first (v.z > 1)
    tg = tag('标签', 'pill').at(0, 0, 10);
    updateTags(cam);
    assert.equal(tg.el.style.opacity, '0');
    assert.equal(tg.el.style.pointerEvents, 'none');

    // Calling fade(1) while hidden must NOT reveal a ghost tag
    tg.fade(1);
    assert.equal(tg.el.style.opacity, '0');
    assert.equal(tg.el.style.pointerEvents, 'none');

    // Bring tag back in front of camera -> updateTags restores visibility with alpha=1 ('')
    tg.at(0, 0, 0);
    updateTags(cam);
    assert.equal(tg.el.style.opacity, '');
    assert.equal(tg.el.style.pointerEvents, '');

    // Partial fade while visible takes effect immediately and preserves pointerEvents
    tg.fade(0.4);
    assert.equal(tg.el.style.opacity, '0.4');
    assert.equal(tg.el.style.pointerEvents, '');

    // Zero fade while visible disables pointer events too
    tg.fade(0);
    assert.equal(tg.el.style.opacity, '0');
    assert.equal(tg.el.style.pointerEvents, 'none');

    // Hiding via show(false) + updateTags while _alpha is 1
    tg.fade(1);
    assert.equal(tg.el.style.opacity, '');
    tg.show(false);
    updateTags(cam);
    assert.equal(tg.el.style.opacity, '0');
    tg.fade(0.75);
    assert.equal(tg.el.style.opacity, '0');
  } finally {
    tg?.remove();
    if (prevWin !== undefined) globalThis.window = prevWin; else delete globalThis.window;
    if (prevDoc !== undefined) globalThis.document = prevDoc; else delete globalThis.document;
    if (prevMM !== undefined) globalThis.matchMedia = prevMM; else delete globalThis.matchMedia;
    if (prevAdd !== undefined) globalThis.addEventListener = prevAdd; else delete globalThis.addEventListener;
    if (prevIW !== undefined) globalThis.innerWidth = prevIW; else delete globalThis.innerWidth;
    if (prevIH !== undefined) globalThis.innerHeight = prevIH; else delete globalThis.innerHeight;
    if (prevLoc !== undefined) globalThis.location = prevLoc; else delete globalThis.location;
  }
});

test('bootBook.js avoids invalid :modal pseudo-class selector and queries dialog[open]', () => {
  const src = fs.readFileSync(path.join(process.cwd(), 'src/book/bootBook.js'), 'utf8');
  assert.equal(src.includes(':modal'), false);
  assert.equal(src.includes("querySelector('dialog[open]')"), true);
});

test('Panel.fold() and Panel.close() synchronize document.body.panel-folded class', async () => {
  const prevDoc = globalThis.document;
  const prevLoc = globalThis.location;
  const prevLS = globalThis.localStorage;
  const prevDE = globalThis.dispatchEvent;

  const store = new Map();
  const bodyEl = makeFakeElement('body');
  globalThis.location = { search: '' };
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
  globalThis.dispatchEvent = () => {};
  globalThis.document = {
    body: bodyEl,
    createElement: (t) => makeFakeElement(t),
    createTextNode: (t) => ({ nodeType: 3, textContent: String(t) }),
  };

  try {
    const { Panel } = await import('../src/ui/Panel.js');
    const host = makeFakeElement('aside', 'panel');
    const panel = new Panel(host);
    const def = {
      id: 'panel-fold-sync',
      fig: '图1',
      title: '折叠测试',
      predict: { q: '猜？', options: ['A', 'B'], answer: 0 },
      conclusion: { quote: '结论', src: '第1页' },
    };

    panel.open(def, { pageLabel: '第1页', onClose: () => {}, closeText: '关闭', foldable: true });
    assert.equal(bodyEl.classList.contains('panel-folded'), false);

    panel.fold(true);
    assert.equal(host.classList.contains('folded'), true);
    assert.equal(bodyEl.classList.contains('panel-folded'), true);

    panel.fold(false);
    assert.equal(host.classList.contains('folded'), false);
    assert.equal(bodyEl.classList.contains('panel-folded'), false);

    panel.fold(true);
    panel.close();
    assert.equal(host.classList.contains('folded'), false);
    assert.equal(bodyEl.classList.contains('panel-folded'), false);
  } finally {
    if (prevDoc !== undefined) globalThis.document = prevDoc; else delete globalThis.document;
    if (prevLoc !== undefined) globalThis.location = prevLoc; else delete globalThis.location;
    if (prevLS !== undefined) globalThis.localStorage = prevLS; else delete globalThis.localStorage;
    if (prevDE !== undefined) globalThis.dispatchEvent = prevDE; else delete globalThis.dispatchEvent;
  }
});

test('src CSS and scripts have zero :has() rules, full 100vh fallbacks, and -webkit-backdrop-filter prefixes', () => {
  const walk = (dir, out = []) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p, out);
      else if (p.endsWith('.js') || p.endsWith('.css')) out.push(p);
    }
    return out;
  };

  for (const file of walk(path.join(process.cwd(), 'src'))) {
    const text = fs.readFileSync(file, 'utf8');
    assert.equal(/:has\(/.test(text), false, `Found unsupported :has() selector in ${file}`);
  }

  const cssLines = fs.readFileSync(path.join(process.cwd(), 'src/style.css'), 'utf8').split(/\r?\n/);
  cssLines.forEach((line, idx) => {
    if (/\d+dvh\b/.test(line)) {
      const vhMatch = line.match(/calc\(100vh[^)]*\)/);
      const dvhMatch = line.match(/calc\(100dvh[^)]*\)/);
      assert.ok(vhMatch && dvhMatch, `style.css:${idx + 1} with 100dvh must include a 100vh fallback`);
      assert.ok(line.indexOf(vhMatch[0]) < line.indexOf(dvhMatch[0]), `style.css:${idx + 1} must place 100vh fallback before 100dvh`);
    }
    if (/(?:^|[\s;{])backdrop-filter\s*:/.test(line)) {
      assert.ok(/-webkit-backdrop-filter\s*:/.test(line), `style.css:${idx + 1} with backdrop-filter must also set -webkit-backdrop-filter`);
    }
  });
});
