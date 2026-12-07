const BASE = 'APx3b8dxJa6URAsFa0ccss47nSh';
const TABLE = 'tblaj7rfvIbJ6Joa';
const MAX = 20 * 1024 * 1024;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MIME_EXT = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp', 'image/gif': '.gif' };
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT = 5;
const ipHits = new Map();
const TOKEN_SKEW_MS = 5 * 60 * 1000;
const DEFAULT_TOKEN_TTL_S = 3600;
const TOKEN_ERROR_CODES = new Set([99991661, 99991663, 99991668]);
const tokenCache = new Map();
const tokenInflight = new Map();
const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

function getTenantToken(api, env, forceRefresh = false) {
  const cacheKey = `${env.FEISHU_APP_ID}\0${env.FEISHU_APP_SECRET}`;
  if (!forceRefresh) {
    const hit = tokenCache.get(cacheKey);
    if (hit && hit.expiresAt > Date.now()) return Promise.resolve(hit.value);
  } else {
    tokenCache.delete(cacheKey);
  }
  let pending = tokenInflight.get(cacheKey);
  if (!pending) {
    pending = api('auth/v3/tenant_access_token/internal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ app_id: env.FEISHU_APP_ID, app_secret: env.FEISHU_APP_SECRET }),
    }).then((data) => {
      const tok = data.tenant_access_token;
      if (!tok) throw new Error('upstream:missing-token');
      const expireSec = Number(data.expire);
      const ttlMs = Math.max(0, (Number.isFinite(expireSec) && expireSec > 0 ? expireSec : DEFAULT_TOKEN_TTL_S) * 1000 - TOKEN_SKEW_MS);
      if (ttlMs > 0) tokenCache.set(cacheKey, { value: tok, expiresAt: Date.now() + ttlMs });
      return tok;
    }).finally(() => {
      tokenInflight.delete(cacheKey);
    });
    tokenInflight.set(cacheKey, pending);
  }
  return pending;
}

function checkRateLimit(ip, now = Date.now()) {
  if (!ip) return true;
  if (ipHits.size > 1000) {
    for (const [k, hits] of ipHits) {
      const fresh = hits.filter((t) => now - t < RATE_WINDOW_MS);
      if (fresh.length) ipHits.set(k, fresh);
      else ipHits.delete(k);
    }
  }
  const recent = (ipHits.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  if (recent.length >= RATE_LIMIT) { ipHits.set(ip, recent); return false; }
  recent.push(now);
  ipHits.set(ip, recent);
  return true;
}

function isValidImageBytes(bytes, type) {
  if (type === 'image/png') {
    return bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
      && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a;
  }
  if (type === 'image/jpeg') return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (type === 'image/gif') {
    if (bytes.length < 6) return false;
    const hdr = String.fromCharCode(...bytes.subarray(0, 6));
    return hdr === 'GIF87a' || hdr === 'GIF89a';
  }
  if (type === 'image/webp') {
    return bytes.length >= 12
      && String.fromCharCode(...bytes.subarray(0, 4)) === 'RIFF'
      && String.fromCharCode(...bytes.subarray(8, 12)) === 'WEBP';
  }
  return false;
}

function sanitizeFileName(name, type) {
  const ext = MIME_EXT[type] || '.bin';
  const cleaned = String(name || '')
    .replace(/[\x00-\x1f\x7f]/g, '')
    .replace(/^.*[\\/]/, '')
    .replace(/^\.+/, '')
    .replace(/\.[^.]+$/, '')
    .trim()
    .slice(0, 110);
  return (cleaned || 'attachment') + ext;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/api/feedback') return env.ASSETS.fetch(request);
    if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
    if (request.headers.get('Origin') !== url.origin) return json({ error: '请求来源无效。' }, 403);
    if (!env.FEISHU_APP_ID || !env.FEISHU_APP_SECRET) return json({ error: '提交服务暂时不可用，请稍后重试。' }, 503);
    const ip = request.headers.get('CF-Connecting-IP')?.trim();
    if (ip) {
      if (env.FEEDBACK_LIMITER?.limit) {
        const res = await env.FEEDBACK_LIMITER.limit({ key: ip });
        if (!res?.success) return json({ error: '提交过于频繁，请稍后再试。' }, 429);
      } else if (!checkRateLimit(ip)) {
        return json({ error: '提交过于频繁，请稍后再试。' }, 429);
      }
    }
    const baseId = env.FEISHU_BASE_ID || BASE;
    const tableId = env.FEISHU_TABLE_ID || TABLE;
    try {
      if (!request.headers.get('Content-Type')?.startsWith('multipart/form-data') || !request.body) return json({ error: '格式不正确。' }, 400);
      const reader = request.body.getReader(); const chunks = []; let size = 0;
      while (true) { const { done, value } = await reader.read(); if (done) break; size += value.length; if (size > MAX + 65536) { await reader.cancel(); return json({ error: '图片总大小请控制在 20 MB 内。' }, 413); } chunks.push(value); }
      const form = await new Response(new Blob(chunks), { headers: { 'Content-Type': request.headers.get('Content-Type') } }).formData();
      const field = (key, max) => { const v = form.get(key) ?? ''; if (typeof v !== 'string' || v.length > max) throw new Error('validation'); return v.trim(); };
      const message = field('message', 2000), name = field('name', 60), contact = field('contact', 160), source = field('source', 1000), page = field('page', 2000);
      const id = field('id', 36);
      const diagnostics = field('diagnostics', 3000);
      if (!message || !UUID_RE.test(id)) return json({ error: '请填写具体的问题或建议。' }, 400);
      const images = form.getAll('images');
      if (images.length > 6 || images.some((f) => typeof f === 'string' || !MIME_EXT[f.type] || f.size > 10 * 1024 * 1024) || images.reduce((s, f) => s + f.size, 0) > MAX) return json({ error: '最多 6 张图片，单张 10 MB、合计 20 MB 以内。' }, 400);
      const verified = [];
      for (const file of images) {
        const buf = new Uint8Array(await file.arrayBuffer());
        if (!isValidImageBytes(buf, file.type)) return json({ error: '图片文件内容与格式不匹配。' }, 400);
        verified.push({ file: new File([buf], sanitizeFileName(file.name, file.type), { type: file.type }), name: sanitizeFileName(file.name, file.type), size: buf.length });
      }
      async function api(path, init) {
        // 请求路径只允许相对 API 段（BASE/TABLE 是固定配置、id 已按 UUID 校验过）：挡掉拼出绝对地址或路径穿越的可能
        if (!/^[A-Za-z0-9][\w/.-]*(?:\?[A-Za-z0-9_=&-]+)?$/.test(path) || path.includes('..')) throw new Error('bad api path');
        const res = await fetch('https://open.feishu.cn/open-apis/' + path, { ...init, signal: AbortSignal.timeout(45000) });
        const text = await res.text();
        let data;
        try { data = JSON.parse(text); } catch { throw new Error('upstream:non-json:' + res.status); }
        if (!res.ok || data.code !== 0) {
          const err = new Error('upstream:' + data.code);
          err.status = res.status;
          err.code = data.code;
          throw err;
        }
        return data;
      }
      async function authedApi(path, buildInit) {
        let token = await getTenantToken(api, env, false);
        try {
          return await api(path, buildInit(token));
        } catch (err) {
          if (err?.status !== 401 && !TOKEN_ERROR_CODES.has(err?.code)) throw err;
          token = await getTenantToken(api, env, true);
          return await api(path, buildInit(token));
        }
      }
      const attachments = [];
      for (const item of verified) {
        const result = await authedApi('drive/v1/medias/upload_all', (token) => {
          const upload = new FormData(); upload.set('file_name', item.name); upload.set('parent_type', 'bitable_image'); upload.set('parent_node', baseId); upload.set('size', String(item.size)); upload.set('file', item.file);
          return { method: 'POST', headers: { Authorization: 'Bearer ' + token }, body: upload };
        });
        attachments.push({ file_token: result.data.file_token });
      }
      const fields = { '反馈内容': message, '怎么称呼你': name, '联系方式': contact, '反馈来源': source, '页面链接': page };
      if (diagnostics) fields['诊断信息'] = diagnostics;
      if (attachments.length) fields['图片附件'] = attachments;
      const result = await authedApi(`bitable/v1/apps/${baseId}/tables/${tableId}/records?client_token=${id}`, (token) => ({
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields }),
      }));
      if (!result.data?.record?.record_id) throw new Error('missing record');
      return json({ ok: true });
    } catch (error) {
      if (error.message === 'validation') return json({ error: '内容过长，请精简后重试。' }, 400);
      const msg = String(error?.message || '');
      console.error('feedback delivery failed', msg.startsWith('upstream:') ? msg : 'request failed');
      return json({ error: '暂时未能确认提交成功，内容已保留，请重试。' }, 502);
    }
  }
};
