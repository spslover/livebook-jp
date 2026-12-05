// 多语层：语言状态（zh 中文 / bi 中日对照 / ja 日本語 / en English）+ 字典查找。
// 字典按"完整中文字符串"精确匹配（活页和界面里的静态文本都走这里）；
// ${} 拼出来的动态文本用"碎片"替换兜底（把模板静态块的译名拼回去），拼不齐的部分保留中文。
// 日文链（中日对照、日文模式）和英文链（英文模式）各一套字典，互不干扰。
// 切换语言 = 存偏好 + 刷新页面：所有渲染都在打开时读语言，不留半新半旧的状态。
const KEY = 'livebook.lang';
const LANGS = ['zh', 'bi', 'ja', 'en'];

let lang = 'bi';
try { const s = localStorage.getItem(KEY); if (LANGS.includes(s)) lang = s; } catch (e) {}

const exact = new Map();   // 中文字符串 → 日文
const values = new Set();  // 全部日文译文：tja 幂等用（T() 的结果再进 tNode 时不许二次替换）
let frags = null;          // [中文碎片, 日文]，长的优先；懒构建（所有字典注册完才用）
const cache = new Map();   // tja 结果缓存，动态文本每帧都来查

const exactEn = new Map();   // 中文字符串 → 英文
const valuesEn = new Set();  // 全部英文译文：ten 幂等用
let fragsEn = null;
const cacheEn = new Map();

function charN(s) { return (s.match(/[\u4e00-\u9fff\u3000-\u30ff\uff00-\uffef]/g) || []).length; }

/** 注册一本日文字典（后注册的覆盖先注册的；ui-ja 最后注册所以优先级最高） */
export function registerDict(dict) {
  for (const [k, v] of Object.entries(dict || {})) {
    if (typeof v === 'string' && v && v !== k) { exact.set(k, v); values.add(v); }
  }
  frags = null; cache.clear();
}

/** 注册一本英文字典（ui-en 最后注册所以优先级最高）。允许空译文：' 页' 这类结构性碎片要删掉 */
export function registerDictEn(dict) {
  for (const [k, v] of Object.entries(dict || {})) {
    if (typeof v === 'string' && v !== k) { exactEn.set(k, v); if (v) valuesEn.add(v); }
  }
  fragsEn = null; cacheEn.clear();
}

const BAD_FRAG = /\$\{|^\s*:\s*['"`]/;

function buildFrags() {
  frags = [...exact.keys()].filter((z) => charN(z) >= 2 && !BAD_FRAG.test(z)).sort((a, b) => b.length - a.length);
}

function buildFragsEn() {
  fragsEn = [...exactEn.keys()].filter((z) => charN(z) >= 2 && !BAD_FRAG.test(z)).sort((a, b) => b.length - a.length);
}

/** 中文 → 日文：先精确匹配，匹配不到就按碎片替换（动态拼出来的文本） */
export function tja(s) {
  if (typeof s !== 'string' || !s) return s;
  const hit = exact.get(s);
  if (hit !== undefined) return hit;
  if (values.has(s)) return s;          // 已经是译文（T() 的结果又进了 h()/tNode）：原样返回，防止二次替换
  if (cache.has(s)) return cache.get(s);
  if (!frags) buildFrags();
  let out = s;
  for (const z of frags) if (out.indexOf(z) >= 0) out = out.split(z).join(exact.get(z));
  if (cache.size > 20000) cache.clear();
  cache.set(s, out);
  return out;
}

/** 中文 → 英文：同 tja 的三步（精确 → 幂等 → 碎片） */
export function ten(s) {
  if (typeof s !== 'string' || !s) return s;
  const hit = exactEn.get(s);
  if (hit !== undefined) return hit;
  if (valuesEn.has(s)) return s;
  if (cacheEn.has(s)) return cacheEn.get(s);
  if (!fragsEn) buildFragsEn();
  let out = s;
  for (const z of fragsEn) if (out.indexOf(z) >= 0) out = out.split(z).join(exactEn.get(z));
  if (cacheEn.size > 20000) cacheEn.clear();
  cacheEn.set(s, out);
  return out;
}

export function getLang() { return lang; }
export function isJa() { return lang === 'ja'; }
export function setLang(l) {
  if (!LANGS.includes(l) || l === lang) return;
  try { localStorage.setItem(KEY, l); } catch (e) {}
  location.reload();
}

/** 纯文本（属性、textContent）：对照/日文模式给出日文，英文模式给出英文，匹配不到保留中文 */
export function T(s) {
  if (lang === 'zh') return s;
  return lang === 'en' ? ten(s) : tja(s);
}

/** innerHTML 语境：对照模式 = 中文原文 + 下一行日文；日文/英文模式 = 整句译文 */
export function tHTML(s) {
  if (lang === 'zh' || typeof s !== 'string') return s;
  if (lang === 'en') return ten(s);
  if (s.includes('class="t-ja"')) return s;
  const ja = tja(s);
  if (lang === 'ja') return ja;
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
