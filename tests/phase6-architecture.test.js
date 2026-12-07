import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('Home.js does not statically import GeoWorld.js or WorldEarth.js and geoMath helpers work', async () => {
  const homeSrc = fs.readFileSync(path.join(process.cwd(), 'src/home/Home.js'), 'utf8');
  assert.equal(/from\s+['"][^'"]*GeoWorld\.js['"]/.test(homeSrc), false);
  assert.equal(/from\s+['"][^'"]*WorldEarth\.js['"]/.test(homeSrc), false);
  assert.equal(/from\s+['"][^'"]*geoShared\.js['"]/.test(homeSrc), true);

  const { subsolar, earthCircle, WORLD_SETTLE } = await import('../src/world/geoMath.js');
  assert.equal(WORLD_SETTLE, 14);
  const sol = subsolar(new Date('2026-06-21T12:00:00Z'));
  assert.ok(sol.lat > 22 && sol.lat < 24.5, `unexpected summer solstice lat: ${sol.lat}`);

  const c = earthCircle(1280, 800);
  assert.ok(Number.isFinite(c.cx) && Number.isFinite(c.cy) && Number.isFinite(c.r) && c.r > 0);
});

test('World.js removes unused worldBook export', () => {
  const worldSrc = fs.readFileSync(path.join(process.cwd(), 'src/live/World.js'), 'utf8');
  assert.equal(worldSrc.includes('worldBook'), false);
});

test('Panel.h() enforces rel="noopener noreferrer" on target="_blank" links', async () => {
  const prevDoc = globalThis.document;
  const prevLoc = globalThis.location;
  globalThis.location = { search: '' };

  function makeEl(tag) {
    const el = {
      tagName: tag.toUpperCase(),
      attrs: {},
      children: [],
      classList: { add() {}, remove() {}, contains: () => false, toggle: () => false },
      setAttribute(k, v) { el.attrs[k] = String(v); },
      addEventListener() {},
      append(...nodes) { el.children.push(...nodes); },
      querySelectorAll() { return []; },
    };
    return el;
  }

  globalThis.document = {
    createElement: (tag) => makeEl(tag),
    createTextNode: (t) => ({ nodeType: 3, textContent: String(t) }),
  };

  try {
    const { h } = await import('../src/ui/Panel.js');
    const a1 = h('a', { href: 'https://example.com', target: '_blank' }, 'ext');
    const rel1 = new Set(a1.attrs.rel.split(/\s+/));
    assert.equal(rel1.has('noopener') && rel1.has('noreferrer'), true);

    const a2 = h('a', { href: 'https://example.com', target: '_blank', rel: 'external' }, 'ext2');
    const rel2 = new Set(a2.attrs.rel.split(/\s+/));
    assert.equal(rel2.has('external') && rel2.has('noopener') && rel2.has('noreferrer'), true);
  } finally {
    if (prevDoc !== undefined) globalThis.document = prevDoc; else delete globalThis.document;
    if (prevLoc !== undefined) globalThis.location = prevLoc; else delete globalThis.location;
  }
});

test('public/_headers covers SPA book routes, /release.json, and security headers', () => {
  const hdr = fs.readFileSync(path.join(process.cwd(), 'public/_headers'), 'utf8');
  for (const route of ['/physics/*', '/chemistry/*', '/geography/*', '/math/*', '/release.json']) {
    assert.match(
      hdr,
      new RegExp(`${route.replace('*', '\\*')}\\r?\\n\\s+Cache-Control:\\s*public,\\s*max-age=0,\\s*must-revalidate`),
    );
  }
  assert.match(hdr, /X-Content-Type-Options:\s*nosniff/);
  assert.match(hdr, /Referrer-Policy:\s*strict-origin-when-cross-origin/);
  assert.match(hdr, /X-Frame-Options:\s*SAMEORIGIN/);
  assert.match(hdr, /Permissions-Policy:\s*camera=\(\),\s*microphone=\(\),\s*geolocation=\(\)/);
});

test('tools/deploy.sh runs npm test and npm run check:i18n before build/deploy', () => {
  const deploySrc = fs.readFileSync(path.join(process.cwd(), 'tools/deploy.sh'), 'utf8');
  assert.match(deploySrc, /step\s+\S+\s+npm test/);
  assert.match(deploySrc, /step\s+\S+\s+npm run check:i18n/);
});
