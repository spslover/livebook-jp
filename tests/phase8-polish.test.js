import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import module from 'node:module';

let hooked = false;
function ensureHooks() {
  if (hooked) return;
  hooked = true;
  module.registerHooks({
    resolve(specifier, ctx, next) {
      if (specifier === '../content/index.js') return { shortCircuit: true, url: 'virtual://content-index-p8' };
      return next(specifier, ctx);
    },
    load(url, ctx, next) {
      if (url === 'virtual://content-index-p8') {
        return {
          shortCircuit: true,
          format: 'module',
          source: 'export function bookList() { return [{ id: "wuli-8s", title: "物理 八年级上册", subject: "物理" }]; } export function getBook() { return { title: "物理 八年级上册" }; }',
        };
      }
      return next(url, ctx);
    },
  });
}

function sliceBraceBlock(src, anchor) {
  const start = src.indexOf(anchor);
  assert.ok(start >= 0, `anchor not found: ${anchor}`);
  const open = src.indexOf('{', start);
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}' && --depth === 0) return src.slice(open, i + 1);
  }
  throw new Error(`unclosed block for ${anchor}`);
}

test('src/style.css precedes overflow: clip with overflow: hidden', () => {
  const lines = fs.readFileSync(path.join(process.cwd(), 'src/style.css'), 'utf8').split(/\r?\n/);
  lines.forEach((line, idx) => {
    if (/(?:^|[\s;{])overflow(?:-x|-y)?\s*:\s*clip\b/.test(line)) {
      const hiddenIdx = line.search(/(?:^|[\s;{])overflow(?:-x|-y)?\s*:\s*hidden\b/);
      const clipIdx = line.search(/(?:^|[\s;{])overflow(?:-x|-y)?\s*:\s*clip\b/);
      assert.ok(hiddenIdx >= 0 && hiddenIdx < clipIdx, `style.css:${idx + 1} must precede overflow: clip with overflow: hidden`);
    }
  });
});

test('offlinePack.js cancels in-flight fetch via AbortSignal on hide() or abort without retries', async () => {
  ensureHooks();
  const prevWin = globalThis.window;
  const prevDoc = globalThis.document;
  const prevFetch = globalThis.fetch;
  const prevAdd = globalThis.addEventListener;
  const prevRem = globalThis.removeEventListener;
  const prevIW = globalThis.innerWidth;
  const prevIH = globalThis.innerHeight;
  const prevLoc = globalThis.location;
  const prevIDB = globalThis.indexedDB;

  const noop = () => {};
  const makeEl = (tag) => {
    const el = {
      tagName: String(tag).toUpperCase(),
      hidden: false,
      disabled: false,
      children: [],
      attrs: {},
      offsetWidth: 320,
      style: { setProperty: noop },
      classList: { contains: () => false, add: noop, remove: noop, toggle: noop },
      setAttribute(k, v) { el.attrs[k] = String(v); },
      getBoundingClientRect: () => ({ left: 100, width: 80, top: 700 }),
      replaceChildren(...kids) { el.children = kids; },
      append(...kids) { el.children.push(...kids); },
      contains(node) {
        if (node === el) return true;
        return el.children.some((c) => c && typeof c === 'object' && c.contains?.(node));
      },
      remove: noop,
      get firstElementChild() { return el.children[0] || null; },
    };
    return el;
  };

  let createdTip = null;
  const fakeBody = makeEl('body');
  globalThis.innerWidth = 1280;
  globalThis.innerHeight = 800;
  globalThis.location = { search: '' };
  globalThis.indexedDB = undefined;
  globalThis.addEventListener = noop;
  globalThis.removeEventListener = noop;
  globalThis.window = { addEventListener: noop };
  globalThis.document = {
    body: fakeBody,
    createElement: (tag) => {
      const e = makeEl(tag);
      return e;
    },
  };

  let htmlFetchCalls = 0;
  let capturedSignal = null;
  let abortedObserved = false;

  globalThis.fetch = (url, init = {}) => {
    if (init.method === 'HEAD') return Promise.resolve({ ok: false, headers: { get: () => '' } });
    htmlFetchCalls++;
    capturedSignal = init.signal;
    return new Promise((_, reject) => {
      init.signal?.addEventListener('abort', () => {
        abortedObserved = true;
        const err = new Error('Aborted');
        err.name = 'AbortError';
        reject(err);
      }, { once: true });
    });
  };

  try {
    const { offlineButton } = await import('../src/home/offlinePack.js');
    const outerCtrl = new AbortController();
    const btn = offlineButton({ link: true, signal: outerCtrl.signal });
    createdTip = fakeBody.children.at(-1);

    await btn.onclick();
    // Wait for async serverZip & render() enablement
    await new Promise((r) => setTimeout(r, 40));

    // Click Download inside the rendered actions row
    const actionsRow = createdTip.children.find((c) => c?.className === 'imp-acts');
    const downloadBtn = actionsRow.children[0];
    assert.equal(downloadBtn.disabled, false);

    const dlPromise = downloadBtn.onclick();
    await new Promise((r) => setTimeout(r, 45));
    assert.ok(capturedSignal instanceof AbortSignal);
    assert.equal(htmlFetchCalls, 1);

    // Abort via closing/removing the tip controller
    outerCtrl.abort();
    await dlPromise;
    assert.equal(abortedObserved, true);
    assert.equal(htmlFetchCalls, 1, 'must not retry after AbortError');
  } finally {
    if (prevWin !== undefined) globalThis.window = prevWin; else delete globalThis.window;
    if (prevDoc !== undefined) globalThis.document = prevDoc; else delete globalThis.document;
    if (prevFetch !== undefined) globalThis.fetch = prevFetch; else delete globalThis.fetch;
    if (prevAdd !== undefined) globalThis.addEventListener = prevAdd; else delete globalThis.addEventListener;
    if (prevRem !== undefined) globalThis.removeEventListener = prevRem; else delete globalThis.removeEventListener;
    if (prevIW !== undefined) globalThis.innerWidth = prevIW; else delete globalThis.innerWidth;
    if (prevIH !== undefined) globalThis.innerHeight = prevIH; else delete globalThis.innerHeight;
    if (prevLoc !== undefined) globalThis.location = prevLoc; else delete globalThis.location;
    if (prevIDB !== undefined) globalThis.indexedDB = prevIDB; else delete globalThis.indexedDB;
  }
});

test('crudesalt.js clears active qaStir interval timers in dispose()', () => {
  const src = fs.readFileSync(path.join(process.cwd(), 'src/lessons/crudesalt.js'), 'utf8');
  assert.match(src, /stirTimers\.add\(iv\)/);
  assert.match(src, /for \(const iv of stirTimers\) clearInterval\(iv\)/);
});

test('WorldEarth.facing(), WorldEarth.update(), and GeoWorld.skyStep()/updater avoid per-frame Vector/Quaternion allocations', () => {
  const earthSrc = fs.readFileSync(path.join(process.cwd(), 'src/live/WorldEarth.js'), 'utf8');
  for (const sig of ['facing(n, camera)', 'update(dt, { camera, bookTop = 0, shadowK = 1 })']) {
    const body = sliceBraceBlock(earthSrc, sig);
    assert.equal(/new THREE\.(Vector|Quaternion)/.test(body), false, `Allocation found in WorldEarth.${sig}`);
    assert.equal(/\.clone\s*\(/.test(body), false, `.clone() found in WorldEarth.${sig}`);
  }

  const geoSrc = fs.readFileSync(path.join(process.cwd(), 'src/world/GeoWorld.js'), 'utf8');
  for (const sig of ['function skyStep(dt)', 'stage.updaters.add((dt) =>']) {
    const body = sliceBraceBlock(geoSrc, sig);
    assert.equal(/new THREE\.(Vector|Quaternion)/.test(body), false, `Allocation found in GeoWorld ${sig}`);
    assert.equal(/\.clone\s*\(/.test(body), false, `.clone() found in GeoWorld ${sig}`);
  }
});
