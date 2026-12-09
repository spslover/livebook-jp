// 离线版（放 U 盘、双击打开）要用的数据，打包进 HTML：书的目录（book.json）、封面、作者小签的图、pdf.js 的字库和解码器。
// 双击打开的网页不能从文件夹里读这些文件（浏览器的安全限制），所以都转成 base64 放进代码。网站上这个模块是 null（照常从网址取）。
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { normalizePath } from 'vite';
import { FEATURES } from '../src/features.js';

const ID = 'virtual:offline', RID = '\0' + ID;
const booksPath = normalizePath(path.resolve('src/content/books.json'));
const contentPath = normalizePath(path.resolve('src/content/index.js'));
const loaderPath = normalizePath(path.resolve('src/i18n/loader.js'));
const b64 = (f) => fs.readFileSync(f).toString('base64');
const MIME = { jpg: 'image/jpeg', png: 'image/png' };
// 封面大图缩到 1000 高、质量 76 再放进来：原图 1450×2048 一张近 1 MB，十几本书就 8 MB 多（地理加进来以后离线版超过了 Cloudflare 单个文件 25 MiB 的上限）；
// 书桌、书圈、合上的书在屏幕上都用不到那么清楚。用 macOS 自带的 sips，缩不了就照原图放
const coverB64 = (f) => {
  try { const out = path.join(os.tmpdir(), `lb-cover-${f.replace(/[^\w.]/g, '_')}`); execFileSync('sips', ['-Z', '1000', '-s', 'format', 'jpeg', '-s', 'formatOptions', '76', f, '--out', out], { stdio: 'ignore' }); return fs.readFileSync(out).toString('base64'); }
  catch { return b64(f); }
};

export function offlineData(on, bookIds) {
  const allBooks = on ? JSON.parse(fs.readFileSync(booksPath, 'utf8')) : null;
  const ids = bookIds?.split(',').map((id) => id.trim()).filter(Boolean);
  if (ids && (!ids.length || ids.some((id) => !Object.keys(allBooks).includes(id)))) {
    throw new Error(`LB_OFFLINE_BOOKS 需指定有效的书 ID：${bookIds}`);
  }
  const selected = ids ? Object.fromEntries(ids.map((id) => [id, allBooks[id]])) : allBooks;
  return {
    name: 'livebook-offline',
    enforce: 'pre',
    resolveId: (id) => (id === ID ? RID : null),
    transform(code, id) {
      if (!ids) return null;
      if (id === contentPath) {
        const glob = "import.meta.glob('../lessons/*.js')";
        if (!code.includes(glob)) throw new Error('找不到需要按册筛选的活页 glob');
        const lessons = new Set(Object.values(selected).flatMap((book) => Object.keys(book.lessons)).filter((id) => !FEATURES.hiddenLessons?.includes(id)));          // 没上线的单张活页不打进离线包
        const patterns = fs.readdirSync('src/lessons').filter((file) => file.endsWith('.js') && lessons.has(file.slice(0, -3)))
          .map((file) => `../lessons/${file}`);
        return code.replace(glob, patterns.length ? `import.meta.glob(${JSON.stringify(patterns)})` : '{}');
      }
      if (id === loaderPath) {
        const jaGlob = "import.meta.glob('./data/book-*.js')";
        const enGlob = "import.meta.glob('./data-en/book-*.js')";
        if (!code.includes(jaGlob) || !code.includes(enGlob)) throw new Error('找不到需要按册筛选的多语字典 glob');
        const keep = (file) => {
          if (!file.startsWith('book-') || !file.endsWith('.js')) return false;
          const base = file.slice(0, -3);
          for (const bookId of ids) {
            if (base === `book-${bookId}` || base.startsWith(`book-${bookId}-`)) return true;
          }
          return false;
        };
        const jaPatterns = fs.readdirSync('src/i18n/data').filter(keep).map((file) => `./data/${file}`);
        const enPatterns = fs.readdirSync('src/i18n/data-en').filter(keep).map((file) => `./data-en/${file}`);
        return code
          .replace(jaGlob, jaPatterns.length ? `import.meta.glob(${JSON.stringify(jaPatterns)})` : '{}')
          .replace(enGlob, enPatterns.length ? `import.meta.glob(${JSON.stringify(enPatterns)})` : '{}');
      }
      return null;
    },
    load(id) {
      if (ids && id === booksPath) return JSON.stringify(selected);
      if (id !== RID) return null;
      if (!on) return 'export default null;';
      const books = {}, files = {}, pdfjs = { cMapUrl: {}, standardFontDataUrl: {}, wasmUrl: {} };
      for (const [bid, b] of Object.entries(selected)) {
        const dir = `public${b.base}`;          // public/books/<id>/
        books[bid] = JSON.parse(fs.readFileSync(`${dir}book.json`, 'utf8'));
        const coverPath = `${dir}hi/000.jpg`;
        if (fs.existsSync(coverPath)) files[`${b.base}hi/000.jpg`] = `data:image/jpeg;base64,${coverB64(coverPath)}`;          // 只要封面（大图缩一下）；小图（lo）不另放，下面直接指到这一张
      }
      for (const f of fs.readdirSync('public/brand')) {
        const ext = f.split('.').pop().toLowerCase();
        if (!MIME[ext]) continue;
        files[`/brand/${f}`] = `data:${MIME[ext]};base64,${b64(`public/brand/${f}`)}`;
      }
      const P = 'node_modules/pdfjs-dist';
      for (const f of fs.readdirSync(`${P}/cmaps`)) if (f.endsWith('.bcmap')) pdfjs.cMapUrl[f] = b64(`${P}/cmaps/${f}`);
      for (const f of fs.readdirSync(`${P}/standard_fonts`)) if (/\.(pfb|ttf|otf)$/.test(f)) pdfjs.standardFontDataUrl[f] = b64(`${P}/standard_fonts/${f}`);
      for (const f of ['jbig2.wasm', 'openjpeg.wasm']) pdfjs.wasmUrl[f] = b64(`${P}/wasm/${f}`);          // 课本里的黑白图（JBIG2）、JPEG 2000 图
      // 小封面（lo/000.jpg）和缩过的大封面用同一张：少放一份十几本书的小图（约 0.9 MB；加了高中物理六册后离线版又超过了 25 MiB）
      const bookIds = ids ? Object.keys(selected) : undefined;
      return `const d = ${JSON.stringify({ books, files, pdfjs, bookIds })};\nfor (const k of Object.keys(d.files)) if (k.endsWith('/hi/000.jpg')) d.files[k.replace('/hi/', '/lo/')] = d.files[k];\nexport default d;`;
    },
  };
}
