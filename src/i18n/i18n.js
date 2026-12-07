// 多语层：语言状态（zh 中文 / bi 中日对照 / ja 日本語 / en English）+ 字典查找。
// 字典按"完整中文字符串"精确匹配（活页和界面里的静态文本都走这里）；
// ${} 拼出来的动态文本用"碎片"替换兜底（把模板静态块的译名拼回去），拼不齐的部分保留中文。
// 日文链（中日对照、日文模式）和英文链（英文模式）各一套字典，互不干扰。
// 切换语言 = 存偏好 + 刷新页面：所有渲染都在打开时读语言，不留半新半旧的状态。
import { getLocal, setLocal } from '../ui/storage.js';

const KEY = 'livebook.lang';
const LANGS = ['zh', 'bi', 'ja', 'en'];

let lang = 'bi';
const savedLang = getLocal(KEY);
if (LANGS.includes(savedLang)) lang = savedLang;

export function applyDocLang(l = lang) {
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.lang = l === 'ja' ? 'ja' : l === 'en' ? 'en' : 'zh-CN';
  }
}
applyDocLang(lang);

const exact = new Map();     // 中文字符串 → 日文
const values = new Set();    // 全部日文译文：tja 幂等用（T() 的结果再进 tNode 时不许二次替换）
const pinned = new Set();    // priority 注册的 key：后续懒加载批次不得覆盖（如 ui-ja）
let frags = null;            // [中文碎片]，长的优先；懒构建（所有字典注册完才用）
let fragIdx = null;          // 2-gram 首字前缀倒排索引：Map<2-gram, number[]>
const cache = new Map();     // tja 结果缓存，动态文本每帧都来查

const exactEn = new Map();   // 中文字符串 → 英文
const valuesEn = new Set();  // 全部英文译文：ten 幂等用
const pinnedEn = new Set();  // priority 注册的 key：后续懒加载批次不得覆盖（如 ui-en）
let fragsEn = null;
let fragIdxEn = null;
const cacheEn = new Map();

function charN(s) { return (s.match(/[\u4e00-\u9fff\u3000-\u30ff\uff00-\uffef]/g) || []).length; }

/** 注册一本日文字典（priority=true 如 ui-ja 永久锁定优先级，不被后续懒加载批次覆盖） */
export function registerDict(dict, { priority = false } = {}) {
  for (const [k, v] of Object.entries(dict || {})) {
    if (typeof v !== 'string' || !v || v === k) continue;
    if (!priority && pinned.has(k)) continue;
    if (priority) pinned.add(k);
    exact.set(k, v);
    values.add(v);
  }
  frags = null; fragIdx = null; cache.clear();
}

/** 注册一本英文字典（priority=true 如 ui-en 永久锁定优先级）。允许空译文：' 页' 这类结构性碎片要删掉 */
export function registerDictEn(dict, { priority = false } = {}) {
  for (const [k, v] of Object.entries(dict || {})) {
    if (typeof v !== 'string' || v === k) continue;
    if (!priority && pinnedEn.has(k)) continue;
    if (priority) pinnedEn.add(k);
    exactEn.set(k, v);
    if (v) valuesEn.add(v);
  }
  fragsEn = null; fragIdxEn = null; cacheEn.clear();
}

const BAD_FRAG = /\$\{|^\s*:\s*['"`]/;

function buildFragIndex(map) {
  const list = [...map.keys()]
    .filter((z) => charN(z) >= 2 && !BAD_FRAG.test(z))
    .sort((a, b) => b.length - a.length);
  const idx = new Map();
  for (let i = 0; i < list.length; i++) {
    const gram = list[i].slice(0, 2);
    let bucket = idx.get(gram);
    if (!bucket) { bucket = []; idx.set(gram, bucket); }
    bucket.push(i);
  }
  return { list, idx };
}

function replaceFrags(s, list, idx, map) {
  if (s.length < 2) return s;
  const hits = new Set();
  for (let i = 0; i <= s.length - 2; i++) {
    const bucket = idx.get(s.slice(i, i + 2));
    if (bucket) for (let j = 0; j < bucket.length; j++) hits.add(bucket[j]);
  }
  if (!hits.size) return s;
  const order = [...hits].sort((a, b) => a - b);
  let out = s;
  for (let i = 0; i < order.length; i++) {
    const z = list[order[i]];
    if (out.indexOf(z) >= 0) out = out.split(z).join(map.get(z));
  }
  return out;
}

/** 中文 → 日文：先精确匹配，匹配不到就按 2-gram 索引碎片替换（动态拼出来的文本） */
export function tja(s) {
  if (typeof s !== 'string' || !s) return s;
  const hit = exact.get(s);
  if (hit !== undefined) return hit;
  if (values.has(s)) return s;          // 已经是译文（T() 的结果又进了 h()/tNode）：原样返回，防止二次替换
  if (cache.has(s)) return cache.get(s);
  if (!frags) ({ list: frags, idx: fragIdx } = buildFragIndex(exact));
  const out = replaceFrags(s, frags, fragIdx, exact);
  if (cache.size > 20000) cache.clear();
  cache.set(s, out);
  return out;
}

/** 中文 → 英文：同 tja 的三步（精确 → 幂等 → 2-gram 索引碎片） */
export function ten(s) {
  if (typeof s !== 'string' || !s) return s;
  const hit = exactEn.get(s);
  if (hit !== undefined) return hit;
  if (valuesEn.has(s)) return s;
  if (cacheEn.has(s)) return cacheEn.get(s);
  if (!fragsEn) ({ list: fragsEn, idx: fragIdxEn } = buildFragIndex(exactEn));
  const out = replaceFrags(s, fragsEn, fragIdxEn, exactEn);
  if (cacheEn.size > 20000) cacheEn.clear();
  cacheEn.set(s, out);
  return out;
}

export function getLang() { return lang; }
export function isJa() { return lang === 'ja'; }
export function setLang(l, { reload = true } = {}) {
  if (!LANGS.includes(l) || l === lang) return;
  lang = l;
  applyDocLang(l);
  setLocal(KEY, l);
  if (reload && typeof location !== 'undefined') location.reload();
}

/** 纯文本（属性、textContent）：对照/日文模式给出日文，英文模式给出英文，匹配不到保留中文 */
export function T(s) {
  if (lang === 'zh') return s;
  return lang === 'en' ? ten(s) : tja(s);
}

const BLOCK_TAG = /<\s*(?:div|p|section|article|aside|header|footer|nav|main|ul|ol|li|table|thead|tbody|tfoot|tr|td|th|dl|dt|dd|blockquote|pre|figure|figcaption|h[1-6]|details|summary|hr)\b/i;
const BLOCK_SEL = 'div,p,section,article,aside,header,footer,nav,main,ul,ol,li,table,thead,tbody,tfoot,tr,td,th,dl,dt,dd,blockquote,pre,figure,figcaption,h1,h2,h3,h4,h5,h6,details,summary';

/** innerHTML 语境：对照模式 = 中文原文 + 下一行日文（块级 HTML 逐叶子块嵌入）；日文/英文模式 = 整句译文 */
export function tHTML(s) {
  if (lang === 'zh' || typeof s !== 'string') return s;
  if (lang === 'en') return ten(s);
  if (s.includes('class="t-ja"')) return s;
  if (lang === 'ja') return tja(s);
  if (BLOCK_TAG.test(s)) {
    if (typeof document !== 'undefined') {
      const tpl = document.createElement('template');
      tpl.innerHTML = s;
      let changed = false;
      for (const el of tpl.content.querySelectorAll(BLOCK_SEL)) {
        if (el.querySelector(BLOCK_SEL)) continue;
        const inner = el.innerHTML;
        if (!inner || inner.includes('class="t-ja"')) continue;
        const jaInner = tja(inner);
        if (jaInner !== inner) {
          el.innerHTML = inner + '<span class="t-ja">' + jaInner + '</span>';
          changed = true;
        }
      }
      if (changed) return tpl.innerHTML;
    }
    const ja = tja(s);
    return ja === s ? s : s + '<div class="t-ja">' + ja + '</div>';
  }
  const ja = tja(s);
  return ja === s ? s : s + '<span class="t-ja">' + ja + '</span>';
}

/** 文本节点语境（h() 的字符串子节点）：对照模式返回一个双语的小结构，其余返回字符串 */
export function tNode(s) {
  if (lang === 'zh' || typeof s !== 'string' || !charN(s)) return s;
  if (lang === 'en') {
    const en = ten(s);
    // 纯文本语境不允许出现标签：译文带了标签就只留文字
    return s.indexOf('<') < 0 && en.indexOf('<') >= 0 ? en.replace(/<[^>]*>/g, '') : en;
  }
  const ja = tja(s);
  if (lang === 'ja') {
    // 纯文本语境不允许出现标签：译文带了标签就只留文字
    const t = s.indexOf('<') < 0 && ja.indexOf('<') >= 0 ? ja.replace(/<[^>]*>/g, '') : ja;
    return t;
  }
  if (ja === s) return s;
  const du = document.createElement('span');
  du.className = 't-du';
  const zh = document.createElement('span'); zh.textContent = s;
  const jp = document.createElement('span'); jp.className = 't-ja';
  jp.textContent = s.indexOf('<') < 0 && ja.indexOf('<') >= 0 ? ja.replace(/<[^>]*>/g, '') : ja;
  du.append(zh, jp);
  return du;
}

/** 3D 场景里的标签（贴图、HTML 小牌）：对照模式保持中文（牌子上放不下两行），日文/英文模式给译文 */
export function tTag(s) {
  if (typeof s !== 'string') return '';
  if (lang === 'ja') return tja(s);
  if (lang === 'en') return ten(s);
  return s;
}
