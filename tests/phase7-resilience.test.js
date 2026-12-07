import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import module from 'node:module';
import * as THREE from 'three';

let registered = false;
function ensureVirtualHook() {
  if (registered) return;
  registered = true;
  if (typeof module.registerHooks === 'function') {
    module.registerHooks({
      resolve(specifier, ctx, next) {
        if (specifier === 'virtual:offline') return { shortCircuit: true, url: 'virtual://offline' };
        if (specifier === '../content/index.js') return { shortCircuit: true, url: 'virtual://content-index' };
        return next(specifier, ctx);
      },
      load(url, ctx, next) {
        if (url === 'virtual://offline') return { shortCircuit: true, format: 'module', source: 'export default null;' };
        if (url === 'virtual://content-index') {
          return { shortCircuit: true, format: 'module', source: 'export const OFFLINE = false; export const OFFLINE_DATA = null; export const fileUrl = (p) => p;' };
        }
        if (url.endsWith('.json')) {
          return { shortCircuit: true, format: 'module', source: `export default ${fs.readFileSync(new URL(url), 'utf8')};` };
        }
        return next(url, ctx);
      },
    });
  }
}

function withDomGlobals(fn) {
  const prevWin = globalThis.window;
  const prevDoc = globalThis.document;
  const prevMM = globalThis.matchMedia;
  const prevAdd = globalThis.addEventListener;
  const prevRem = globalThis.removeEventListener;
  const prevLoc = globalThis.location;
  const prevIW = globalThis.innerWidth;
  const prevIH = globalThis.innerHeight;
  const prevCIB = globalThis.createImageBitmap;

  const noop = () => {};
  const fakeBody = { classList: { add: noop, remove: noop, toggle: noop, contains: () => false }, append: noop, appendChild: noop };
  const fakeRoot = { classList: { add: noop, remove: noop, toggle: noop }, style: { setProperty: noop }, append: noop };

  globalThis.innerWidth = 1280;
  globalThis.innerHeight = 800;
  globalThis.location = { search: '', pathname: '/', hash: '', origin: 'https://test.example' };
  globalThis.matchMedia = () => ({ matches: false });
  globalThis.addEventListener = noop;
  globalThis.removeEventListener = noop;
  globalThis.window = { visualViewport: null, addEventListener: noop, dispatchEvent: noop };
  globalThis.document = {
    documentElement: fakeRoot,
    body: fakeBody,
    head: { append: noop },
    createElement: (tag) => {
      if (tag === 'canvas') {
        const ctx = { fillStyle: '', fillRect: noop, strokeStyle: '', lineWidth: 1, strokeRect: noop, setLineDash: noop, beginPath: noop, roundRect: noop, fill: noop, stroke: noop, fillText: noop };
        return { width: 128, height: 128, getContext: () => ctx, toBlob: (cb) => cb(new Blob(['img'], { type: 'image/jpeg' })) };
      }
      return { className: '', style: {}, classList: { add: noop, remove: noop, toggle: noop }, setAttribute: noop, addEventListener: noop, append: noop, remove: noop };
    },
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
  };
  globalThis.createImageBitmap = async () => ({ width: 100, height: 100, close: noop });

  return Promise.resolve().then(fn).finally(() => {
    if (prevWin !== undefined) globalThis.window = prevWin; else delete globalThis.window;
    if (prevDoc !== undefined) globalThis.document = prevDoc; else delete globalThis.document;
    if (prevMM !== undefined) globalThis.matchMedia = prevMM; else delete globalThis.matchMedia;
    if (prevAdd !== undefined) globalThis.addEventListener = prevAdd; else delete globalThis.addEventListener;
    if (prevRem !== undefined) globalThis.removeEventListener = prevRem; else delete globalThis.removeEventListener;
    if (prevLoc !== undefined) globalThis.location = prevLoc; else delete globalThis.location;
    if (prevIW !== undefined) globalThis.innerWidth = prevIW; else delete globalThis.innerWidth;
    if (prevIH !== undefined) globalThis.innerHeight = prevIH; else delete globalThis.innerHeight;
    if (prevCIB !== undefined) globalThis.createImageBitmap = prevCIB; else delete globalThis.createImageBitmap;
  });
}

test('LiveLayer.open() aborts cleanly when close() or finishClosing() is called while module load is pending', async () => {
  ensureVirtualHook();
  await withDomGlobals(async () => {
    const { LiveLayer } = await import('../src/live/LiveLayer.js');
    let resolveLoad;
    let createCalls = 0;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1.6, 0.1, 100);
    const stage = { scene, cssScene: new THREE.Scene(), camera, updaters: new Set(), shot: () => {}, fitDistance: () => 2 };
    const book = {
      PW: 500, PH: 700, W: 1.5, H: 2,
      sideOf: () => 'right',
      pageToWorld: () => new THREE.Vector3(),
      topHeight: () => 0.02,
    };
    const tex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    const textures = { hiRes: () => tex, get: () => tex };
    const hotspots = { enabled: true };
    const panel = { close: () => {}, home: { classList: { remove: () => {}, toggle: () => {} } } };
    const content = {
      lessons: {
        slow: {
          load: () => new Promise((res) => { resolveLoad = res; }),
        },
      },
    };

    const live = new LiveLayer({ stage, book, textures, hotspots, panel, content, onChange: () => {}, bookView: () => {} });
    const pendingOpen = live.open({ lesson: 'slow', page: 5, bbox: [10, 10, 100, 100] });

    assert.equal(live.opening, true);
    assert.equal(live.loadingId, 'slow');

    // User cancels / turns page before import finishes
    live.close();
    assert.equal(live.opening, false);
    assert.equal(live.loadingId, null);

    // Late resolution must not mount the cancelled lesson
    resolveLoad({
      default: {
        id: 'slow',
        fig: '图1',
        title: '延迟活页',
        create() {
          createCalls++;
          return { group: new THREE.Group(), size: { w: 0.2, d: 0.2, h: 0.2 } };
        },
      },
    });
    await pendingOpen;
    assert.equal(createCalls, 0);
    assert.equal(live.active, null);
    assert.equal(live.opening, false);
  });

  const bootSrc = fs.readFileSync(path.join(process.cwd(), 'src/book/bootBook.js'), 'utf8');
  assert.equal(bootSrc.includes('if (live.isOpen || live.opening) live.close();'), true);
});

test('PdfSource cleans up page on render error and rejects queued jobs immediately on dispose()', async () => {
  ensureVirtualHook();
  await withDomGlobals(async () => {
    const { PdfSource } = await import('../src/book/PageSource.js');

    let cleanupCount = 0;
    let getPageCalls = [];
    let releaseFirst;
    const firstRender = new Promise((res) => { releaseFirst = res; });
    let destroyed = 0;

    const fakePdf = {
      numPages: 5,
      destroy: async () => { destroyed++; },
      async getPage(n) {
        getPageCalls.push(n);
        if (n === 1) {
          return {
            getViewport: ({ scale }) => ({ width: 500 * scale, height: 700 * scale }),
            render: () => ({ promise: Promise.reject(new Error('render boom')) }),
            cleanup: () => { cleanupCount++; },
          };
        }
        return {
          getViewport: ({ scale }) => ({ width: 500 * scale, height: 700 * scale }),
          render: () => ({ promise: firstRender }),
          cleanup: () => { cleanupCount++; },
        };
      },
    };

    const src = new PdfSource('test-pdf', fakePdf);
    await assert.rejects(() => src._render(0, 2048), /render boom/);
    assert.equal(cleanupCount, 1, 'page.cleanup() must run in finally when render() rejects');

    // Queue page 2 (blocks on firstRender) and page 3 (waits in queue), then dispose()
    const p2 = src._render(1, 2048);
    const p3 = src._render(2, 2048);
    await new Promise((r) => setTimeout(r, 10));
    src.dispose();

    await assert.rejects(() => p3, /PdfSource disposed/);
    releaseFirst();
    await p2.catch(() => {});
    assert.equal(destroyed, 1);
    assert.deepEqual(getPageCalls, [1, 2], 'queued page 3 must never be fetched after dispose()');
    await assert.rejects(() => src._render(3, 480), /PdfSource disposed/);
  });
});

test('Feedback.js uses universal AbortController 45s timeout with AbortError fallback', () => {
  const src = fs.readFileSync(path.join(process.cwd(), 'src/ui/Feedback.js'), 'utf8');
  assert.equal(src.includes('AbortSignal.timeout'), false);
  assert.equal(src.includes('new AbortController()'), true);
  assert.equal(src.includes('clearTimeout(timeoutId)'), true);
  assert.match(src, /error\?\.name === 'AbortError'/);
});

test('Stage.js re-initializes InkPost & notifies observers on webglcontextrestored, and WorldEarth.js recovers plates/clouds', () => {
  const stageSrc = fs.readFileSync(path.join(process.cwd(), 'src/stage/Stage.js'), 'utf8');
  assert.equal(stageSrc.includes('this.onContextRestored = new Set()'), true);
  assert.equal(stageSrc.includes('this._initPost()'), true);
  assert.match(stageSrc, /webglcontextrestored[\s\S]*this\._initPost\(\)/);

  const earthSrc = fs.readFileSync(path.join(process.cwd(), 'src/live/WorldEarth.js'), 'utf8');
  assert.equal(earthSrc.includes('_cloudCache = new WeakMap()'), true);
  assert.match(earthSrc, /geo\.dispose\(\)/);
  assert.match(earthSrc, /onContextRestored\?\.add\(/);
  assert.match(earthSrc, /_platesPromise\s*=\s*null[\s\S]*rememberRuntimeError\(err,\s*'plates'\)/);
});

test('Home.js openOverview guards full-page thumb aspect division and cleans up via AbortSignal', () => {
  const homeSrc = fs.readFileSync(path.join(process.cwd(), 'src/home/Home.js'), 'utf8');
  assert.equal(homeSrc.includes('openOverview(books, manifests, subjects, pagesOk, ac.signal)'), true);
  assert.match(homeSrc, /dw > 1e-6 \? \(x0 \/ dw\) \* 100 : 0/);
  assert.match(homeSrc, /dh > 1e-6 \? \(y0 \/ dh\) \* 100 : 0/);
  assert.match(homeSrc, /signal\?\.addEventListener\('abort', dismiss, \{ once: true \}\)/);
});
