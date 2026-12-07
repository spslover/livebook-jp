import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from './feedback-worker.js';

const env = { FEISHU_APP_ID: 'test', FEISHU_APP_SECRET: 'test' };
const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);

const make = (origin = 'https://test.example', message = 'test', { id = crypto.randomUUID(), headers = {} } = {}) => {
  const body = new FormData();
  body.set('id', id);
  body.set('message', message);
  body.set('diagnostics', '{"browser":"test"}');
  const reqHeaders = { ...headers };
  if (origin !== undefined) reqHeaders.Origin = origin;
  return new Request('https://test.example/api/feedback', { method: 'POST', headers: reqHeaders, body });
};

test('rejects cross origin, blank content, and non-UUID id', async () => {
  assert.equal((await worker.fetch(make('https://evil.example'), env)).status, 403);
  assert.equal((await worker.fetch(make(undefined, ''), env)).status, 400);
  assert.equal((await worker.fetch(make('https://test.example', 'ok', { id: '------------------------------------' }), env)).status, 400);
});

test('rejects spoofed image bytes', async () => {
  const request = make();
  const form = await request.formData();
  form.append('images', new Blob(['not-a-png'], { type: 'image/png' }), 'fake.png');
  const result = await worker.fetch(new Request(request.url, { method: 'POST', headers: { Origin: 'https://test.example' }, body: form }), env);
  assert.equal(result.status, 400);
});

test('does not report success when attachment upload fails', async () => {
  const original = globalThis.fetch;
  let writes = 0;
  globalThis.fetch = async (url) => {
    if (url.includes('/auth/')) return Response.json({ code: 0, tenant_access_token: 'test' });
    if (url.includes('/records')) writes++;
    return Response.json({ code: 999 });
  };
  try {
    const request = make();
    const form = await request.formData();
    form.append('images', new Blob([PNG_BYTES], { type: 'image/png' }), 'test.png');
    const result = await worker.fetch(new Request(request.url, { method: 'POST', headers: { Origin: 'https://test.example' }, body: form }), env);
    assert.equal(result.status, 502);
    assert.equal(writes, 0);
  } finally { globalThis.fetch = original; }
});

test('reports success only after record receives every attachment and sanitizes filename', async () => {
  const original = globalThis.fetch;
  let uploads = 0;
  const uploadedNames = [];
  globalThis.fetch = async (url, init) => {
    if (url.includes('/auth/')) return Response.json({ code: 0, tenant_access_token: 'test' });
    if (url.includes('/upload_all')) {
      uploadedNames.push(init.body.get('file_name'));
      return Response.json({ code: 0, data: { file_token: `image${++uploads}` } });
    }
    const fields = JSON.parse(init.body).fields;
    assert.equal(fields['图片附件'].length, 2);
    assert.equal(fields['反馈内容'], 'test');
    assert.equal(fields['诊断信息'], '{"browser":"test"}');
    return Response.json({ code: 0, data: { record: { record_id: 'record' } } });
  };
  try {
    const request = make();
    const form = await request.formData();
    form.append('images', new Blob([PNG_BYTES], { type: 'image/png' }), '../evil\nname.png');
    form.append('images', new Blob([PNG_BYTES], { type: 'image/png' }), 'test.png');
    const result = await worker.fetch(new Request(request.url, { method: 'POST', headers: { Origin: 'https://test.example' }, body: form }), env);
    assert.deepEqual(await result.json(), { ok: true });
    assert.deepEqual(uploadedNames, ['evilname.png', 'test.png']);
  } finally { globalThis.fetch = original; }
});

test('rate limits repeated submissions from the same IP', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (url.includes('/auth/')) return Response.json({ code: 0, tenant_access_token: 'test' });
    return Response.json({ code: 0, data: { record: { record_id: 'record' } } });
  };
  try {
    const ip = '203.0.113.42';
    for (let i = 0; i < 5; i++) {
      const res = await worker.fetch(make('https://test.example', 'test', { headers: { 'CF-Connecting-IP': ip } }), env);
      assert.equal(res.status, 200);
    }
    const limited = await worker.fetch(make('https://test.example', 'test', { headers: { 'CF-Connecting-IP': ip } }), env);
    assert.equal(limited.status, 429);
  } finally { globalThis.fetch = original; }
});

test('normalizes mismatched extension to verified MIME type, rejects null body with 400, and handles non-JSON upstream errors', async () => {
  assert.equal((await worker.fetch(new Request('https://test.example/api/feedback', {
    method: 'POST',
    headers: { Origin: 'https://test.example', 'Content-Type': 'multipart/form-data; boundary=x' },
  }), env)).status, 400);

  const original = globalThis.fetch;
  const uploadedNames = [];
  globalThis.fetch = async (url, init) => {
    if (url.includes('/auth/')) return Response.json({ code: 0, tenant_access_token: 'test' });
    if (url.includes('/upload_all')) {
      uploadedNames.push(init.body.get('file_name'));
      return Response.json({ code: 0, data: { file_token: 'image1' } });
    }
    return Response.json({ code: 0, data: { record: { record_id: 'record' } } });
  };
  try {
    const request = make();
    const form = await request.formData();
    form.append('images', new Blob([PNG_BYTES], { type: 'image/png' }), 'payload.html');
    const res = await worker.fetch(new Request(request.url, { method: 'POST', headers: { Origin: 'https://test.example' }, body: form }), env);
    assert.equal(res.status, 200);
    assert.deepEqual(uploadedNames, ['payload.png']);
  } finally { globalThis.fetch = original; }

  globalThis.fetch = async () => new Response('<html>502 Bad Gateway</html>', { status: 502 });
  try {
    const res = await worker.fetch(make(), env);
    assert.equal(res.status, 502);
  } finally { globalThis.fetch = original; }
});

test('caches Feishu tenant_access_token across repeated submissions', async () => {
  const original = globalThis.fetch;
  const cacheEnv = { FEISHU_APP_ID: 'cache-test-app', FEISHU_APP_SECRET: 'cache-test-secret' };
  let authCalls = 0;
  const authHeaders = [];
  globalThis.fetch = async (url, init) => {
    if (url.includes('/auth/')) {
      authCalls++;
      return Response.json({ code: 0, tenant_access_token: 'cached-tok-1', expire: 7200 });
    }
    authHeaders.push(init.headers.Authorization);
    return Response.json({ code: 0, data: { record: { record_id: 'rec-cached' } } });
  };
  try {
    const res1 = await worker.fetch(make('https://test.example', 'first'), cacheEnv);
    const res2 = await worker.fetch(make('https://test.example', 'second'), cacheEnv);
    assert.equal(res1.status, 200);
    assert.equal(res2.status, 200);
    assert.equal(authCalls, 1);
    assert.deepEqual(authHeaders, ['Bearer cached-tok-1', 'Bearer cached-tok-1']);
  } finally { globalThis.fetch = original; }
});

test('refreshes cached tenant_access_token and retries once on expired token error', async () => {
  const original = globalThis.fetch;
  const retryEnv = { FEISHU_APP_ID: 'retry-test-app', FEISHU_APP_SECRET: 'retry-test-secret' };
  let authCalls = 0;
  let recordCalls = 0;
  const seenTokens = [];
  globalThis.fetch = async (url, init) => {
    if (url.includes('/auth/')) {
      authCalls++;
      return Response.json({ code: 0, tenant_access_token: `tok-${authCalls}`, expire: 7200 });
    }
    recordCalls++;
    seenTokens.push(init.headers.Authorization);
    if (init.headers.Authorization === 'Bearer tok-1' && recordCalls === 2) {
      return Response.json({ code: 99991663, msg: 'token expired' }, { status: 401 });
    }
    return Response.json({ code: 0, data: { record: { record_id: 'rec-ok' } } });
  };
  try {
    const res1 = await worker.fetch(make('https://test.example', 'prime'), retryEnv);
    assert.equal(res1.status, 200);
    const res2 = await worker.fetch(make('https://test.example', 'retry'), retryEnv);
    assert.equal(res2.status, 200);
    assert.equal(authCalls, 2);
    assert.equal(recordCalls, 3);
    assert.deepEqual(seenTokens, ['Bearer tok-1', 'Bearer tok-1', 'Bearer tok-2']);
  } finally { globalThis.fetch = original; }
});
