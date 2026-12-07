// 离线单文件构建回归验证：检查单 JS 产出、25 MiB 体积上限及按册裁剪字典是否生效。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import dili7s from '../src/i18n/data/book-dili-7s.js';
import wuli8s from '../src/i18n/data/book-wuli-8s.js';

const MiB = 1024 * 1024;
const bookIds = process.env.LB_OFFLINE_BOOKS || 'wuli-8s';
const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lb-offline-check-'));

try {
  execFileSync(
    process.execPath,
    ['node_modules/vite/bin/vite.js', 'build', '--configLoader', 'native', '--mode', 'offline', '--outDir', outDir, '--logLevel', 'warn'],
    { env: { ...process.env, LB_OFFLINE_BOOKS: bookIds }, stdio: 'inherit' },
  );

  const assetsDir = path.join(outDir, 'assets');
  const assets = fs.readdirSync(assetsDir);
  const jsFiles = assets.filter((f) => f.endsWith('.js'));
  const cssFiles = assets.filter((f) => f.endsWith('.css'));

  if (jsFiles.length !== 1) {
    throw new Error(`期望离线构建产出恰好 1 个 JS 文件，实际 ${jsFiles.length} 个: ${jsFiles.join(', ')}`);
  }

  const html = fs.readFileSync(path.join(outDir, 'index.html'), 'utf8');
  const linkedJs = [...html.matchAll(/<script\s+type="module"[^>]*\ssrc="\.\/(assets\/[^"]+\.js)"/g)];
  if (linkedJs.length !== 1) {
    throw new Error(`index.html 应只引用 1 个模块 JS，实际 ${linkedJs.length} 个`);
  }

  const jsCode = fs.readFileSync(path.join(assetsDir, jsFiles[0]), 'utf8');
  const cssBytes = cssFiles.reduce((sum, f) => sum + fs.statSync(path.join(assetsDir, f)).size, 0);
  const totalBytes = Buffer.byteLength(html, 'utf8') + Buffer.byteLength(jsCode, 'utf8') + cssBytes;
  if (totalBytes > 25 * MiB) {
    throw new Error(`离线单文件总体积 (${(totalBytes / MiB).toFixed(2)} MiB) 超过 25 MiB 上限`);
  }

  if (bookIds === 'wuli-8s') {
    const excludedKey = '等高线闭合，数值从四周向中间逐渐增大';
    const includedKey = Object.keys(wuli8s).find((k) => k.length >= 12 && !(k in dili7s));
    if (jsCode.includes(excludedKey)) {
      throw new Error(`离线单科构建 wuli-8s 意外包含了无关分册字典条目: ${excludedKey}`);
    }
    if (includedKey && !jsCode.includes(includedKey)) {
      throw new Error(`离线单科构建 wuli-8s 缺少本册字典条目: ${includedKey}`);
    }
  }

  console.log(`check-offline passed (${bookIds}): 1 JS (${(Buffer.byteLength(jsCode, 'utf8') / MiB).toFixed(2)} MiB), total ${(totalBytes / MiB).toFixed(2)} MiB`);
} finally {
  fs.rmSync(outDir, { recursive: true, force: true });
}
