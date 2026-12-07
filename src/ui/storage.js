// 安全的本地存储读写封装：隐私模式或超出配额时不抛错。
export function getLocal(key, fallback = null) {
  try { const v = localStorage.getItem(key); return v === null ? fallback : v; } catch { return fallback; }
}
export function setLocal(key, val) {
  try { localStorage.setItem(key, val); return true; } catch { return false; }
}
export function removeLocal(key) {
  try { localStorage.removeItem(key); } catch {}
}
export function getLocalJson(key, fallback = null) {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; } catch { return fallback; }
}
export function getSession(key, fallback = null) {
  try { const v = sessionStorage.getItem(key); return v === null ? fallback : v; } catch { return fallback; }
}
export function setSession(key, val) {
  try { sessionStorage.setItem(key, val); return true; } catch { return false; }
}
export function removeSession(key) {
  try { sessionStorage.removeItem(key); } catch {}
}
export function getSessionJson(key, fallback = null) {
  try { const raw = sessionStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; } catch { return fallback; }
}
export function takeSession(key, fallback = null) {
  const val = getSession(key, fallback);
  removeSession(key);
  return val;
}
export function takeSessionJson(key, fallback = null) {
  const val = getSessionJson(key, fallback);
  removeSession(key);
  return val;
}
