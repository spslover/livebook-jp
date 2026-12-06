import './polyfills.js';          // 先补上老浏览器缺的几个小函数（要在别的模块之前）
import { viewport } from './ui/viewport.js';
import * as THREE from 'three';
import { Stage } from './stage/Stage.js';
import { PageTextures } from './book/PageTextures.js';
import { createPageSource } from './book/PageSource.js';
import { mountImport } from './book/importPdf.js';
import { Book } from './book/Book.js';
import { Hotspots } from './book/Hotspots.js';
import { LiveLayer } from './live/LiveLayer.js';
import { World, worldBook } from './live/World.js';
import { Panel, stamps, h } from './ui/Panel.js';
import { updateTags } from './ui/tags.js';
import { getBook, bookList, bookHref, shelfHref, currentBookId, getManifest, fileUrl, OFFLINE } from './content/index.js';
import { bootHome } from './home/Home.js';
import { bookmark, rememberLast } from './home/progress.js';
import { bootGeoWorld } from './world/GeoWorld.js';
import { getLang, setLang, T, tHTML, registerDict, registerDictEn } from './i18n/i18n.js';
import UI_JA from './i18n/ui-ja.js';
import DATA from './i18n/data/all.js';
import UI_EN from './i18n/ui-en.js';
import DATA_EN from './i18n/data-en/all.js';

// 双语字典：活页/目录的译文批次在前，界面固定文字在后（优先）
for (const d of Object.values(DATA)) registerDict(d);
registerDict(UI_JA);
// 英文字典：同样的结构，注册到英文链（ui-en 最后注册优先）
for (const d of Object.values(DATA_EN)) registerDictEn(d);
registerDictEn(UI_EN);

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
if (document.readyState === 'loading') addEventListener('DOMContentLoaded', initLangUI);
else initLangUI();
import { helpButton, firstLesson, firstStamp } from './ui/tips.js';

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
  let t = 0; try { t = Number(sessionStorage.getItem('livebook.reload')) || 0; } catch { /* 隐私模式 */ }
  if (Date.now() - t < 30000) { window.__lbFail?.('load', e.payload?.message); return; }
  try { sessionStorage.setItem('livebook.reload', String(Date.now())); } catch { /* 隐私模式 */ }
  const id = window.__lb?.live?.loadingId;
  if (id) history.replaceState(null, '', `${location.pathname}${location.search}#live=${encodeURIComponent(id)}`);
  location.reload();
});
const BOOK_ID = currentBookId();

/**
 * 打开一本书。从书架上拿书进来时不重新加载页面：沿用同一个舞台（stage），书架那本书已经放大落在书桌上、镜头也已经就位；
 * 这边的书先藏着，封面贴图好了再露出来，然后调 handoff()——书架那边把自己那本收走。两本书一模一样大、同一个位置，看不出换过。
 */
const parsePage = (raw) => {
  if (raw == null || raw === '') return null;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 0 ? n : null;
};

async function bootBook(id, { stage = null, handoff = null } = {}) {
  const content = getBook(id);
  const manifest = await getManifest(content.id);
  $('#book-title').textContent = T(content.full);
  document.title = `${T('活页课本')} · ${T(content.full)}`;

  stage ||= new Stage($('#c'));
  const source = await createPageSource(content, manifest);
  const textures = new PageTextures(source, manifest.pageCount, stage.renderer);
  mountImport({ content, manifest, source });
  const book = new Book(stage, manifest, textures);
  if (handoff) book.group.visible = false;
  const hotspots = new Hotspots(stage, book, content.spots);
  const panel = new Panel($('#panel'));
  const live = new LiveLayer({ bookView: () => bookShot(), stage, book, textures, hotspots, panel, content, onChange: (open) => {
    updateUI();
    if (open) firstLesson(stage);          // 第一次打开活页：怎么转、放大、复位（纸条贴在右下角的视角按钮旁）
    const a = live.active;
    if (open && a && content.lessons[a.spot.lesson]) { const L = content.lessons[a.spot.lesson]; rememberLast({ book: content.id, page: a.spot.page, lesson: a.spot.lesson, title: L.title, where: `${content.full} · ${L.fig} · ${L.sec}` }); bookmark.set(content.id, a.spot.page); }
  } });
  stage.updaters.add(() => updateTags(stage.camera));
  // 高中地理：打开书，上方是这本书的地球主探索（src/live/World.js）
  const world = worldBook(content.id) ? new World({ stage, book, live, panel, content, manifest, textures, onBook: () => bookShot() }) : null;

  // ---------- 机位：合上时对准封面，翻开后对准整个跨页 ----------
  const bookShot = (instant = false, keepView = false) => {
    const c = book.current, W = book.W;
    const closedFront = c === 0, closedBack = c === book.leafCount;
    const cx = closedFront ? W / 2 : closedBack ? -W / 2 : 0;
    const w = closedFront || closedBack ? W * 1.25 : W * 2.04;
    const elev = THREE.MathUtils.degToRad(closedFront || closedBack ? 64 : 60);
    stage.shot({
      target: new THREE.Vector3(cx, 0, 0.06),
      dir: new THREE.Vector3(0, Math.sin(elev), Math.cos(elev)),
      dist: stage.fitDistance(w, book.H * 1.2, 1.04),
      instant, keepView,
    });
  };
  // 窗口大小变了（转屏、拖窗口）：没开实验就重新对准书；开着实验就按新的画面重新取景（正在凑近看时不打断）
  let rz = 0;
  stage.onResize = () => { if (!live.isOpen) return world && world.state !== 'book' ? world.reframe() : bookShot(); clearTimeout(rz); rz = setTimeout(() => live.reframe(), 250); };
  bookShot(true);

  // ---------- 加载：先要封面和前几页 ----------
  // 先要封面和前几页；一打开就要翻过去的（书签页、链接里指定的页），连同翻页动画里会露出来的那几张纸一起先加载——不然翻的时候露出白纸
  const q0 = new URLSearchParams(location.hash.slice(1));
  // 没有原书页（占位页）时，不停在封面：直接翻开一张活页（有书签就翻开书签那里或之后的第一张，没有就第一张）
  const spotsInOrder = [...content.spots].sort((a, b) => a.page - b.page);
  const autoSpot = source.kind === 'placeholder' && !world ? (spotsInOrder.find((x) => x.page >= (bookmark.get(content.id) ?? 0)) || spotsInOrder[0]) : null;          // 地理的地球主探索：打开就是地球目录，不自动翻开活页
  const qPage0 = parsePage(q0.get('p'));
  const startPage = q0.has('live') ? content.spots.find((x) => x.lesson === q0.get('live'))?.page : qPage0 != null ? qPage0 : autoSpot ? autoSpot.page : world ? 3 : bookmark.get(content.id);
  const firstPages = [...new Set([0, 1, 2, 3, 4, ...(startPage != null ? book.turnPages(book.leafForPage(startPage), 0) : [])])];
  if (startPage != null) textures.want(book.turnPages(book.leafForPage(startPage), 0).slice(-2));          // 目的地那个跨页的高清图也先要
  if (world && q0.get('via') === 'block') world.preloadBlock(q0.get('place'));          // 从地理世界切出一块地形进来：那块地形的高程和影像（浏览器里已经有了）先解开，和书页一起准备
  let started = false, snapHold = 0;
  textures.preload(firstPages, (p, firstReady) => {
    $('#loader').style.setProperty('--p', p);
    if (firstReady && !started) {
      started = true;
      for (const l of [book.leftTop, book.rightTop]) l.refresh();
      $('#loader').classList.add('done');
      snapHold = document.documentElement.classList.contains('snap') ? 0.34 : 0;          // 从地理世界点进来：那边最后一帧盖着，等它淡出完了再翻书、挪镜头（不然两本书错开，有重影）
      const hq = new URLSearchParams(location.hash.slice(1));
      const go = () => { window.__dropSnap?.(); if (handoff) { book.group.visible = true; handoff(); } handleHash(); };
      if (world && hq.get('via') === 'block') { snapHold = 0; world.prepareBlock(hq.get('live'), hq.get('place')).then(go, go); }          // 从地理世界切出一块地形进来：书先翻到那一页，那块地形摆在和那边最后一帧一样的地方，再揭开（只有四周从山换成课本）
      else go();
    }
  });
  stage.start();

  // ---------- 界面 ----------
  const pageLabel = (translated = true) => {
    const tr = translated ? T : (s) => s;
    const [l, r] = book.spread, off = manifest.pageOffset;
    const name = (i) => (i == null ? null : i === 0 ? tr('封面') : i === manifest.pageCount - 1 ? tr('封底') : i - off >= 1 ? `${tr('第 ')}${i - off}${tr(' 页')}` : tr('前言·目录'));
    if (book.current === 0) return tr('封面');
    if (book.current === book.leafCount) return tr('封底');
    const a = name(l), b = name(r);
    if (l != null && r != null && l - off >= 1) return `${tr('第 ')}${l - off}–${r - off}${tr(' 页')}`;
    return b || a;
  };
  const updateUI = () => {
    $('#page-label').textContent = pageLabel();
    $('#btn-prev').disabled = book.current === 0;
    $('#btn-next').disabled = book.current === book.leafCount;
    const ids = Object.keys(content.lessons);
    $('#stamp-count').textContent = `${ids.filter((id) => stamps.has(id)).length}/${ids.length}`;
  };
  let toShelf = false;
  let pendingLesson = null, pendingLessonTimer = 0;
  const clearPendingLesson = () => { pendingLesson = null; clearTimeout(pendingLessonTimer); pendingLessonTimer = 0; };
  addEventListener('stamp', updateUI);
  addEventListener('stamp', firstStamp);          // 第一次做完一张活页：在“反馈”旁提一句
  book.on((type) => {
    if (type === 'turned' || type === 'turncancel') { updateUI(); if (!world || world.state === 'book' || world.state === 'off') bookShot(false, book.current > 0 && book.current < book.leafCount); }          // 地球主探索时镜头由 World 安排
    if (type === 'turned' && book.current > 0) {
      const pg = book.spread[1] ?? book.spread[0];
      bookmark.set(content.id, pg);
      if (!live.isOpen) rememberLast({ book: content.id, page: pg, title: `${content.full} ${pageLabel(false)}`, where: '接着往下翻' });
    }
    if (type === 'turned' && pendingLesson && book.queued == null && !toShelf && book.sideOf(pendingLesson.page) != null) {
      const s = pendingLesson; clearPendingLesson();
      pendingLessonTimer = setTimeout(() => { pendingLessonTimer = 0; if (!toShelf && !book.busy) live.open(s); }, 350);
    }
  });
  updateUI();

  // 翻页按钮：活页刚点了“放回书里”、还在收的那一秒里点，也要翻得动（先把它收完）
  const turnPage = (dir) => { if (world?.busy) return; clearPendingLesson(); live.finishClosing(); if (live.isOpen) return; if (dir < 0) book.prev(); else book.next(); };
  $('#btn-prev').onclick = () => turnPage(-1);
  $('#btn-next').onclick = () => turnPage(1);

  // 翻到含有某页的跨页
  const gotoPage = (idx, then) => {
    clearPendingLesson();
    if (world) {          // 地球主探索：进活页走 World（上面不关、不重开，书跟着翻）；只翻页时先回到地球目录
      if (then) return world.enter(then.lesson);
      const go = () => book.turnTo(book.leafForPage(idx));
      if (world.state === 'topic') return world.toHub().then(go);
      return go();
    }
    if (live.isOpen) live.close();
    const target = book.leafForPage(idx);
    if (book.current === target && !book.busy) { if (then) live.open(then); return; }
    pendingLesson = then || null;
    book.turnTo(target);
  };

  // ---------- 顶栏“地球”：回到这本书的地球主探索（收起了就再叫出来） ----------
  const globeBtn = $('#btn-globe');
  if (globeBtn) { globeBtn.hidden = !world; globeBtn.onclick = () => { hideHint(); drawer.hidden = true; world?.wake(); }; }

  // ---------- 目录 / 这本书的活页 ----------
  const drawer = $('#drawer');
  let drawerKind = null;
  const closeDrawer = () => { drawer.hidden = true; drawerKind = null; };
  const openDrawer = (kind) => {
    drawerKind = kind;
    const body = $('#drawer-body');
    body.innerHTML = '';
    const off = manifest.pageOffset;
    if (kind === 'toc') {
      $('#drawer-title').textContent = T('目录');
      const livePages = new Map(content.spots.map((s) => [s.page, s]));
      manifest.chapters.forEach((ch, ci) => {
        const chPage = ch.page ?? ch.sections?.find((s) => s.page != null)?.page ?? null;
        body.append(h('div', { class: 'toc-ch', onclick: () => { if (chPage != null) gotoPage(chPage); closeDrawer(); } }, ch.title, h('span', {}, ch.page == null || ch.page - off < 1 ? '' : ch.page - off)));
        ch.sections.forEach((sec, k) => {
          const nextSec = ch.sections.slice(k + 1).find((s) => s.page != null)?.page;
          const nextChap = manifest.chapters.slice(ci + 1).find((c) => c.page != null)?.page;
          const end = nextSec ?? nextChap ?? manifest.pageCount;
          const hasLive = sec.page != null && [...livePages.keys()].some((p) => p >= sec.page && p < end);
          body.append(h('div', { class: 'toc-sec', onclick: () => { if (sec.page != null) gotoPage(sec.page); closeDrawer(); } },
            h('div', {}, sec.title, hasLive ? h('b', { class: 'live-dot' }, ' ✦') : null), h('span', {}, sec.page == null || sec.page - off < 1 ? '' : sec.page - off)));
        });
      });
    } else if (kind === 'shelf') {
      $('#drawer-title').textContent = T('书架');
      for (const b of bookList()) {
        const c = getBook(b.id);
        const done = Object.keys(c.lessons).filter((id) => stamps.has(id)).length;
        body.append(h('div', { class: `live-item ${b.id === content.id ? 'cur' : ''}`, onclick: () => { location.href = bookHref(b.id); } },
          h('div', { class: 'seal book' }, b.vol.replace('年级', '').replace('全一册', '全')),
          h('div', {}, h('h4', {}, b.full), h('p', {}, `活页 ${Object.keys(c.lessons).length} 张 · 已盖章 ${done}`))));
      }
    } else {
      $('#drawer-title').textContent = T('这本书的活页');
      const seen = new Set();
      for (const s of content.spots) {
        if (seen.has(s.lesson)) continue;
        seen.add(s.lesson);
        const info = content.lessons[s.lesson];
        const got = stamps.has(s.lesson);
        body.append(h('div', { class: 'live-item', onclick: () => { closeDrawer(); world ? world.enter(s.lesson) : gotoPage(s.page, s); } },
          h('div', { class: `seal ${got ? 'got' : ''}` }, got ? '已做' : '未做'),
          h('div', {}, h('h4', {}, info.title), h('p', {}, `${info.fig} · 第 ${s.page - off} 页 · ${info.sec}`))));
      }
      body.append(h('p', { class: 'note', style: 'padding: 12px 20px' }, '每张活页：先预测，再动手，最后掀开课本上的结论对照，盖一个章（观察、探究、测量或推理）。'));
    }
    drawer.hidden = false;
  };
  $('#btn-toc').onclick = () => (!drawer.hidden && drawerKind === 'toc' ? closeDrawer() : openDrawer('toc'));
  $('#btn-live').onclick = () => (!drawer.hidden && drawerKind === 'live' ? closeDrawer() : openDrawer('live'));
  // 回到书架：先合上书（开着活页就先收起），镜头回到合上的样子；把这一帧留给书架那边，换页面时先盖着，那边画好了再揭开——这本书接着从书桌上放回架上
  // 地理书回到地理世界（书圈里这本书转到正前方）：一样先合上书，那边接着这一帧把书升回书圈
  const toWorld = content.id.startsWith('dili-');
  if (toWorld) { $('#btn-shelf').textContent = T('‹ 地理世界'); $('#btn-shelf').title = T('回到地理世界：所有地理课本和那颗地球'); }
  $('#btn-shelf').onclick = () => {
    if (toShelf) return;
    toShelf = true;
    clearPendingLesson();
    closeDrawer(); hideHint();
    document.body.classList.add('shelf-leave');
    if (live.isOpen) live.close();
    world?.hide();          // 地球沉回书里，书再合上
    stage.calm = true;          // 不跟着鼠标晃：两边同一个画面
    const t0 = performance.now();
    const wait = () => {
      if (!live.isOpen && !book.busy && book.current !== 0) {
        book.turnTo(0);
        // 一边合书，镜头一边回到合上的样子（不等翻完再挪）
        stage.shot({ target: new THREE.Vector3(book.W / 2, 0, 0.06), dir: new THREE.Vector3(0, Math.sin(THREE.MathUtils.degToRad(64)), Math.cos(THREE.MathUtils.degToRad(64))), dist: stage.fitDistance(book.W * 1.25, book.H * 1.2, 1.04) });
      }
      const settled = !live.isOpen && !book.busy && book.current === 0 && !world?.busy && stage.settled(0.004, { parallax: true });
      if (!settled && performance.now() - t0 < 4000) { requestAnimationFrame(wait); return; }
      try {
        sessionStorage.setItem(toWorld ? 'livebook.worldFrom' : 'livebook.homeFrom', content.id);
        sessionStorage.setItem('livebook.snap', stage.snapshot());
      } catch { /* 隐私模式 / 存不下：照常换页面 */ }
      location.href = toWorld ? `${shelfHref()}?subject=dili&focus=${content.id}` : shelfHref();
    };
    requestAnimationFrame(wait);
  };
  drawer.querySelector('[data-close]').onclick = closeDrawer;

  // ---------- 指针：点/拖书页翻页，点发光的图打开实验 ----------
  const canvas = $('#c');
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const setNdc = (e) => ndc.set((e.clientX / viewport.width) * 2 - 1, -(e.clientY / viewport.height) * 2 + 1);
  let press = null, lastPointerType;

  const pagePixelWidth = () => {
    const a = new THREE.Vector3(0, 0, 0).project(stage.camera), b = new THREE.Vector3(book.W, 0, 0).project(stage.camera);
    return Math.max(80, Math.abs(b.x - a.x) * viewport.width / 2);
  };

  // 视角：左键拖空白处 = 旋转；右键拖 / Shift+拖 / 双指拖 = 平移；滚轮 / 捏合 = 缩放；双击空白 = 复位
  const touches = new Map();
  let pinch = null;
  const camPress = (e, mode) => { stage._interacting = true; return { cam: mode, lx: e.clientX, ly: e.clientY, moved: 0 }; };
  const zoomedBook = () => !live.isOpen && (!world || world.state === 'book' || world.state === 'off') && stage.user.zoom < 1 - 1e-6;
  const clampBookPan = () => {
    const { pan, zoom } = stage.user, target = stage.rig.target;
    // 把沿屏幕平面的位移投回书面，防止上下拖动时镜头离开书面高度。
    const normal = new THREE.Vector3().setFromMatrixColumn(stage.camera.matrixWorld, 2);
    if (normal.y > 0) pan.addScaledVector(normal, -pan.y / normal.y);
    pan.y = 0;
    const cropped = Math.max(0, 1 - zoom);
    const left = book.current === 0 ? 0 : -book.W;
    const right = book.current === book.leafCount ? 0 : book.W;
    pan.x = THREE.MathUtils.clamp(pan.x, (left - target.x) * cropped, (right - target.x) * cropped);
    pan.z = THREE.MathUtils.clamp(pan.z, (-book.H / 2 - target.z) * cropped, (book.H / 2 - target.z) * cropped);
  };
  const zoomView = (factor, anchor) => {
    const wasZoomed = zoomedBook();
    stage.zoomBy(factor, anchor);
    const isZoomed = zoomedBook();
    if (wasZoomed || isZoomed) clampBookPan();
    if (isZoomed !== wasZoomed) canvas.style.cursor = isZoomed ? 'grab' : '';
  };
  const panView = (dx, dy) => {
    stage.panBy(dx, dy);
    if (zoomedBook()) clampBookPan();
  };

  canvas.addEventListener('pointerdown', (e) => {
    setNdc(e);
    lastPointerType = e.pointerType;
    canvas.setPointerCapture(e.pointerId);
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch) return;
    if (touches.size === 2) {                       // 两根手指：捏合缩放 + 平移，取消正在进行的其他操作
      if (press?.dragging) book.endDrag(false);
      if (press?.world && live.isOpen) world.drag = null;
      if (press?.live) {
        const first = touches.values().next().value;
        const cancel = { type: 'pointercancel', pointerType: 'touch', clientX: first.x, clientY: first.y };
        setNdc(cancel);
        live.pointerUp(ndc, cancel);
      }
      const [p1, p2] = [...touches.values()];
      pinch = { lesson: live.isOpen && e.pointerType === 'touch', d: Math.hypot(p1.x - p2.x, p1.y - p2.y), mx: (p1.x + p2.x) / 2, my: (p1.y + p2.y) / 2 };
      press = null; stage._interacting = true;
      return;
    }
    if ((e.button === 2 || e.shiftKey) && !(live.isOpen && e.pointerType === 'touch')) { press = camPress(e, 'pan'); return; }
    if (world) { ray.setFromCamera(ndc, stage.camera); if (world.pointerDown(ray, e)) { press = { world: true }; return; } }          // 地球主探索：拖地球、点旗、点角上的地球回去
    if (live.isOpen) {
      if (live.pointerDown(ndc, e)) press = { live: true };
      else press = camPress(e, 'orbit');
      return;
    }
    if (book.busy) return;
    ray.setFromCamera(ndc, stage.camera);
    const spot = hotspots.pick(ray);
    if (zoomedBook()) {
      press = { ...camPress(e, 'pagePan'), spot };
      return;
    }
    if (spot) { press = { spot, x: e.clientX, y: e.clientY }; return; }
    const hits = ray.intersectObjects([book.rightTop.front, book.leftTop.back, book.stackR, book.stackL], false);
    if (!hits.length) { press = camPress(e, 'orbit'); return; }
    const onRight = hits[0].point.x > 0;
    press = { x: e.clientX, y: e.clientY, dir: onRight ? 1 : -1, dragging: false, t: performance.now(), lastX: e.clientX, v: 0 };
  });

  canvas.addEventListener('pointermove', (e) => {
    setNdc(e);
    if (touches.has(e.pointerId)) touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch) {
      if (touches.size !== 2) return;
      const [p1, p2] = [...touches.values()];
      const d = Math.hypot(p1.x - p2.x, p1.y - p2.y), mx = (p1.x + p2.x) / 2, my = (p1.y + p2.y) / 2;
      zoomView(pinch.d / Math.max(1, d), new THREE.Vector2((mx / viewport.width) * 2 - 1, -(my / viewport.height) * 2 + 1));
      panView(mx - pinch.mx, my - pinch.my);
      Object.assign(pinch, { d, mx, my });
      return;
    }
    if (live.isOpen && e.pointerType === 'touch' && !press) return;
    if (press?.cam) {
      const dx = e.clientX - press.lx, dy = e.clientY - press.ly;
      if (press.cam === 'pagePan' && !press.moved) {
        if (Math.hypot(dx, dy) < 6) return;
        hideHint();
      }
      press.lx = e.clientX; press.ly = e.clientY; press.moved += Math.abs(dx) + Math.abs(dy);
      if (press.cam === 'orbit') stage.orbit(dx, dy); else panView(dx, dy);
      canvas.style.cursor = 'grabbing';
      return;
    }
    if (press?.world) { ray.setFromCamera(ndc, stage.camera); world.pointerMove(ray, e); return; }
    if (world && !press && !(live.isOpen && e.pointerType === 'touch')) { ray.setFromCamera(ndc, stage.camera); if (world.pointerMove(ray, e)) { hotspots.setHover(null); return; } }
    if (live.isOpen) { live.pointerMove(ndc, e); return; }
    if (press && press.dir) {
      const dx = e.clientX - press.x, dy = e.clientY - press.y;
      // 在书页上竖着拖：当作转动视角（横着拖才是翻页）
      if (!press.dragging && Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx) * 1.3) { press = camPress(e, 'orbit'); return; }
      if (!press.dragging && Math.abs(dx) > 8 && Math.sign(-dx) === press.dir) {
        press.dragging = book.beginDrag(press.dir);
        hideHint();
      }
      if (press.dragging) {
        const now = performance.now();
        press.v = (e.clientX - press.lastX) / Math.max(1, now - press.t);
        press.t = now; press.lastX = e.clientX;
        book.dragTo((-dx * press.dir) / (pagePixelWidth() * 1.7));
      }
      return;
    }
    if (!book.busy) {
      ray.setFromCamera(ndc, stage.camera);
      const spot = hotspots.pick(ray);
      hotspots.setHover(spot);
      canvas.style.cursor = spot && !zoomedBook() ? 'pointer' : 'grab';
    }
  });

  const release = (e) => {
    setNdc(e);
    touches.delete(e.pointerId);
    if (pinch) { if (touches.size < (pinch.lesson ? 1 : 2)) { pinch = null; stage._interacting = false; } press = null; return; }
    const p = press; press = null;
    if (p?.world) { world.pointerUp(); return; }
    if (p?.cam) {
      stage._interacting = false;
      canvas.style.cursor = zoomedBook() ? 'grab' : '';
      // 凑近观察时，点空白处返回；拖动空白处仍然可以绕着器材看。
      if (e.type === 'pointerup' && p.cam === 'orbit' && p.moved < 5 && live.isOpen) live.exitLook();
      updateViewCtl();
      if (p.cam !== 'pagePan' || p.moved || e.type !== 'pointerup') return;
    }
    if (live.isOpen) { if (p?.live || e.pointerType !== 'touch') live.pointerUp(ndc, e); return; }
    if (!p) return;
    if (p.spot) { hideHint(); world ? world.enter(p.spot.lesson) : live.open(p.spot); return; }
    if (p.dragging) {
      const prog = book.anim?.p ?? 0;
      const flick = -p.v * p.dir > 0.5;
      book.endDrag(prog > 0.33 || flick);
    } else if (p.dir) {
      hideHint();
      p.dir > 0 ? book.next() : book.prev();
    }
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const k = e.ctrlKey ? 0.012 : 0.0016;       // 触控板捏合时 ctrlKey 为真，步子要大一些
    zoomView(Math.exp(e.deltaY * k), new THREE.Vector2((e.clientX / viewport.width) * 2 - 1, -(e.clientY / viewport.height) * 2 + 1));
    updateViewCtl();
  }, { passive: false });
  canvas.addEventListener('dblclick', () => {
    if (live.isOpen && lastPointerType === 'touch') return;
    stage.resetView(); updateViewCtl();
  });

  // 右下角的视角按钮
  const viewctl = h('div', { id: 'viewctl' },
    h('button', { class: 'zoom-in', title: '放大（滚轮 / 双指捏合）', onclick: () => { zoomView(0.8); updateViewCtl(); } }, '＋'),
    h('button', { class: 'zoom-out', title: '缩小', onclick: () => { zoomView(1.25); updateViewCtl(); } }, '－'),
    h('button', { class: 'reset', title: '复位视角（双击空白处）', onclick: () => { stage.resetView(); updateViewCtl(); } }, '⟲'),
    helpButton());          // “?”：怎么用（一张操作说明卡）
  document.body.append(viewctl);
  let vcTimer = 0;
  function updateViewCtl() {
    viewctl.classList.toggle('changed', stage.viewChanged);
    clearTimeout(vcTimer);
    vcTimer = setTimeout(() => viewctl.classList.toggle('changed', stage.viewChanged), 30);
  }
  stage.updaters.add(() => { if (stage._interacting) viewctl.classList.toggle('changed', stage.viewChanged); });

  addEventListener('keydown', (e) => {
    if (document.querySelector('dialog:modal') || e.target.closest?.('input, textarea, select, [contenteditable]')) return;
    if (e.key === 'Escape') {
      const cz = document.querySelector('.chart-zoom');
      if (cz) { cz.click(); return; }
      if (world && world.state === 'topic') world.toHub(); else if (live.isOpen) live.close(); else closeDrawer();
    }
    if (live.isOpen || world?.busy) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') { e.preventDefault(); book.next(); hideHint(); }
    if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); book.prev(); }
    if (e.key === 't' || e.key === 'T') (!drawer.hidden && drawerKind === 'toc' ? closeDrawer() : openDrawer('toc'));
  });

  let hintTimer = setTimeout(hideHint, 14000);
  function hideHint() { clearTimeout(hintTimer); $('#hint').classList.add('gone'); }

  // ---------- 深链接：#p=23 翻到 PDF 第 23 页，#live=lever 直接打开实验 ----------
  function handleHash() {
    const q = new URLSearchParams(location.hash.slice(1));
    if (snapHold && !(world && q.get('live'))) { const t = snapHold; snapHold = 0; setTimeout(handleHash, t * 1000); return; }          // 上一页最后一帧还盖着：淡出完了再翻书（地球主探索的活页自己等，先把角上的地球摆好）
    if (world) {          // 地球主探索：#live=front 直接进那张活页；别的都从地球目录开始
      hideHint();
      const id = q.get('live');
      if (id && content.lessons[id]) { const pn = q.has('place') ? world.items?.find((x) => x.id === id)?.anchor.pins?.find((x) => x.place === q.get('place') || x.name === q.get('place')) : null; const hold = snapHold; snapHold = 0; return world.enter(id, { quick: true, pn, hold }); }          // &place=cb：从地理世界的哪一面旗进来
      const pg = parsePage(q.get('p'));
      if (pg != null) { return world.state === 'off' ? world.start().then(() => book.turnTo(book.leafForPage(pg))) : book.turnTo(book.leafForPage(pg)); }
      return world.start();
    }
    if (!q.has('live') && !q.has('p')) {      // 没指定：翻到上次的书签页（没有原书页时直接翻开活页）
      if (autoSpot) { hideHint(); setTimeout(() => gotoPage(autoSpot.page, autoSpot), 420); return; }
      const bm = bookmark.get(content.id);
      if (bm) { hideHint(); setTimeout(() => gotoPage(bm), 420); }
      return;
    }
    if (q.has('live')) {
      const s = content.spots.find((x) => x.lesson === q.get('live'));
      if (s) { hideHint(); return gotoPage(s.page, s); }
    }
    const pg = parsePage(q.get('p'));
    if (pg != null) { hideHint(); gotoPage(pg); }
  }
  addEventListener('hashchange', handleHash);

  window.__lb = { stage, book, live, hotspots, textures, world };
}

let lastPath = location.pathname + location.search;
// 从书架拿书进来以后（地址栏已经切到教材路径），按浏览器的“后退”：回到书架（重新加载）
addEventListener('popstate', () => { if (location.pathname + location.search !== lastPath) location.reload(); });


// ?subject=dili：地理世界（一颗地球，所有地理课本围成一圈在它下面；src/world/GeoWorld.js）
const start = params.get('subject') === 'dili' ? bootGeoWorld(new Stage($('#c')), { focus: params.get('focus') }) : BOOK_ID ? bootBook(BOOK_ID) : (() => {
  const stage = new Stage($('#c'));
  return bootHome(stage, {
    enterBook: (id, handoff) => { lastPath = location.pathname + location.search; return bootBook(id, { stage, handoff }); },
    enterWorld: (focus, opts) => { lastPath = location.pathname + location.search; return bootGeoWorld(stage, { focus, ...opts }); },
  });
})();
start.catch((err) => {
  console.error(err);
  if (window.__lbFail) window.__lbFail(null, err?.message || String(err));          // 打不开时的说明卡（index.html）
  else $('.loader-msg').textContent = T('加载失败：') + err.message;
});
