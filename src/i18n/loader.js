// 按语言与按册懒加载多语字典：首屏只拉当前语言的核心批次，进书后再按册拉取对应 book-*.js。
import { getLang, registerDict, registerDictEn } from './i18n.js';

const jaBooks = import.meta.glob('./data/book-*.js');
const enBooks = import.meta.glob('./data-en/book-*.js');

const CHAINS = {
  ja: {
    register: registerDict,
    books: jaBooks,
    base: [
      ['ui', () => import('./data/ui.js'), false],
      ['misc', () => import('./data/misc.js'), false],
      ['books-toc', () => import('./data/books-toc.js'), false],
      ['data', () => import('./data/data.js'), false],
      ['ui-override', () => import('./ui-ja.js'), true],
    ],
    kits: [
      ['kit-big', () => import('./data/kit-big.js')],
      ['kit-mid', () => import('./data/kit-mid.js')],
      ['kit-small', () => import('./data/kit-small.js')],
    ],
  },
  en: {
    register: registerDictEn,
    books: enBooks,
    base: [
      ['ui', () => import('./data-en/ui.js'), false],
      ['misc', () => import('./data-en/misc.js'), false],
      ['books-toc', () => import('./data-en/books-toc.js'), false],
      ['data', () => import('./data-en/data.js'), false],
      ['ui-override', () => import('./ui-en.js'), true],
    ],
    kits: [
      ['kit-big', () => import('./data-en/kit-big.js')],
      ['kit-mid', () => import('./data-en/kit-mid.js')],
      ['kit-small', () => import('./data-en/kit-small.js')],
    ],
  },
};

const loaded = new Map();

function activeChain() {
  const l = getLang();
  if (l === 'zh') return null;
  return l === 'en' ? ['en', CHAINS.en] : ['ja', CHAINS.ja];
}

function loadOnce(cacheKey, loadFn, register, priority = false) {
  let p = loaded.get(cacheKey);
  if (!p) {
    p = loadFn()
      .then((mod) => {
        if (mod && mod.default) register(mod.default, { priority });
      })
      .catch((err) => {
        loaded.delete(cacheKey);
        throw err;
      });
    loaded.set(cacheKey, p);
  }
  return p;
}

/** 加载当前语言的基础 UI / 书架 / 目录字典（zh 模式直接跳过，不发任何请求） */
export function loadBaseDict() {
  const active = activeChain();
  if (!active) return Promise.resolve();
  const [chainKey, cfg] = active;
  return Promise.all(
    cfg.base.map(([id, fn, priority]) => loadOnce(`${chainKey}:base:${id}`, fn, cfg.register, priority)),
  );
}

/** 加载共享交互组件（kit-big / kit-mid / kit-small）字典 */
function loadKitDict() {
  const active = activeChain();
  if (!active) return Promise.resolve();
  const [chainKey, cfg] = active;
  return Promise.all(
    cfg.kits.map(([id, fn]) => loadOnce(`${chainKey}:kit:${id}`, fn, cfg.register, false)),
  );
}

/** 按册 ID 懒加载该书关联的所有 book-*.js 字典分片与共享 kit 字典 */
export function loadBookDict(bookId) {
  const active = activeChain();
  if (!active || !bookId) return Promise.resolve();
  const [chainKey, cfg] = active;
  const prefix = `book-${bookId}`;
  const jobs = [loadBaseDict(), loadKitDict()];
  for (const [path, fn] of Object.entries(cfg.books)) {
    const name = path.slice(path.lastIndexOf('/') + 1, -3);
    if (name === prefix || name.startsWith(`${prefix}-`)) {
      jobs.push(loadOnce(`${chainKey}:book:${name}`, fn, cfg.register, false));
    }
  }
  return Promise.all(jobs);
}

/** 加载地理世界（GeoWorld）所需的 kit 与地理课本字典 */
export function loadGeoWorldDict() {
  const active = activeChain();
  if (!active) return Promise.resolve();
  const [chainKey, cfg] = active;
  const jobs = [loadBaseDict(), loadKitDict()];
  for (const [path, fn] of Object.entries(cfg.books)) {
    const name = path.slice(path.lastIndexOf('/') + 1, -3);
    if (name.startsWith('book-dili-')) {
      jobs.push(loadOnce(`${chainKey}:book:${name}`, fn, cfg.register, false));
    }
  }
  return Promise.all(jobs);
}
