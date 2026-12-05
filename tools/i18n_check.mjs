// 校验翻译数据：每个批次的键表里还有哪些没翻、译文是否保住了 HTML 标签、文件能不能解析。
// 用法：node tools/i18n_check.mjs [批次名] [lang]   lang 缺省 = 日文链 data/；en = 英文链 data-en/
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const KEYS = path.join(root, 'i18n', 'keys');
// `check <批次> en` 查单个英文批次；`check en`（只有一个参数）= 英文全量；默认日文链
let only = process.argv[2], langArg = process.argv[3];
if (only === 'en' && !langArg) { langArg = 'en'; only = undefined; }
const DATA = path.join(root, 'src', 'i18n', langArg === 'en' ? 'data-en' : 'data');

const batches = fs.readdirSync(KEYS).filter((f) => f.endsWith('.json') && !f.endsWith('.frag.json') && f !== 'manifest.json').map((f) => f.replace(/\.json$/, ''));
const TAGS = ['b', 'i', 'em', 'strong', 'sub', 'sup', 'small', 'span', 'u', 'br/'];
const charN = (s) => (s.match(/[\u4e00-\u9fff\u3000-\u30ff\uff00-\uffef]/g) || []).length;
const tagCount = (s) => Object.fromEntries(TAGS.map((t) => [t, (s.match(new RegExp(`<${t.replace('/', '')}(?=[\\s>/])`, 'g')) || []).length - (s.match(new RegExp(`</${t.replace('/', '')}>`, 'g')) || []).length]));
let totKeys = 0, totDone = 0; const problems = [];

for (const batch of batches.filter((b) => !only || b === only)) {
  const keys = JSON.parse(fs.readFileSync(path.join(KEYS, `${batch}.json`), 'utf8'));
  const want = [...Object.values(keys.files).flat(), ...(keys.frags || [])];
  totKeys += want.length;
  let dict = {};
  const file = path.join(DATA, `${batch}.js`);
  if (fs.existsSync(file)) {
    try { dict = (await import(pathToFileURL(file).href)).default || {}; } catch (e) { problems.push(`${batch}: 文件解析失败 ${String(e).slice(0, 120)}`); }
  }
  const missing = want.filter((k) => !(k in dict));
  const extra = Object.keys(dict).filter((k) => !want.includes(k));
  totDone += want.length - missing.length;
  for (const [k, v] of Object.entries(dict)) {
    if (typeof v !== 'string') { problems.push(`${batch}: "${k.slice(0, 24)}" 的译文不是字符串`); continue; }
    const zk = tagCount(k), jv = tagCount(v);
    for (const t of TAGS) if (zk[t] !== jv[t]) { problems.push(`${batch}: "${k.slice(0, 24)}" 的 <${t}> 标签数对不上（中${zk[t]} 日${jv[t]}）`); break; }
    if (!k.includes('${') && v.includes('${')) problems.push(`${batch}: "${k.slice(0, 24)}" 译文里混进了 \${}`);
    if (!v.trim() && charN(k) > 2) problems.push(`${batch}: "${k.slice(0, 24)}" 译文是空的（除非是"第 "这类结构性碎片，否则不该空）`);
  }
  const pct = want.length ? Math.round(((want.length - missing.length) / want.length) * 100) : 100;
  console.log(`${batch.padEnd(20)} ${String(want.length).padStart(5)} 键  缺 ${String(missing.length).padStart(4)}  ${String(pct).padStart(3)}%${extra.length ? `  多出 ${extra.length}` : ''}`);
  if (missing.length && missing.length <= 6) missing.forEach((k) => console.log(`    缺: ${JSON.stringify(k.slice(0, 60))}`));
}
console.log(`\n合计：${totDone}/${totKeys}（${totKeys ? Math.round((totDone / totKeys) * 100) : 100}%）`);
if (problems.length) { console.log(`\n问题 ${problems.length} 个：`); problems.slice(0, 30).forEach((p) => console.log('  ' + p)); }
