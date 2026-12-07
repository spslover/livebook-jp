import * as THREE from 'three';

export const EARTH = { y: 2.02, r: 1.12 };          // 地球：球心多高、多大（主角：比书圈大得多）
export const RING = { r: 2.05, h: 0.78, tilt: 0.24 };          // 书圈：半径、书多高、往后仰多少（衬在地球下面，不和它抢）
export const WORLD_FOV = 21;
export const PANEL_W = 22 + 336 + 24;          // 左边目录页占的宽度（.geo-toc：离边 22、宽 336），再留一点空
export const PHONE_SPILL = 1.38;          // 手机竖屏：书圈比屏幕宽这么多（两头出画），地球就大这么多
export const WORLD_SETTLE = 14;          // 从书桌飞过来：地球仪飞到这里时还差这么多度，揭开以后地球接着转过去（经度，度）

export const tocFits = (W) => W - PANEL_W >= 720;          // 窗口太窄（4:3 投影）：目录一开始收起成书脊，地球和读数、透镜才放得开
export const isPhone = (W = innerWidth) => W <= 760;          // 手机：目录打开时叠在画面上（不挪画面），透镜排成底下一行，读数缩到顶上；地球放大，书圈两头可以出画

/** 地理世界的机位：要框进画面的是地球顶（上面留一行提示）、正前方那本书的名字、书圈左右两头。远近一直按“目录开着”算：收起目录只把画面挪到正中，不整体放大 */
export function worldShot(W, H, panelW, spill = 1) {          // spill：书圈左右两头可以超出画面多少（手机竖屏用，地球大一点、好点）
  const el = THREE.MathUtils.degToRad(15), dir = new THREE.Vector3(0, Math.sin(el), Math.cos(el));
  const top = new THREE.Vector3(0, EARTH.y + EARTH.r, 0), bottom = new THREE.Vector3(0, -0.3, RING.r + 0.35), sides = [new THREE.Vector3(RING.r + 0.35, 0.4, 0), new THREE.Vector3(-RING.r - 0.35, 0.4, 0)];
  const cam = new THREE.PerspectiveCamera(WORLD_FOV, W / H, 0.1, 200), wantTop = 1 - 2 * 0.1, wantBot = -1 + 2 * 0.05, usableX = (W - panelW) / W;
  let ty = 1.3, dist = 14;
  for (let i = 0; i < 40; i++) {
    const tg = new THREE.Vector3(0, ty, 0.2);
    cam.position.copy(tg).addScaledVector(dir, dist); cam.lookAt(tg); cam.updateMatrixWorld();
    const yT = top.clone().project(cam).y, yB = bottom.clone().project(cam).y, xS = Math.max(...sides.map((p) => Math.abs(p.clone().project(cam).x)));
    dist *= Math.max((yT - yB) / (wantTop - wantBot), xS / (usableX * 0.94 * spill));
    ty += ((yT + yB) / 2 - (wantTop + wantBot) / 2) * dist * Math.tan(THREE.MathUtils.degToRad(WORLD_FOV) / 2) * 0.8;
  }
  return { target: new THREE.Vector3(0, ty, 0.2), dir, dist, cam };
}

/** 一打开地理世界，地球在屏幕上的哪儿、多大（像素：圆心 cx, cy，半径 r）：首页的地球仪飞到这里，换页面时正好和它叠在一起 */
export function earthCircle(W = innerWidth, H = innerHeight) {
  const phone = isPhone(W), { cam } = worldShot(W, H, phone ? 0 : PANEL_W, phone ? PHONE_SPILL : 1), c = new THREE.Vector3(0, EARTH.y, 0).project(cam);
  const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), e = new THREE.Vector3(0, EARTH.y, 0).addScaledVector(right, EARTH.r).project(cam);
  const px = (v) => [((v.x + 1) / 2) * W, ((1 - v.y) / 2) * H], [cx, cy] = px(c), [ex, ey] = px(e);
  return { cx: cx + (tocFits(W) && !phone ? PANEL_W / 2 : 0), cy, r: Math.hypot(ex - cx, ey - cy) };          // 目录页开着：画面整体往右挪半个目录宽
}

const D2R = Math.PI / 180;
/** 现在这一刻太阳直射在哪（纬度、经度，度）：天文年历的简化公式，误差在 1° 以内，够画晨昏线 */
export function subsolar(date = new Date()) {
  const d = date.getTime() / 86400000 - 10957.5;          // 距 J2000.0（2000-01-01 12:00 UTC）的天数
  const g = (357.529 + 0.98560028 * d) * D2R, q = 280.459 + 0.98564736 * d;
  const lam = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * D2R, eps = (23.439 - 0.00000036 * d) * D2R;
  const dec = Math.asin(Math.sin(eps) * Math.sin(lam));
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam));
  const eqt = ((q * D2R - ra + Math.PI * 3) % (Math.PI * 2)) - Math.PI;          // 均时差（弧度）
  const utc = (date.getTime() / 3600000) % 24;
  let lon = -15 * (utc - 12) - eqt / D2R;
  lon = ((lon + 540) % 360) - 180;
  return { lat: dec / D2R, lon };
}
