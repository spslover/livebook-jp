// 抽取源码里所有含中日文字符的字符串字面量，按批次写出键表，给翻译用。
// 用法：node tools/i18n_extract.mjs
// 产出：i18n/keys/<batch>.json（{ file: [完整字面量...] }）和 i18n/keys/<batch>.frag.json（模板串静态块）
// 字典按"完整字面量"精确匹配；模板串里 ${} 拼出来的动态文本运行时按"碎片"替换。
import fs from 'node:fs';
import path from 'node:path';
import books from '../src/content/books.json' with { type: 'json' };

const ROOT = path.resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const SRC = path.join(ROOT, 'src');
const OUT = path.join(ROOT, 'i18n', 'keys');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

// 文件 → 批次。书 → 它的活页文件；kit/data 分组；其他进 misc。
const batchOf = new Map();
for (const [bid, b] of Object.entries(books)) {
  for (const lid of Object.keys(b.lessons || {})) batchOf.set(`lessons/${lid}.js`, `book-${bid}`);
}
for (const f of fs.readdirSync(path.join(SRC, 'lessons', 'kit'))) {
  const p = `lessons/kit/${f}`;
  if (!batchOf.has(p)) batchOf.set(p, null); // kit 单独分组，先占位
}
for (const f of fs.readdirSync(path.join(SRC, 'lessons', 'data'))) batchOf.set(`lessons/data/${f}`, 'data');

const CJK = /[\u4e00-\u9fff\u3000-\u30ff\u3400-\u4dbf\uf900-\ufaff\uff00-\uffef]/;

function splitTemplate(raw) {
  const parts = [];
  let start = 0, i = 0;
  while (i < raw.length) {
    if (raw[i] === '\\') { i += 2; continue; }
    if (raw[i] === '$' && raw[i + 1] === '{') {
      parts.push(raw.slice(start, i));
      i += 2;
      let depth = 1;
      while (i < raw.length && depth > 0) {
        const ch = raw[i];
        if (ch === '\\') { i += 2; continue; }
        if (ch === '{') { depth++; i++; continue; }
        if (ch === '}') { depth--; i++; continue; }
        if (ch === "'" || ch === '"') {
          const q = ch; i++;
          while (i < raw.length && raw[i] !== q) i += raw[i] === '\\' ? 2 : 1;
          i++;
          continue;
        }
        if (ch === '`') {
          // Nested template literal inside ${...}: skip recursively until matching unescaped `
          i++;
          let nDepth = 0;
          while (i < raw.length) {
            if (raw[i] === '\\') { i += 2; continue; }
            if (raw[i] === '$' && raw[i + 1] === '{') { nDepth++; i += 2; continue; }
            if (raw[i] === '}' && nDepth > 0) { nDepth--; i++; continue; }
            if (raw[i] === '`' && nDepth === 0) { i++; break; }
            i++;
          }
          continue;
        }
        i++;
      }
      start = i;
      continue;
    }
    i++;
  }
  parts.push(raw.slice(start));
  return parts;
}

function extract(file) {
  const s = fs.readFileSync(file, 'utf8');
  // 去注释：块注释原地清空，行注释去掉（不碰字符串里的 //）
  const src = s.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .split('\n').map((l) => l.replace(/(^|[^:'"`\\])\/\/[^'"`]*/g, '$1')).join('\n');
  const strings = new Set(), frags = new Set();
  const push = (t) => {
    t = t.replace(/\\n/g, '\n').replace(/\\"/g, '"').replace(/\\'/g, "'").replace(/\\\\/g, '\\');
    if (CJK.test(t)) strings.add(t);
  };
  const re = /'((?:[^'\\\n]|\\.)*?)'|"((?:[^"\\\n]|\\.)*?)"|`((?:[^`\\]|\\.)*)`/gs;
  let m;
  while ((m = re.exec(src))) {
    if (m[3] !== undefined) {
      // 模板串：静态块逐段记为碎片；整体如果恰好没有 ${} 也作为完整串
      const raw = m[3];
      const parts = splitTemplate(raw);
      if (parts.length === 1) push(raw);
      else for (const p of parts) {
        const t = p.replace(/\\n/g, '\n').replace(/\\`/g, '`');
        if (CJK.test(t)) frags.add(t);
      }
    } else push(m[1] ?? m[2]);
  }
  return { strings: [...strings], frags: [...frags] };
}

// 收集
const all = new Map(); // batch -> {files:{file:[...]}, frags:Set}
function add(batch, file, data) {
  if (!all.has(batch)) all.set(batch, { files: {}, frags: new Set() });
  const b = all.get(batch);
  if (data.strings.length) b.files[file] = data.strings;
  for (const f of data.frags) b.frags.add(f);
}
const charN = (s) => (s.match(/[\u4e00-\u9fff\u3000-\u30ff\uff00-\uffef]/g) || []).length;
// 书批次太大就按活页文件顺序对半拆（递归），单个代理的活儿别太重
function batchChars(b) {
  return Object.values(b.files).reduce((a, x) => a + x.reduce((s, t) => s + charN(t), 0), 0)
    + [...b.frags].reduce((a, s) => a + charN(s), 0);
}
function splitBatch(batch) {
  const b = all.get(batch);
  if (!b || batchChars(b) <= 20000) return;
  const entries = Object.entries(b.files).sort((x, y) => x[0].localeCompare(y[0]));
  if (entries.length < 2) return;
  const half = Math.ceil(entries.length / 2);
  all.delete(batch);
  for (const [suffix, list] of [['a', entries.slice(0, half)], ['b', entries.slice(half)]]) {
    if (!list.length) continue;
    all.set(`${batch}-${suffix}`, { files: Object.fromEntries(list), frags: new Set(b.frags) });
  }
  for (const s of ['a', 'b']) splitBatch(`${batch}-${s}`);
}

function walk(d, rel = '') {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name), r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) {
      if (e.name === 'shelved' || e.name === 'ticker') continue;   // 未上线的存档不翻译
      walk(p, r);
    } else if (e.name.endsWith('.js') || e.name.endsWith('.json') || e.name.endsWith('.html')) {
      const key = e.name.endsWith('.html') ? r : r.startsWith('lessons/') || r.startsWith('ui/') || r.startsWith('home/') || r.startsWith('world/') || r.startsWith('stage/') || r.startsWith('content/') ? r : null;
      const data = extract(p);
      if (!data.strings.length && !data.frags.size) continue;
      if (r === 'main.js') { add('ui', 'src/main.js', data); continue; }
      if (r === 'index.html') { add('ui', 'index.html', data); continue; }
      if (r.startsWith('lessons/kit/')) {
        // kit 按文件大小分三批，避免单批过大
        const n = fs.statSync(p).size;
        add(n > 30000 ? 'kit-big' : n > 9000 ? 'kit-mid' : 'kit-small', `src/${r}`, data);
        continue;
      }
      if (batchOf.has(r)) { add(batchOf.get(r) || 'misc', `src/${r}`, data); continue; }
      add('misc', `src/${r}`, data);
    }
  }
}
walk(SRC);
// 目录树（public/books/<id>/book.json 的章、节标题）也进 books-toc
{
  const strings = new Set();
  const bdir = path.join(ROOT, 'public', 'books');
  if (fs.existsSync(bdir)) for (const id of fs.readdirSync(bdir)) {
    const f = path.join(bdir, id, 'book.json');
    if (!fs.existsSync(f)) continue;
    try { const m = JSON.parse(fs.readFileSync(f, 'utf8'));
      for (const ch of m.chapters || []) { if (CJK.test(ch.title || '')) strings.add(ch.title);
        for (const sec of ch.sections || []) if (CJK.test(sec.title || '')) strings.add(sec.title); }
    } catch (e) {}
  }
  add('books-toc', 'public/books/*/book.json', { strings: [...strings], frags: [] });
}
// books.json 本身（书名/活页标题/图号/节名/地点标题）单独一批
{
  const strings = new Set(), frags = new Set();
  for (const b of Object.values(books)) {
    if (CJK.test(b.title || '')) strings.add(b.title);
    for (const l of Object.values(b.lessons || {})) {
      for (const k of ['title', 'sec', 'fig']) if (CJK.test(l[k] || '')) strings.add(l[k]);
    }
    for (const s of b.spots || []) if (CJK.test(s.title || '')) strings.add(s.title);
  }
  add('books-toc', 'src/content/books.json', { strings: [...strings], frags: [...frags] });
}
// 拆分过大的书批次
for (const b of [...all.keys()]) if (b.startsWith('book-')) splitBatch(b);

let totS = 0, totC = 0;
const manifest = [];
for (const [batch, { files, frags }] of [...all.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
  const keys = { __comment: '翻译键表：strings 是完整字面量（精确匹配），frags 是模板串静态块（运行时碎片替换）。保留 HTML 标签与空格原样。', files, frags: [...frags] };
  fs.writeFileSync(path.join(OUT, `${batch}.json`), JSON.stringify(keys, null, 1));
  const n = Object.values(files).reduce((a, x) => a + x.length, 0) + frags.size;
  const chars = Object.values(files).reduce((a, x) => a + x.reduce((b, s) => b + (s.match(/[\u4e00-\u9fff\u3000-\u30ff\uff00-\uffef]/g) || []).length, 0), 0)
    + [...frags].reduce((a, s) => a + (s.match(/[\u4e00-\u9fff\u3000-\u30ff\uff00-\uffef]/g) || []).length, 0);
  totS += n; totC += chars;
  manifest.push([batch, n, chars]);
}
manifest.sort((a, b) => b[2] - a[2]);
console.log('批次（按字量）：');
manifest.forEach(([b, n, c]) => console.log(`  ${b.padEnd(18)} ${String(n).padStart(5)} 条  ${String(c).padStart(6)} 字`));
console.log(`合计 ${totS} 条 / ${totC} 字`);
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest.map(([b, n, c]) => ({ batch: b, keys: n, chars: c })), null, 1));
