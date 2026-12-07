import './polyfills.js';          // 先补上老浏览器缺的几个小函数（要在别的模块之前）
import * as THREE from 'three';
import { Stage } from './stage/Stage.js';
import { currentBookId, fileUrl, OFFLINE } from './content/index.js';
import { getLang, setLang, T, tHTML } from './i18n/i18n.js';
import { loadBaseDict, loadGeoWorldDict } from './i18n/loader.js';
import { getSession, setSession } from './ui/storage.js';

const baseDictReady = loadBaseDict();

// 语言切换器（右上角）：存偏好后刷新，整页按新语言重画
function initLangUI() {
  const seg = document.getElementById('lang-seg');
  if (seg) {
    for (const b of seg.querySelectorAll('button')) {
      b.setAttribute('aria-pressed', String(getLang() === b.dataset.lang));
      b.addEventListener('click', () => setLang(b.dataset.lang));
    }
  }
  const hint = document.getElementById('hint');
  if (hint) hint.innerHTML = tHTML(hint.textContent.trim());
  const copy = document.getElementById('copy');
  if (copy) copy.innerHTML = tHTML(copy.textContent.trim());
  const cjk = (t) => /[一-鿿]/.test(t);
  const walk = (el) => {
    for (const n of [...el.childNodes]) {
      if (n.nodeType === 3) { if (cjk(n.textContent)) n.textContent = T(n.textContent); }
      else if (n.nodeType === 1 && n.id !== 'stamp-count') walk(n);
    }
  };
  for (const sel of ['#hud-top .brand', '#btn-shelf', '#btn-globe', '#btn-toc', '#btn-live', '#loader .loader-title', '#loader .loader-msg', '#drawer-title']) {
    const el = document.querySelector(sel);
    if (el) walk(el);
  }
  for (const sel of ['#btn-shelf', '#btn-globe', '#btn-toc', '#btn-live', '#btn-prev', '#btn-next']) {
    const el = document.querySelector(sel);
    if (!el) continue;
    for (const attr of ['title', 'aria-label']) {
      const val = el.getAttribute(attr);
      if (val && cjk(val)) el.setAttribute(attr, T(val));
    }
  }
}
const domReady = document.readyState === 'loading'
  ? new Promise((r) => addEventListener('DOMContentLoaded', r, { once: true }))
  : Promise.resolve();
Promise.all([domReady, baseDictReady]).then(initLangUI);

const $ = (s) => document.querySelector(s);

const params = new URLSearchParams(location.search);

if (OFFLINE) {
  // 有活页会直接用 TextureLoader 读取开发环境的教材页图。离线包没带的页图用空数据触发活页已有的回退。
  THREE.DefaultLoadingManager.setURLModifier((url) => {
    const local = fileUrl(url);
    return local === url && /^\/books\/[^/]+\/(?:hi|mid|lo)\/\d+\.jpg$/.test(url) ? 'data:,' : local;
  });
}

// 网站更新以后，开着的旧页面再去拿旧文件（活页的代码等）会拿不到：服务器上已经换成新的，回来的是网页，点了活页没反应。
// 自动刷新一次拿新的；正在打开的那张活页记进地址，刷新完直接打开。半分钟内刷过还不行（多半是断网），就不再刷，说一声
addEventListener('vite:preloadError', (e) => {
  e.preventDefault();
  const t = Number(getSession('livebook.reload')) || 0;
  if (Date.now() - t < 30000) { window.__lbFail?.('load', e.payload?.message); return; }
  setSession('livebook.reload', String(Date.now()));
  const id = window.__lb?.live?.loadingId;
  if (id) history.replaceState(null, '', `${location.pathname}${location.search}#live=${encodeURIComponent(id)}`);
  location.reload();
});
const BOOK_ID = currentBookId();

let lastPath = location.pathname + location.search;
// 从书架拿书进来以后（地址栏已经切到教材路径），按浏览器的“后退”：回到书架（重新加载）
addEventListener('popstate', () => { if (location.pathname + location.search !== lastPath) location.reload(); });

const openBook = (id, opts) => import('./book/bootBook.js').then(({ bootBook }) => bootBook(id, opts));
const openGeoWorld = (stage, opts) => Promise.all([loadGeoWorldDict(), import('./world/GeoWorld.js')])
  .then(([, { bootGeoWorld }]) => bootGeoWorld(stage, opts));

// ?subject=dili：地理世界（一颗地球，所有地理课本围成一圈在它下面；src/world/GeoWorld.js）
const start = params.get('subject') === 'dili'
  ? openGeoWorld(new Stage($('#c')), { focus: params.get('focus') })
  : BOOK_ID
    ? openBook(BOOK_ID)
    : (() => {
      const stage = new Stage($('#c'));
      return Promise.all([baseDictReady, import('./home/Home.js')]).then(([, { bootHome }]) => bootHome(stage, {
        enterBook: (id, handoff) => { lastPath = location.pathname + location.search; return openBook(id, { stage, handoff }); },
        enterWorld: (focus, opts) => { lastPath = location.pathname + location.search; return openGeoWorld(stage, { focus, ...opts }); },
      }));
    })();
start.catch((err) => {
  console.error(err);
  if (window.__lbFail) window.__lbFail(null, err?.message || String(err));          // 打不开时的说明卡（index.html）
  else $('.loader-msg').textContent = T('加载失败：') + err.message;
});
