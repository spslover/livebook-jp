import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { EDITIONS } from '../src/content/editions.js';
import { getLang, setLang, applyDocLang } from '../src/i18n/i18n.js';
import {
  getLocal,
  setLocal,
  getSession,
  setSession,
  getSessionJson,
  takeSession,
  takeSessionJson,
} from '../src/ui/storage.js';

test('applyDocLang and setLang keep document.documentElement.lang synchronized', () => {
  const prevDoc = globalThis.document;
  const prevLang = getLang();
  const root = { lang: 'zh-CN' };
  globalThis.document = { documentElement: root };
  try {
    setLang('ja', { reload: false });
    assert.equal(root.lang, 'ja');

    setLang('en', { reload: false });
    assert.equal(root.lang, 'en');

    setLang('bi', { reload: false });
    assert.equal(root.lang, 'zh-CN');

    setLang('zh', { reload: false });
    assert.equal(root.lang, 'zh-CN');

    applyDocLang('ja');
    assert.equal(root.lang, 'ja');
  } finally {
    setLang(prevLang, { reload: false });
    if (prevDoc !== undefined) globalThis.document = prevDoc;
    else delete globalThis.document;
  }
});

test('storage helpers handle session pop/JSON and swallow SecurityError/QuotaExceededError', () => {
  const prevLS = globalThis.localStorage;
  const prevSS = globalThis.sessionStorage;

  const ssMap = new Map();
  globalThis.sessionStorage = {
    getItem: (k) => (ssMap.has(k) ? ssMap.get(k) : null),
    setItem: (k, v) => ssMap.set(k, String(v)),
    removeItem: (k) => ssMap.delete(k),
  };

  try {
    setSession('k1', 'v1');
    assert.equal(takeSession('k1'), 'v1');
    assert.equal(getSession('k1'), null);

    setSession('k2', JSON.stringify({ a: 42 }));
    assert.deepEqual(getSessionJson('k2'), { a: 42 });
    assert.deepEqual(takeSessionJson('k2'), { a: 42 });
    assert.equal(getSessionJson('k2', null), null);

    setSession('k3', '{bad-json');
    assert.deepEqual(takeSessionJson('k3', { ok: false }), { ok: false });
    assert.equal(ssMap.has('k3'), false);

    // Throwing storage simulation
    const boom = () => { throw new Error('SecurityError'); };
    globalThis.localStorage = { getItem: boom, setItem: boom, removeItem: boom };
    globalThis.sessionStorage = { getItem: boom, setItem: boom, removeItem: boom };
    assert.equal(getLocal('x', 'fb'), 'fb');
    assert.equal(setLocal('x', '1'), false);
    assert.equal(takeSession('x', 'fb'), 'fb');
    assert.deepEqual(takeSessionJson('x', { empty: true }), { empty: true });
  } finally {
    if (prevLS !== undefined) globalThis.localStorage = prevLS; else delete globalThis.localStorage;
    if (prevSS !== undefined) globalThis.sessionStorage = prevSS; else delete globalThis.sessionStorage;
  }
});

test('EDITIONS covers every book in books.json and matches manifests when present', () => {
  const books = JSON.parse(fs.readFileSync('src/content/books.json', 'utf8'));
  const ids = Object.keys(books);
  assert.equal(ids.length > 0, true);
  for (const id of ids) {
    const ed = EDITIONS[id];
    assert.ok(ed, `Missing EDITIONS entry for ${id}`);
    assert.equal(typeof ed.name, 'string');
    assert.equal(ed.name.length > 0, true);
    assert.equal(Number.isInteger(ed.pages) && ed.pages > 0, true, `Invalid pages for ${id}`);
    const manifestPath = `public/books/${id}/book.json`;
    if (fs.existsSync(manifestPath)) {
      const m = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      assert.equal(ed.pages, m.pageCount, `Page count mismatch for ${id}`);
    }
  }
});

test('index.html inline scripts sync document lang and localize __lbFail across zh/ja/en with safe detail text', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  const scripts = [...html.matchAll(/<script>\s*([\s\S]*?)\s*<\/script>/g)].map((m) => m[1]);
  assert.equal(scripts.length >= 2, true);

  for (const [savedLang, expectedDocLang, expectedReload] of [
    ['bi', 'zh-CN', '刷新再试'],
    ['ja', 'ja', '再読み込み'],
    ['en', 'en', 'Reload'],
  ]) {
    const loader = {
      className: '',
      querySelector: () => null,
      children: [],
      appendChild(el) { this.children.push(el); },
    };
    const makeNode = (tag) => ({
      tagName: tag.toUpperCase(),
      className: '',
      attrs: {},
      style: {},
      textContent: '',
      children: [],
      _html: '',
      setAttribute(k, v) { this.attrs[k] = String(v); },
      appendChild(c) { this.children.push(c); },
      set innerHTML(v) { this._html = String(v); },
      get innerHTML() { return this._html; },
      querySelector: () => ({}),
    });
    const doc = {
      documentElement: { lang: 'zh-CN', className: '', classList: { add() {}, remove() {} } },
      head: { appendChild() {} },
      body: { appendChild() {} },
      getElementById(id) { return id === 'loader' ? loader : null; },
      createElement: (tag) => makeNode(tag),
    };
    const win = {
      document: doc,
      localStorage: { getItem: (k) => (k === 'livebook.lang' ? savedLang : null) },
      sessionStorage: { getItem: () => null, removeItem() {} },
      location: { href: 'https://example.com/', search: '', hash: '', origin: 'https://example.com', protocol: 'https:' },
      navigator: { userAgent: 'Mozilla/5.0', platform: 'Win32', maxTouchPoints: 0 },
      innerWidth: 1280,
      innerHeight: 800,
      devicePixelRatio: 1,
      encodeURIComponent,
      setTimeout: () => 0,
      addEventListener() {},
      matchMedia: () => ({ matches: false }),
      getComputedStyle: () => ({}),
    };
    win.window = win;

    vm.runInNewContext(scripts[0] + '\n' + scripts[1], win);
    assert.equal(doc.documentElement.lang, expectedDocLang);

    const untrusted = '<img src=x onerror=alert(1)>';
    win.__lbFail('load', untrusted);
    assert.equal(loader.children.length, 1);
    const card = loader.children[0];
    assert.equal(card._html.includes(expectedReload), true);
    assert.equal(card._html.includes(untrusted), false);
    assert.equal(card.children[0].tagName, 'SMALL');
    assert.equal(card.children[0].textContent, untrusted);
  }
});
