import * as THREE from 'three';
import reliefUrl from '../lessons/data/earth_relief.jpg';
import nightUrl from '../lessons/data/earth_night.jpg';
import moonUrl from '../lessons/data/moon.jpg';

export * from './geoMath.js';

let MOON = null;
/** 书桌上点了地理、地球仪开始飞的时候才调（首屏不替地理世界做事）：先把月亮图下好（只是网络，不占主线程） */
export function preloadWorld() {
  if (!MOON) {
    MOON = new THREE.TextureLoader().load(moonUrl);
    MOON.colorSpace = THREE.SRGBColorSpace;
    MOON.anisotropy = 4;
    MOON.userData.shared = true;
  }
}

export function getMoonTex() {
  preloadWorld();
  return MOON;
}

const SHARED = { day: null, night: null, gloss: undefined, wait: [] };
/** 地球的白天、夜里贴图：一页里只下一次、只传一次显卡（首页桌上的地球仪、地理世界的地球、书里角上的地球共用）；不要 dispose（userData.shared） */
export function earthMaps() {
  if (!SHARED.day) {
    const L = new THREE.TextureLoader();
    SHARED.day = L.load(reliefUrl, () => { for (const f of SHARED.wait.splice(0)) f(); });
    SHARED.night = L.load(nightUrl);
    for (const t of [SHARED.day, SHARED.night]) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData.shared = true; }
  }
  return SHARED;
}
