// 高中地理 选择性必修1 第二章第二节 构造地貌的形成 · 断层（课本第 27–28 页，图 2.17 断层两侧岩石运动示意）。
//
// 一个问题：华山为什么那么陡、拔地而起？它旁边的渭河平原为什么又平又低？
// 课本的图就是模型：图 2.17 那样一块块分层的岩块。学生亲手做的：
//   1. 垂直位移：按住两头的红板往外拉（张力）。先只是绷紧、出现细小的裂纹；超出岩层能承受的程度，一下子断开（地块一震），
//      西边的岩块抬升（断块山，如华山），中间的岩块下降（谷地，如渭河平原）。断层两侧同一层岩层错开了，可以对着看。
//   2. 水平位移：换一种，按住近处这半块往旁边推；断开以后，横穿断层的公路和小河被错开（像圣安德列斯断层）。
//   3. 拖时间（风化、侵蚀）：抬升的岩块被风化侵蚀成陡峭的山；断层沿线岩石破碎，发育成沟谷、河流；下降的岩块里堆起泥沙，成了平原。
// 教学示意：竖直方向夸大了，位移和演化阶段未作真实尺度标定；位移、岩层厚度都是示意。
import * as THREE from 'three';
import { tHTML } from '../i18n/i18n.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { seg, slider, buttons, note } from './kit/ui.js';
import { canvasTex } from './kit/props.js';
import { airLabel, faceLabel, noteBadge } from './kit/labels.js';
import { rockMat, worldUV, ROCK } from './kit/strata.js';
import { h } from '../ui/Panel.js';

const XL = -0.17, XR = 0.17, ZD = 0.07, F1 = -0.05, F2 = 0.05;          // 两条断层（垂直位移那一种）
const LAYERS = [[0x8a9096, 0.022, 'limestone'], [0xa05a46, 0.016, 'redbed'], [0xd8a75c, 0.014, 'sandstone'], [0x7fae55, 0.004, 'soil']];          // 从下往上：石灰岩、红色砂岩、砂岩、地面的土（颜色留给示意图用，岩块用 kit/strata.js 的真岩石贴图）
const BREAK = 0.35;          // 拉（推）到这个程度，岩层断开
const ASK = {
  v: ['先猜一下（可以不猜）：在这个情境里，一直往外拉，岩层会——', ['越拉越长，不会断', '断开，有的岩块抬升、有的下降', '整块一起往下沉']],
  hz: ['先猜一下（可以不猜）：在这个情境里，断开以后，横穿断层的公路会——', ['被错开', '还是一条直线', '被抬高']],
};
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };


// 装饰植被采用固定种子，树种与岩层无关；只按坡度减少数量。
function woodland(parent, bounds, count) {
  const merge = (a, b) => {
    const A = (a.index ? a.toNonIndexed() : a), B = (b.index ? b.toNonIndexed() : b), g = new THREE.BufferGeometry();
    const pa = A.attributes.position.array, pb = B.attributes.position.array, p = new Float32Array(pa.length + pb.length), c = new Float32Array(p.length);
    p.set(pa); p.set(pb, pa.length);
    for (let i = 0; i < p.length; i += 3) c.set(i < pa.length ? [1, 1, 1] : [0.48, 0.34, 0.22], i);
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals();
    a.dispose(); b.dispose(); A.dispose(); B.dispose(); return g;
  };
  const shapes = [merge(new THREE.IcosahedronGeometry(0.0022, 1).scale(1, 1.15, 1).translate(0, 0.0044, 0), new THREE.CylinderGeometry(0.0003, 0.0005, 0.0036, 5).translate(0, 0.0018, 0)), merge(new THREE.ConeGeometry(0.002, 0.006, 7).translate(0, 0.0045, 0), new THREE.CylinderGeometry(0.0003, 0.0004, 0.0026, 5).translate(0, 0.0013, 0))];
  const meshes = shapes.map((geo) => { const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), count); m.count = 0; m.raycast = () => {}; parent.add(m); return m; });
  let seed = 31; const r = () => ((seed = seed * 16807 % 2147483647) / 2147483647);
  const [x0, x1, z0, z1] = bounds, sites = Array.from({ length: count }, () => ({ x: x0 + 0.004 + r() * (x1 - x0 - 0.008), z: z0 + 0.004 + r() * (z1 - z0 - 0.008), s: 0.65 + r() * 0.65, t: r() > 0.45 ? 0 : 1, tone: r(), yaw: r() * 6.28 }));
  const obj = new THREE.Object3D(), col = new THREE.Color();
  return (height, avoid = () => false) => {
    meshes.forEach((m) => { m.count = 0; });
    for (const p of sites) {
      const slope = Math.hypot(height(p.x + 0.0005, p.z) - height(p.x - 0.0005, p.z), height(p.x, p.z + 0.0005) - height(p.x, p.z - 0.0005)) / 0.001;
      if (avoid(p.x, p.z) || slope > 0.45 + p.tone * 1.1) continue;
      const m = meshes[p.t]; obj.position.set(p.x, height(p.x, p.z) - 0.00015, p.z); obj.rotation.y = p.yaw; obj.scale.setScalar(p.s); obj.updateMatrix();
      m.setMatrixAt(m.count, obj.matrix); col.setHex(p.t ? 0x356347 : 0x577c3e).multiplyScalar(0.82 + p.tone * 0.38); m.setColorAt(m.count++, col);
    }
    meshes.forEach((m) => { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.computeBoundingSphere(); });
  };
}

export default {
  id: 'fault',
  fig: '图2.17',
  title: '断层',
  flow: 'explore',
  ask: '华山为什么那么陡，像是从平地上一下子拔起来的？它北边的渭河平原为什么又平又低？',
  need: '把岩层拉断，看哪块抬升、哪块下降；再让风化侵蚀很久，看抬升的、下降的岩块和断层沿线各成了什么地形；也试试水平错开',
  conclusion: {
    page: 32,
    quote: '当岩层受到的压力、张力等超出所能承受的程度，岩层就会断裂并沿断裂面发生明显的位移，称为断层。断层的位移方向有水平和垂直两种（图2.17），并由此形成不同方向上的地貌错断现象。……如果断层的位移以垂直方向为主，上升的岩块经风化侵蚀常成为断块山或高地，如我国的华山、庐山、泰山；相对下降的岩块，则常形成谷地或低地，如我国的渭河平原、汾河谷地。在山地，断层沿线岩石破碎，易受风化侵蚀，常常发育成沟谷、河流。',
    why: '岩层能承受的力有限度：力不大时只是绷紧、出现细小裂纹；本例演示超过限度后的突然破裂和滑动。现实断层也可能缓慢蠕滑，已有断层再次活动不等于完整岩层重新断裂。判断是不是断层，看两侧同一层岩层有没有错开。本例中，垂直错开的岩块形成高地和低地，并演示侵蚀、沉积的影响。现实中，相对上升的岩块经风化侵蚀常成为断块山或高地，相对下降的岩块常形成谷地或低地；低地是否被泥沙填平取决于沉积条件。在山地，断层沿线岩石破碎，易受风化侵蚀，在相应地形和水流条件下可能发育成沟谷、河流。具体地貌还受相对位移、岩性、侵蚀和沉积条件影响。',
    src: '课本第 27–28 页 · 第二章 第二节 构造地貌的形成',
  },

  create({ tag }) {
    const group = new THREE.Group();
    const S = { hdir: 1, keep: {}, mode: 'v', s: 0, slip: 0, broken: false, shake: 0, e: 0, play: false, drag: null, said: {}, guess: {} };
    let W = null;
    const block = new THREE.Group(); group.add(block);
    const H0 = LAYERS.reduce((a, l) => a + l[1], 0);

    // ---- 岩块：每块是一叠四层的盒子（和课本图 2.17 一样的配色） ----
    const grain = canvasTex(512, 256, (g, w, hh) => {
      g.fillStyle = '#f3f0e9'; g.fillRect(0, 0, w, hh);
      let seed = 17; const r = () => ((seed = seed * 16807 % 2147483647) / 2147483647);
      for (let i = 0; i < 8500; i++) { g.fillStyle = `rgba(64,53,42,${0.04 + r() * 0.15})`; g.fillRect(r() * w, r() * hh, 0.6 + r() * 1.3, 0.6 + r()); }
      for (let j = 12; j < hh; j += 19) { g.strokeStyle = 'rgba(70,57,44,0.24)'; g.lineWidth = 1; g.beginPath(); for (let x = 0; x <= w; x += 4) g.lineTo(x, j + Math.sin(x * 0.04 + j) * 1.5); g.stroke(); }
      for (let i = 0; i < 150; i++) { const x = r() * w, y = r() * hh; g.strokeStyle = `rgba(66,54,43,${0.06 + r() * 0.12})`; g.lineWidth = 0.65; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 8 + r() * 45, y + r() * 2); g.stroke(); }
    }); grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.repeat.set(2, 1); grain.anisotropy = 8;
    const grass = canvasTex(512, 256, (g, w, hh) => {
      for (let x = 0; x < w; x++) for (let z = 0; z < hh; z++) { const n = 8 * Math.sin(x * 0.11 + z * 0.17) * Math.sin(x * 0.04 - z * 0.08) + 5 * Math.sin(x * 4.7 + z * 8.3); g.fillStyle = `rgb(${115 + n},${143 + n},${73 + n * 0.6})`; g.fillRect(x, z, 1, 1); }
    }); grass.anisotropy = 8;
    const groundMat = new THREE.MeshStandardMaterial({ map: grass, roughness: 1, side: THREE.DoubleSide });
    const mats = LAYERS.map(([, , kind]) => rockMat(kind, { side: THREE.DoubleSide }));          // 每一层是哪种岩石，切面上看得出来（砂岩的颗粒和层理、石灰岩的层面和节理……）
    const edgeM = new THREE.LineBasicMaterial({ color: 0x3a2a1a, transparent: true, opacity: 0.24 });
    const makeBlock = (x0, x1, z0, z1) => {
      const g = new THREE.Group(); let y = 0;
      for (let i = 0; i < LAYERS.length; i++) { const t = LAYERS[i][1], m = new THREE.Mesh(worldUV(new THREE.BoxGeometry(x1 - x0, t, z1 - z0), 0.06, { offset: [x0 * 7.3, i * 0.37] }), mats[i]); m.position.set((x0 + x1) / 2, y + t / 2, (z0 + z1) / 2); const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), edgeM); e.raycast = () => {}; m.add(e); g.add(m); y += t; }
      g.userData = { x0, x1, z0, z1 }; block.add(g); return g;
    };
    const vBlocks = [makeBlock(XL, F1, -ZD, ZD), makeBlock(F1, F2, -ZD, ZD), makeBlock(F2, XR, -ZD, ZD)];
    const hBlocks = [makeBlock(XL, XR, -ZD, 0), makeBlock(XL, XR, 0, ZD)];
    // 每块岩块的切面上写上岩层的名字：断开以后，断层两边同一层（比如“砂岩”）错开多少一眼看得出
    for (const g of [...vBlocks, hBlocks[1]]) { const { x0, x1 } = g.userData; let y = 0; LAYERS.forEach(([, t, kind], i) => { if (i < 3) faceLabel(g, ROCK[kind].name, { x: x0 + Math.min(0.04, (x1 - x0) * 0.32), y: y + t / 2, z: ZD, h: 0.0068, color: '#ffffff', stroke: 'rgba(30,24,16,0.65)' }); y += t; }); }

    // 装饰网格和树都挂在各自岩块下，水平、垂直位移共用原有变换。
    const scenery = [...vBlocks, ...hBlocks].map((g) => {
      const { x0, x1, z0, z1 } = g.userData, geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0, 64, 28); geo.rotateX(-Math.PI / 2); geo.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
      const mesh = new THREE.Mesh(geo, groundMat); mesh.raycast = () => {}; g.add(mesh);
      return { g, mesh, plant: woodland(g, [x0, x1, z0, z1], g === hBlocks[0] || g === hBlocks[1] ? 125 : 80) };
    });

    // 公路和小河（水平位移那种）：横穿断层；断开以后近处那一半跟着岩块挪
    const roadM = new THREE.MeshBasicMaterial({ color: 0x6b6e75 }), riverM = new THREE.MeshBasicMaterial({ color: 0x5f9fcc });
    const strip = (mat, x, w, parent, z0, z1) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, z1 - z0), mat); m.rotation.x = -Math.PI / 2; m.position.set(x, H0 + 0.0006, (z0 + z1) / 2); m.raycast = () => {}; parent.add(m); return m; };
    for (const [i, z0, z1] of [[0, -ZD, 0], [1, 0, ZD]]) { strip(roadM, -0.06, 0.008, hBlocks[i], z0, z1); strip(riverM, 0.07, 0.01, hBlocks[i], z0, z1); }

    // ---- 风化侵蚀以后的地形：抬升的岩块上一道道陡的山脊；断层沿线的沟谷和河；下降的岩块上一片平原 ----
    const ridgeMat = new THREE.MeshStandardMaterial({ map: grass, roughness: 1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const ridgeGeo = new THREE.BufferGeometry(), ridge = new THREE.Mesh(ridgeGeo, ridgeMat); ridge.raycast = () => {}; vBlocks[0].add(ridge);
    const CARVE = 0.016;          // 抬升的岩块最多被削低多少（示意）
    let ridgeAmount = -1;
    const buildRidge = (amt) => {          // 西边那块被风化侵蚀：从原来的顶面往下削出一道道沟、留下尖尖的山脊（不比原来的顶面高）；四边落到削低以后的岩层顶上，和侧面接上
      if (amt === ridgeAmount) return; ridgeAmount = amt;
      const NXr = 64, NZr = 28, P = [], I = [], x0 = XL, x1 = F1, base = H0 - CARVE * amt;
      for (let j = 0; j <= NZr; j++) for (let i = 0; i <= NXr; i++) {
        const u = i / NXr, v = j / NZr, x = x0 + (x1 - x0) * u, z = -ZD + 2 * ZD * v, edge = Math.min(u, 1 - u, v, 1 - v);
        const peak = Math.pow(Math.max(0, Math.sin(u * Math.PI * 3.2 + v * 1.7) * 0.5 + 0.5), 1.4) * (0.75 + 0.25 * Math.sin(v * 9 + u * 3));
        P.push(x, base + CARVE * amt * peak * Math.min(1, edge * 8), z);
      }
      for (let j = 0; j < NZr; j++) for (let i = 0; i < NXr; i++) { const a = j * (NXr + 1) + i, b = a + NXr + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
      ridgeGeo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); ridgeGeo.setIndex(I); const uv = []; for (let j = 0; j <= NZr; j++) for (let i = 0; i <= NXr; i++) uv.push(i / NXr, j / NZr); ridgeGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); ridgeGeo.computeVertexNormals(); ridgeGeo.computeBoundingSphere(); ridge.visible = amt > 0.02;
      const top = vBlocks[0].children, gTop = top[3], yTop = top[2], tY = LAYERS[2][1];          // 顶上的草皮和黄砂岩被削掉一截
      gTop.visible = amt <= 0.02;
      const keepY = Math.max(0.001, tY - Math.max(0, CARVE * amt - LAYERS[3][1])); yTop.scale.y = keepY / tY; yTop.position.y = H0 - LAYERS[3][1] - tY + keepY / 2;
    };
    // 山脊边缘补齐到剩余岩层的薄壁，避免侵蚀初段草皮撤去后露空。
    const rim = new THREE.Mesh(new THREE.BufferGeometry(), rockMat('sandstone', { side: THREE.DoubleSide })); rim.raycast = () => {}; vBlocks[0].add(rim);
    let sceneryKey = '';
    const dress = (amt, deposit) => {
      const key = `${amt}:${deposit}`; if (key === sceneryKey) return; sceneryKey = key;
      scenery.forEach(({ g, mesh, plant }) => {
        const { x0, x1, z0, z1 } = g.userData, west = g === vBlocks[0], middle = g === vBlocks[1], horizontal = hBlocks.includes(g);
        const height = (x, z) => {
          const u = (x - x0) / (x1 - x0), v = (z - z0) / (z1 - z0), edge = Math.min(u, 1 - u, v, 1 - v);
          if (west && amt > 0.02) {
            const peak = Math.pow(Math.max(0, Math.sin(u * Math.PI * 3.2 + v * 1.7) * 0.5 + 0.5), 1.4) * (0.75 + 0.25 * Math.sin(v * 9 + u * 3));
            return H0 - CARVE * amt + CARVE * amt * peak * Math.min(1, edge * 8);
          }
          const clearance = horizontal ? Math.min(1, Math.abs(x + 0.06) / 0.009, Math.abs(x - 0.07) / 0.01) : 1;
          return H0 + 0.00008 + (middle ? deposit : 0) + (middle ? 0.00035 : 0.0008) * Math.sin(x * 148 + z * 67) ** 2 * Math.sin(z * 110 - x * 53) ** 2 * Math.max(0, Math.min(1, edge * 12)) * clearance;
        };
        const p = mesh.geometry.attributes.position;
        for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
        p.needsUpdate = true; mesh.geometry.computeVertexNormals(); mesh.geometry.computeBoundingSphere(); mesh.visible = !(west && amt > 0.02);
        plant(height, (x, z) => horizontal ? Math.abs(x + 0.06) < 0.009 || Math.abs(x - 0.07) < 0.011 || (x > 0.09 && z > 0.035) : middle && (Math.abs(x - F1) < 0.017 || Math.abs(x - F2) < 0.017));
      });
      const p = [], uv = [], top = H0 - CARVE * amt, low = Math.min(top, H0 - LAYERS[3][1]);
      const points = [[XL, -ZD], [F1, -ZD], [F1, ZD], [XL, ZD], [XL, -ZD]];
      for (let i = 0; i < 4; i++) { const [x, z] = points[i], [xx, zz] = points[i + 1]; p.push(x, low, z, x, top, z, xx, top, zz, x, low, z, xx, top, zz, xx, low, zz); uv.push(0, 0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 0); }
      rim.geometry.dispose(); rim.geometry = new THREE.BufferGeometry(); rim.geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); rim.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); rim.geometry.computeVertexNormals(); rim.visible = amt > 0.02;
    };
    const sediment = new THREE.Mesh(new THREE.BoxGeometry(F2 - F1 - 0.002, 1, ZD * 2 - 0.002), new THREE.MeshLambertMaterial({ color: 0xd9c98e, map: grain })); sediment.raycast = () => {}; vBlocks[1].add(sediment);          // 下降的岩块上一层层堆起来的泥沙
    const gully = [F1, F2].map((x) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.012, ZD * 2), new THREE.MeshBasicMaterial({ color: 0x5f9fcc, transparent: true, opacity: 0 })); m.rotation.x = -Math.PI / 2; m.raycast = () => {}; m.position.x = x; block.add(m); return m; });
    const plain = new THREE.Mesh(new THREE.PlaneGeometry(F2 - F1 - 0.004, ZD * 2 - 0.004), new THREE.MeshLambertMaterial({ color: 0xc6c98a, map: grain, transparent: true, opacity: 0 })); plain.rotation.x = -Math.PI / 2; plain.raycast = () => {}; vBlocks[1].add(plain); plain.position.set(0, H0 + 0.0008, 0);
    // 裂纹：还没断的时候，断层将要出现的地方先出现细细的裂纹
    const crackTex = canvasTex(64, 256, (g, w, hh) => { g.strokeStyle = 'rgba(30,20,10,0.9)'; g.lineWidth = 2; for (let k = 0; k < 3; k++) { g.beginPath(); let x = w / 2 + (k - 1) * 8; g.moveTo(x, 0); for (let y = 0; y < hh; y += 12) { x += (Math.random() - 0.5) * 8; g.lineTo(x, y); } g.stroke(); } });
    const cracks = [];
    const crackOn = (owner, x, z, turn = false) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.005, 1).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ map: crackTex, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); m.raycast = () => {}; m.rotation.y = turn ? Math.PI / 2 : 0; m.position.set(x, 0, z); owner.add(m); cracks.push(m); };          // 破碎纹只贴在所属岩块内侧的半条带上，随岩块移动
    for (const [i, f] of [F1, F2].entries()) { crackOn(vBlocks[i], f - 0.0025, ZD + 0.0001); crackOn(vBlocks[i + 1], f + 0.0025, ZD + 0.0001); }
    for (const [i, g] of hBlocks.entries()) crackOn(g, XR + 0.0001, i ? 0.0025 : -0.0025, true);


    // ---- 红板：两头各一块（垂直那种往外拉）；近处那半块上一个把手（水平那种往旁边推） ----
    const plateMat = new THREE.MeshStandardMaterial({ color: 0xb84a32, roughness: 0.32, metalness: 0.48, emissive: 0x5a1a10, emissiveIntensity: 0.08 });
    const plates = [-1, 1].map((sd) => {
      const g = new THREE.Group(), p = new THREE.Mesh(new RoundedBoxGeometry(0.006, 0.05, ZD * 2 + 0.01, 3, 0.0015), plateMat); p.position.y = 0.03; g.add(p);
      const ar = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.018, 16), plateMat); ar.rotation.z = sd > 0 ? -Math.PI / 2 : Math.PI / 2; ar.position.set(sd * 0.022, 0.03, 0); g.add(ar);          // 箭头朝外：张力的方向
      const pick = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, ZD * 2 + 0.02), new THREE.MeshBasicMaterial({ visible: false })); pick.position.set(sd * 0.018, 0.03, 0); pick.userData.pick = true; g.add(pick);
      g.userData = { sd, pick }; block.add(g); return g;
    });
    const handle = new THREE.Group(); hBlocks[1].add(handle);
    { const p = new THREE.Mesh(new RoundedBoxGeometry(0.03, 0.012, 0.012, 3, 0.002), plateMat); p.position.set(0.12, H0 + 0.008, ZD - 0.016); handle.add(p); for (const sd of [-1, 1]) { const ar = new THREE.Mesh(new THREE.ConeGeometry(0.006, 0.012, 14), plateMat); ar.rotation.z = sd > 0 ? -Math.PI / 2 : Math.PI / 2; ar.position.set(0.12 + sd * 0.022, H0 + 0.008, ZD - 0.016); handle.add(ar); } }
    const handlePick = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 0.03), new THREE.MeshBasicMaterial({ visible: false })); handlePick.position.set(0.12, H0 + 0.008, ZD - 0.016); handlePick.userData.pick = true; handle.add(handlePick);

    // ---- 影子、取景框、标签 ----
    const shadowTex = canvasTex(256, 128, (g, w, hh) => { const gr = g.createRadialGradient(w / 2, hh / 2, 0, w / 2, hh / 2, w / 2); gr.addColorStop(0, 'rgba(60,45,30,0.4)'); gr.addColorStop(0.7, 'rgba(60,45,30,0.12)'); gr.addColorStop(1, 'rgba(60,45,30,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, hh); });
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry((XR - XL) * 1.15, ZD * 2.6), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })); shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.0006; shadow.raycast = () => {}; shadow.userData.noFrame = true; group.add(shadow);
    const frameBox = new THREE.Mesh(new THREE.BoxGeometry(XR - XL + 0.06, 0.1, ZD * 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); frameBox.position.y = 0.05; frameBox.raycast = () => {}; group.add(frameBox);
    const tHint = tag('', 'hint'), tScale = noteBadge(tag, '教学示意：竖直方向夸大了，位移和演化阶段未作真实尺度标定；岩性与纹理是本模型选取的沉积岩层示例（最上面一薄层是地表土层），用于观察同一岩层的错断，课本原图并没有指定这些岩性；断层沿线的蓝色水带是沿断层发育的河流示意，沟谷下切的过程没有画出');
    const tW = airLabel(block, '', { h: 0.0105, color: '#2c3245', dim: 0 }), tM = airLabel(block, '', { h: 0.0105, color: '#2c3245', dim: 0 }), tFault = [0, 1].map(() => faceLabel(block, '断层', { h: 0.0095, color: '#ffffff', stroke: 'rgba(40,30,20,0.6)' })), tRoad = airLabel(block, '公路被错开了', { h: 0.0105, color: '#a8341f', icon: 'warn', dim: 0 });
    const callout = airLabel(block, '', { h: 0.0095, color: '#a8341f', dim: 0 }); callout.setOn(false); let calloutT = 0;
    callout.show = (on) => callout.setOn(on);          // 一段话亮几秒就收
    const labels = [tW, tM, tRoad, callout];
    const say1 = (text, x, y, z) => { callout.position.set(x, y, z); callout.setText(text).setOn(true); calloutT = 4.5; };

    const D = () => S.slip;          // 累计相对滑移独立于当前施力，卸载不撤销滑移
    const layout = () => {
      if (S.broken) S.slip = Math.max(S.slip, 0.3 + 0.7 * sm(BREAK, 1, S.s));
      const v = S.mode === 'v', d = D();
      vBlocks.forEach((b) => (b.visible = v)); hBlocks.forEach((b) => (b.visible = !v));
      plates.forEach((g) => { const { sd } = g.userData; g.visible = v; g.position.x = sd * ((XR - XL) / 2 + 0.012 + 0.012 * S.s); });
      handle.visible = !v;
      const jitter = S.shake > 0 ? Math.sin(S.shake * 90) * 0.0015 * S.shake : 0;
      if (v) {
        const up = 0.022 * d, dn = 0.016 * d;
        const open = S.broken ? 0.004 * S.s : 0; vBlocks[0].position.set(-open + jitter, up, 0); vBlocks[1].position.set(jitter, -dn, 0); vBlocks[2].position.set(open + jitter, 0, 0);          // 断开以前岩块连成一整块，断开以后才分开
        vBlocks[1].scale.y = 1; vBlocks[1].position.y = -dn;
        buildRidge(S.e * Math.min(1, d * 1.5)); plain.material.opacity = sm(0.3, 0.8, S.e) * d;
        { const th = 0.012 * sm(0.1, 1, S.e) * d; sediment.visible = th > 0.0005; sediment.scale.y = Math.max(1e-4, th); sediment.position.set(0, H0 + th / 2, 0); plain.position.y = H0 + th + 0.0006; }          // 泥沙越积越厚，下降的岩块上成了平原
        gully.forEach((m, i) => { const th = 0.012 * sm(0.1, 1, S.e) * d; m.material.opacity = sm(0.4, 0.9, S.e) * d * 0.9; m.position.set((i === 0 ? F1 : F2) + (i === 0 ? 0.008 : -0.008), H0 - dn + th + 0.0012, 0); });          // 断层沿线的河：沿着断层、在低的那一侧
      } else {
        const off = 0.05 * d * S.hdir; hBlocks[0].position.set(jitter, 0, 0); hBlocks[1].position.set(off + jitter, 0, 0);          // 往哪边推，近处这半块就往哪边错
        buildRidge(0); gully.forEach((m) => (m.material.opacity = 0));
      }
      dress(v ? S.e * Math.min(1, d * 1.5) : 0, v ? 0.012 * sm(0.1, 1, S.e) * d : 0);
      const pre = S.broken ? 0.55 : sm(0.1, BREAK, S.s);          // 断开之前：裂纹越来越多；断开以后断层沿线留着破碎的纹
      for (const m of cracks) { const height = H0 - (m.parent === vBlocks[0] && ridgeAmount > 0.02 ? CARVE * ridgeAmount : 0); m.scale.y = height; m.material.opacity = pre * 0.9; const uv = m.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, m.geometry.attributes.position.getY(i) * height / H0); uv.needsUpdate = true; }          // 按剩余岩体高度裁掉顶部纹理，避免纹理悬在被侵蚀掉的空间中
      placeTags();
      drawChart(); currentStatus();
    };
    const placeTags = () => {
      const v = S.mode === 'v', d = D();
      tScale.loc(block, XL + 0.015, -0.004, ZD + 0.01);
      tHint.loc(block, v ? XR + 0.04 : 0.12, v ? 0.07 : H0 + 0.03, v ? 0 : ZD - 0.016).text(v ? '<span>按住两头的红板往外拉</span><small>张力</small>' : '<span>按住这个把手往旁边推</span>').show(S.s < 0.08);
      tW.position.set((XL + F1) / 2, H0 + 0.022 * d + 0.012 + 0.024 * S.e, 0); tW.setText(S.e > 0.5 ? '断块山（如华山）' : '抬升的岩块').setOn(v && d > 0.3);
      tM.position.set(0, H0 - 0.016 * d + 0.01, 0); tM.setText(S.e > 0.5 ? '谷地、平原（如渭河平原）' : '下降的岩块').setOn(v && d > 0.3);
      tFault.forEach((t, i) => { t.position.set(i ? F2 : F1, H0 * 0.5, ZD + 0.0008); t.visible = v && S.broken; });
      tRoad.position.set(-0.06, H0 + 0.012, 0); tRoad.setOn(!v && d > 0.3);
    };

    // ---- 侧栏：一张图——断层两侧同一层（黄砂岩）的高度，或者水平错开了多少 ----
    const drawChart = () => {
      if (!W) return;
      const c = W.chart, g = c.getContext('2d'), w = c.width, hh = c.height, v = S.mode === 'v', d = D();
      g.fillStyle = '#fbf8f0'; g.fillRect(0, 0, w, hh); g.font = '600 13px "PingFang SC", sans-serif'; g.fillStyle = '#5f4f3c'; g.textAlign = 'left';
      if (v) {
        g.fillText('剖面：同一层岩层在断层两侧的高低', 8, 16);
        const PX = (x) => 12 + ((x - XL) / (XR - XL)) * (w - 24), PY = (y) => hh - 18 - (y / 0.09) * (hh - 40);
        const tops = [0.022 * d, -0.016 * d, 0];
        [[XL, F1], [F1, F2], [F2, XR]].forEach(([a, b], i) => { let y = 0; for (let k = 0; k < LAYERS.length; k++) { const t = LAYERS[k][1]; g.fillStyle = '#' + LAYERS[k][0].toString(16).padStart(6, '0'); g.fillRect(PX(a) + 1, PY(y + t + tops[i] + 0.016), PX(b) - PX(a) - 2, PY(y + tops[i] + 0.016) - PY(y + t + tops[i] + 0.016)); y += t; } });
        if (S.broken) { g.strokeStyle = '#2a3140'; g.setLineDash([4, 3]); for (const x of [F1, F2]) { g.beginPath(); g.moveTo(PX(x), 20); g.lineTo(PX(x), hh - 16); g.stroke(); } g.setLineDash([]); }
        W.read.innerHTML = tHTML(S.broken ? `已经断开：西边抬升 <b>${(0.022 * d / H0).toFixed(2)} 倍初始岩层总厚度</b>，中间下降 <b>${(0.016 * d / H0).toFixed(2)} 倍</b>（相对位移示意）<br><small>同一层岩层在断层两侧错开了：这就是断层</small>` : `${S.s < 0.05 ? '还没用力' : `岩层被拉紧了（离断开还差 ${Math.max(0, 100 - Math.round((S.s / BREAK) * 100))}%）`}<br><small>力超过岩层能承受的程度，才会断开</small>`);
      } else {
        g.fillText('从上往下看：公路、小河错开了多少', 8, 16);
        const off = 0.05 * d * S.hdir, PX = (x) => 12 + ((x - XL) / (XR - XL)) * (w - 24), mid = hh / 2;
        g.fillStyle = '#d9cfb8'; g.fillRect(12, 24, w - 24, hh - 40); g.strokeStyle = '#2a3140'; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(12, mid); g.lineTo(w - 12, mid); g.stroke(); g.setLineDash([]);
        g.fillStyle = '#6b6e75'; g.fillRect(PX(-0.064), 24, PX(-0.056) - PX(-0.064), mid - 24); g.fillRect(PX(-0.064 + off), mid, PX(-0.056) - PX(-0.064), hh - 16 - mid);
        g.fillStyle = '#5f9fcc'; g.fillRect(PX(0.065), 24, PX(0.075) - PX(0.065), mid - 24); g.fillRect(PX(0.065 + off), mid, PX(0.075) - PX(0.065), hh - 16 - mid);
        W.read.innerHTML = tHTML(S.broken ? `已经断开：水平错开 <b>${(0.05 * d / (XR - XL)).toFixed(2)} 倍初始地块宽度</b>（相对位移示意）<br><small>断层两侧的岩块沿断层水平移动</small>` : `${S.s < 0.05 ? '还没用力' : `岩层被推得绷紧了（离断开还差 ${Math.max(0, 100 - Math.round((S.s / BREAK) * 100))}%）`}<br><small>力超过岩层能承受的程度，才会断开</small>`);
      }
    };
    const currentStatus = () => {
      if (!W) return;
      if (!S.broken || S.slip <= 0) W.ui.status(S.s > 0.15 ? '岩层正在受力，出现细小裂纹，但尚未发生断层错动。' : '岩层还连着。拖动红色受力装置，观察断裂与错动。');
      else if (S.mode !== 'v') W.ui.status('当前：两侧岩块沿断层水平错开，横穿断层的公路、小河也被错开。卸载不会撤销已经发生的滑移。');
      else if (S.e <= 0) W.ui.status('当前：岩层已断裂错动，西边相对抬升、中间相对下降；侵蚀、堆积阶段刚开始，尚未演示后期地貌。');
      else if (S.e <= 0.7) W.ui.status('当前：断裂错动后的岩块正在经历风化侵蚀与堆积；抬升岩块逐渐被侵蚀，下降岩块逐渐积累泥沙。');
      else W.ui.status('当前：已推进到后期演化示意。抬升岩块经风化侵蚀形成断块山，下降岩块积累泥沙；蓝色水带示意沿断层发育的河流，未模拟沟谷下切。');
      if (S.mode === 'v' && S.e <= 0.7 && S.said.erode) { callout.show(false); calloutT = 0; }
    };
    const drawLog = () => {
      if (!W) return;
      const rows = [], r = (b, t) => rows.push(h('div', { class: 'tl-row' }, h('b', {}, b), h('span', {}, t)));
      if (S.said.strain) r('曾观察到·用力：', '先只是绷紧，出现细小的裂纹，岩层还连着');
      if (S.said.vbreak) r('曾观察到·垂直位移：', '超过限度一下子断开，同一层岩层在断层两侧错开；本例西边岩块相对抬升，中间岩块相对下降');
      if (S.said.erode) r('曾观察到·后期演化：', '抬升的岩块常被风化侵蚀成断块山；相对下降的岩块常形成谷地、低地，积了泥沙；断层沿线岩石破碎，常发育成沟谷、河流');
      if (S.said.hbreak) r('曾观察到·水平位移：', '岩块沿断层水平错开，横穿断层的公路、小河也被错开');
      const gv = S.guess.v, gh = S.guess.hz;
      if (gv != null && S.said.vbreak) rows.push(h('div', { class: 'tl-row' }, h('small', {}, `你猜：${ASK.v[1][gv]}　实际：断开，有的岩块抬升、有的下降`)));
      if (gh != null && S.said.hbreak) rows.push(h('div', { class: 'tl-row' }, h('small', {}, `你猜：${ASK.hz[1][gh]}　实际：被错开`)));
      W.log.replaceChildren(...rows);
      if (S.said.vbreak && S.said.erode && S.said.hbreak) W.ui.unlock();
    };
    const events = () => {
      const v = S.mode === 'v';
      if (S.s > 0.15 && !S.said.strain) { S.said.strain = true; W?.ui.status(`岩层被${v ? '拉紧' : '推得绷紧'}了，看${v ? '侧面' : '两头'}：出现了细小的<b>裂纹</b>，但岩层还连着。再用力。`); drawLog(); }
      if (!S.broken && S.s >= BREAK) { S.broken = true; S.shake = 1; if (v) { S.said.vbreak = true; say1('断开了！两边的岩层错开', 0, H0 + 0.04, ZD); W?.ui.status('超过了岩层能承受的程度，<b>一下子断开</b>，两边沿断裂面错开。本例里西边的岩块相对抬升，中间的岩块相对下降（实际哪块升、哪块降要看具体受力，这里只是一种情形）。对着侧面看，同一层岩层在断层两侧错开了。现在拖<b>演化阶段</b>，看风化侵蚀以后会怎样。'); } else { S.said.hbreak = true; say1('断开了！公路被错开', -0.06, H0 + 0.04, 0); W?.ui.status('断开以后，两侧的岩块沿断层<b>水平</b>错开，横穿断层的公路、小河也被错开了。'); } drawLog(); }
      if (v && S.broken && S.e > 0.7 && !S.said.erode) { S.said.erode = true; say1('沿断层发育的河流示意', F2, H0, ZD); W?.ui.status('风化侵蚀了很久：抬升的岩块被风化侵蚀成陡峭的<b>断块山</b>（像华山）；相对下降的岩块积了泥沙，成了<b>谷地、低地</b>（像渭河平原）；断层沿线岩石破碎，常发育成<b>沟谷、河流</b>。'); drawLog(); }
    };

    // ---- 指针 ----
    const plane = new THREE.Plane(), hit = new THREE.Vector3(), wq = new THREE.Vector3();
    let x0 = 0, s0 = 0;
    const onY = (ray, y) => { block.updateMatrixWorld(); block.localToWorld(wq.set(0, y, 0)); plane.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 1, 0), wq); if (!ray.intersectPlane(plane, hit)) return null; return block.worldToLocal(hit.clone()); };
    const picks = () => (S.mode === 'v' ? plates.map((g) => g.userData.pick) : [handlePick]);
    const pointer = {
      down(rc) {
        const hp = rc.intersectObjects(picks(), false)[0]; if (!hp) return false;
        const g = plates.find((q) => q.userData.pick === hp.object); S.drag = g ? g.userData.sd : 'h';
        const p = onY(rc.ray, 0.03); x0 = p ? p.x : 0; s0 = S.s; document.getElementById('c').style.cursor = 'grabbing'; return true;
      },
      move(rc) {
        const c = document.getElementById('c');
        if (S.drag == null) { if (c) c.style.cursor = rc.intersectObjects(picks(), false).length ? 'grab' : ''; return false; }
        const p = onY(rc.ray, 0.03); if (!p) return true;
        const dx = p.x - x0; if (S.drag === 'h' && !S.broken && Math.abs(dx) > 0.002) S.hdir = Math.sign(dx); const amt = S.drag === 'h' ? (S.hdir * dx) / 0.05 : (S.drag * dx) / 0.03;          // 垂直：往外拉；水平：往旁边推
        S.s = Math.max(0, Math.min(1, s0 + amt)); events(); layout(); return true;
      },
      up() { if (S.drag == null) return false; S.drag = null; document.getElementById('c').style.cursor = ''; return true; },
    };
    const reset = (mode, keep = false) => { if (keep) S.keep[S.mode] = { s: S.s, slip: S.slip, broken: S.broken, e: S.e, hdir: S.hdir }; const K0 = (keep && S.keep[mode]) || { s: 0, slip: 0, broken: false, e: 0, hdir: 1 }; S.mode = mode; S.s = K0.s; S.slip = K0.slip; S.broken = K0.broken; S.e = K0.e; S.hdir = K0.hdir; S.play = false; S.shake = 0; callout.show(false); if (W) { W.time.set(Math.round(S.e * 100)); W.time.el.style.display = mode === 'v' ? '' : 'none'; W.play.textContent = '推进演化'; W.play.style.display = mode === 'v' ? '' : 'none'; const [q, o] = ASK[mode], g = seg(q, o, (_, i) => { S.guess[mode] = i; drawLog(); }, { value: S.guess[mode] ?? -1 }); W.guess.el.replaceWith(g.el); W.guess = g; } layout(); };

    layout();

    return {
      debug: { S, layout, events, reset, cracks },
      group,
      card: false,
      emerge: 'flat',          // 课本的图平放在书页上，模型从它上面长出来、它慢慢淡掉
      size: { w: 0.38, d: 0.16, h: 0.1 },
      view: { elev: 24, azim: 24, lookY: 0.4, frameMargin: 1.08 },
      pointer,
      mount(ui) {
        const modeSeg = seg('哪一种位移', ['垂直位移（拉断）', '水平位移（错开）'], (_, i) => { reset(i ? 'hz' : 'v', true); currentStatus(); }, { value: 0 });
        const time = slider('侵蚀、堆积阶段（无时间标定）', { min: 0, max: 100, value: 0, fmt: (v) => (v ? `阶段 ${v}/100` : '刚开始'), onInput: (v) => { S.e = v / 100; S.play = false; W.play.textContent = '推进演化'; events(); layout(); } });
        const guess = seg(...ASK.v, (_, i) => { S.guess.v = i; drawLog(); }, { value: -1 });
        const acts = buttons([
          { text: '推进演化', onClick: () => { if (!S.broken) { ui.status('先把岩层拉断，再看风化侵蚀。'); return; } S.play = !S.play; acts.btns[0].textContent = S.play ? '停一下' : '推进演化'; } },
          { text: '重来', ghost: true, onClick: () => { ui.relock?.(); S.said = {}; S.guess = {}; S.keep = {}; modeSeg.set(0); reset('v'); drawLog(); ui.status('按住两头的<b>红板</b>往外拉，给岩层加上张力。'); } },
        ]);
        const chart = h('canvas', { class: 'wx-map', width: 320, height: 140 }), read = h('div', { class: 'read-out' }), log = h('div', { class: 'timeline' });
        ui.controls.append(h('div', { class: 'bar-title' }, '断层两侧'), chart, read, h('div', { class: 'note' }, '本例演示突然破裂和滑动；断层也可能缓慢蠕滑。位移仅为相对尺度示意，不对应一次地震的真实位移。垂直模式仅示意垂直错动分量，断层面倾角及接触关系未模拟；演化阶段不代表华山、渭河平原的形成用时。'), modeSeg.el, time.el, acts.el, guess.el);
        ui.data.append(h('div', { class: 'bar-title' }, '你看到了什么'), log);
        W = { ui, chart, read, log, time, guess, play: acts.btns[0] };
        ui.status('这是一块一层层的岩层（最上面是地面）。按住两头的<b>红板</b>往外拉，给它加上张力。');
        layout(); drawLog();
      },
      update(dt) {
        labels.forEach((l) => l.tick(dt));
        if (calloutT > 0) { calloutT -= dt; if (calloutT <= 0) callout.show(false); }
        if (S.shake > 0) { S.shake = Math.max(0, S.shake - dt * 1.6); layout(); }          // 断开那一下，整块地震一震
        if (S.play) { S.e = Math.min(1, S.e + dt / 10); W?.time.set(Math.round(S.e * 100)); if (S.e >= 1) { S.play = false; if (W) W.play.textContent = '推进演化'; } events(); layout(); }
      },
    };
  },
};

// 断层蠕滑观测参见 USGS：https://earthquake.usgs.gov/research/eqproc/grdmotion.php
