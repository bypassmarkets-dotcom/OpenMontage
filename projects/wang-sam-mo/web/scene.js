// 3D terrain map of Wang Sam Mo district, Udon Thani — deterministic timeline renderer.
import * as THREE from './vendor/three/three.module.js';

const S = window.STORY;
// CFG is set by studio.html (theme, format, layers). Without it every value below is the original film's.
const CFG = window.MAPCFG || {};
const T = CFG.theme || {};
const W = CFG.width || 1080, H = CFG.height || 1920;
const hex = (k, d) => T[k] ?? d;
const rgb = (k, d) => { if (!T[k]) return new THREE.Vector3(...d); const n = parseInt(T[k].slice(1), 16); return new THREE.Vector3((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255); };
const $ = id => document.getElementById(id);

const canvas = $('gl');
const QS = new URLSearchParams(location.search);
const CS = parseFloat(QS.get('cs') || '1');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: QS.get('aa') !== '0', preserveDrawingBuffer: true });
renderer.setPixelRatio(CS);
renderer.setSize(W, H, false);
renderer.setClearColor(hex('background', 0x07151f), 1);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, W / H, 0.4, 1200);

const map = await (await fetch('data/map.json')).json();
const { bounds, grid } = map;
const GW = grid.w, GH = grid.h;

// ---------- projection: km, x east, z south (north = -z) ----------
const LON0 = 103.49, LAT0 = 17.015, KX = 106.5, KZ = 110.6;
const VEX = 18, BASE_M = 100;
const xz = (lon, lat) => [(lon - LON0) * KX, -(lat - LAT0) * KZ];
const gridAt = (i, j) => grid.values[Math.min(GH - 1, Math.max(0, j)) * GW + Math.min(GW - 1, Math.max(0, i))];
function elevAt(lon, lat) {
  const fx = (lon - bounds.west) / (bounds.east - bounds.west) * (GW - 1);
  const fy = (bounds.north - lat) / (bounds.north - bounds.south) * (GH - 1);
  const ix = Math.max(0, Math.min(GW - 2, Math.floor(fx))), iy = Math.max(0, Math.min(GH - 2, Math.floor(fy)));
  const ux = Math.min(1, Math.max(0, fx - ix)), uy = Math.min(1, Math.max(0, fy - iy));
  return (gridAt(ix, iy) * (1 - ux) + gridAt(ix + 1, iy) * ux) * (1 - uy) + (gridAt(ix, iy + 1) * (1 - ux) + gridAt(ix + 1, iy + 1) * ux) * uy;
}
const hKm = m => (m - BASE_M) * 0.001 * VEX;
const yAt = (lon, lat) => hKm(elevAt(lon, lat));
const clamp01 = x => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => { const u = clamp01((x - a) / (b - a)); return u * u * (3 - 2 * u); };
const easeIO = u => 0.5 - 0.5 * Math.cos(Math.PI * clamp01(u));

// ---------- land group (rises at the start) ----------
const land = new THREE.Group();
scene.add(land);

// ---------- terrain mesh ----------
const X0 = (bounds.west - LON0) * KX, X1 = (bounds.east - LON0) * KX;
const Z0 = -(bounds.north - LAT0) * KZ, Z1 = -(bounds.south - LAT0) * KZ;
const distRing = map.district[0];
function insideDistrict(lon, lat) {
  let ins = false;
  for (let i = 0, j = distRing.length - 1; i < distRing.length; j = i++) {
    const xi = distRing[i][0], yi = distRing[i][1], xj = distRing[j][0], yj = distRing[j][1];
    if (((yi > lat) !== (yj > lat)) && (lon < (xj - xi) * (lat - yi) / (yj - yi) + xi)) ins = !ins;
  }
  return ins;
}
// rasterized inside mask per grid row (fast)
const insideMask = new Float32Array(GW * GH);
for (let j = 0; j < GH; j++) {
  const lat = bounds.north + (bounds.south - bounds.north) * j / (GH - 1);
  const xs = [];
  for (let k = 0; k < distRing.length; k++) {
    const [x1, y1] = distRing[k], [x2, y2] = distRing[(k + 1) % distRing.length];
    if ((y1 > lat) !== (y2 > lat)) xs.push(x1 + (lat - y1) * (x2 - x1) / (y2 - y1));
  }
  xs.sort((a, b) => a - b);
  for (let i = 0; i < GW; i++) {
    const lon = bounds.west + (bounds.east - bounds.west) * i / (GW - 1);
    let c = 0; for (let k = 0; k + 1 < xs.length; k += 2) if (lon > xs[k] && lon < xs[k + 1]) c++;
    insideMask[j * GW + i] = c % 2 === 1 ? 1 : 0;
  }
}

const terrGeo = new THREE.BufferGeometry();
{
  const pos = new Float32Array(GW * GH * 3), ele = new Float32Array(GW * GH), ins = new Float32Array(GW * GH);
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const k = j * GW + i;
    pos[k * 3] = X0 + (X1 - X0) * i / (GW - 1);
    pos[k * 3 + 1] = hKm(grid.values[k]);
    pos[k * 3 + 2] = Z0 + (Z1 - Z0) * j / (GH - 1);
    ele[k] = grid.values[k]; ins[k] = insideMask[k];
  }
  const idx = new Uint32Array((GW - 1) * (GH - 1) * 6); let p = 0;
  for (let j = 0; j < GH - 1; j++) for (let i = 0; i < GW - 1; i++) {
    const a = j * GW + i, b = a + 1, c = a + GW, d = c + 1;
    idx[p++] = a; idx[p++] = c; idx[p++] = b; idx[p++] = b; idx[p++] = c; idx[p++] = d;
  }
  terrGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  terrGeo.setAttribute('elev', new THREE.BufferAttribute(ele, 1));
  terrGeo.setAttribute('inside', new THREE.BufferAttribute(ins, 1));
  terrGeo.setIndex(new THREE.BufferAttribute(idx, 1));
  terrGeo.computeVertexNormals();
}
const terrainMat = new THREE.ShaderMaterial({
  uniforms: { uSun: { value: new THREE.Vector3(0.5, 0.7, 0.4) }, uCam: { value: new THREE.Vector3() },
    uRamp: { value: [[0.07,0.36,0.34],[0.15,0.49,0.37],[0.36,0.61,0.39],[0.66,0.70,0.43],[0.86,0.76,0.52],[0.96,0.91,0.82]].map((d, i) => rgb('ramp' + i, d)) },
    uOutLow: { value: rgb('outsideLow', [0.05,0.13,0.18]) }, uOutHigh: { value: rgb('outsideHigh', [0.17,0.28,0.32]) },
    uFog: { value: rgb('fog', [0.055,0.13,0.18]) } },
  vertexShader: `
    attribute float elev; attribute float inside;
    varying float vElev; varying float vInside; varying vec3 vN; varying vec3 vP;
    void main(){
      vElev=elev; vInside=inside;
      vec4 wp=modelMatrix*vec4(position,1.0);
      vN=normalize(mat3(modelMatrix)*normal);
      vP=wp.xyz;
      gl_Position=projectionMatrix*viewMatrix*wp;
    }`,
  fragmentShader: `
    precision highp float;
    uniform vec3 uSun; uniform vec3 uCam; uniform vec3 uRamp[6]; uniform vec3 uOutLow; uniform vec3 uOutHigh; uniform vec3 uFog;
    varying float vElev; varying float vInside; varying vec3 vN; varying vec3 vP;
    vec3 ramp(float e){
      vec3 c0=uRamp[0], c1=uRamp[1], c2=uRamp[2], c3=uRamp[3], c4=uRamp[4], c5=uRamp[5];
      float t=clamp((e-140.0)/500.0,0.0,1.0);
      if(t<0.2) return mix(c0,c1,t/0.2);
      if(t<0.4) return mix(c1,c2,(t-0.2)/0.2);
      if(t<0.6) return mix(c2,c3,(t-0.4)/0.2);
      if(t<0.8) return mix(c3,c4,(t-0.6)/0.2);
      return mix(c4,c5,(t-0.8)/0.2);
    }
    void main(){
      vec3 n=normalize(vN);
      float ndl=max(dot(n,uSun),0.0);
      float hgl=clamp((vElev-140.0)/500.0,0.0,1.0);
      vec3 colIn=ramp(vElev)*(0.38+0.80*ndl);
      vec3 colOut=mix(uOutLow, uOutHigh, hgl)*(0.42+0.78*ndl);
      vec3 col=mix(colOut,colIn,vInside);
      float c=abs(fract(vElev/25.0)-0.5);
      float w=fwidth(vElev/25.0);
      float line=1.0-smoothstep(0.5-w*1.5,0.5-w*0.25,c);
      col*=mix(1.0,0.74,line*mix(0.55,1.0,vInside));
      float d=length(vP-uCam);
      col=mix(col, uFog, smoothstep(95.0,280.0,d)*0.72);
      // rim light on peaks
      col+=vec3(1.0,0.82,0.55)*pow(hgl,3.0)*0.10*vInside;
      gl_FragColor=vec4(col,1.0);
    }`,
});
land.add(new THREE.Mesh(terrGeo, terrainMat));

// dark base plate for a "map model" feel
{
  const base = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshBasicMaterial({ color: hex('base', 0x081822) }));
  base.rotation.x = -Math.PI / 2; base.position.y = -1.35;
  scene.add(base);
}

// ---------- ribbon builder (horizontal ribbon following points [{x,y,z,u}]) ----------
function makeRibbon(pts, width) {
  const n = pts.length;
  const pos = new Float32Array(n * 2 * 3), uu = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let dx = b.x - a.x, dz = b.z - a.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    const px = -dz * width / 2, pz = dx * width / 2, p = pts[i];
    pos.set([p.x + px, p.y, p.z + pz, p.x - px, p.y, p.z - pz], i * 6);
    uu[i * 2] = p.u; uu[i * 2 + 1] = p.u;
  }
  const idx = [];
  for (let i = 0; i < n - 1; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('u', new THREE.BufferAttribute(uu, 1));
  g.setIndex(idx);
  return g;
}

// ---------- district boundary ribbon (gold) ----------
{
  const pts = []; let cum = 0, prev = null;
  for (const [lon, lat] of distRing) {
    const [x, z] = xz(lon, lat);
    if (prev) cum += Math.hypot(x - prev[0], z - prev[1]);
    prev = [x, z];
    pts.push({ x, y: yAt(lon, lat) + 0.22, z, u: cum });
  }
  const total = cum || 1;
  pts.forEach(p => p.u /= total);
  const outer = new THREE.Mesh(makeRibbon(pts, 0.9), new THREE.MeshBasicMaterial({ color: hex('boundaryGlow', 0xffb347), transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }));
  const inner = new THREE.Mesh(makeRibbon(pts, 0.26), new THREE.MeshBasicMaterial({ color: hex('boundary', 0xffe29a), transparent: true, opacity: 0.98, depthWrite: false, side: THREE.DoubleSide }));
  outer.renderOrder = 3; inner.renderOrder = 4;
  land.add(outer, inner);
}

// ---------- tambon borders (studio only) ----------
const tambonMats = [];
if (CFG.tambons) for (const t of CFG.tambons) {
  const mat = new THREE.MeshBasicMaterial({ color: hex('tambon', 0xffffff), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const m = new THREE.Mesh(makeRibbon(t.ring.map(([lo, la]) => { const [x, z] = xz(lo, la); return { x, y: yAt(lo, la) + 0.2, z, u: 0 }; }), 0.2), mat);
  m.renderOrder = 3; land.add(m); tambonMats.push({ mat, m, a: t.a, b: t.b });
}

// ---------- water polygons ----------
const waterMat = new THREE.MeshBasicMaterial({ color: hex('water', 0x3fd0ee), transparent: true, opacity: 0.92, depthWrite: false, side: THREE.DoubleSide });
{
  const pb = [bounds.west - 0.02, bounds.south - 0.02, bounds.east + 0.02, bounds.north + 0.02];
  let cnt = 0;
  for (const poly of map.waterPolys) {
    const pts = poly.pts;
    if (pts.length < 4) continue;
    let mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9;
    for (const [lo, la] of pts) { mnx = Math.min(mnx, lo); mxx = Math.max(mxx, lo); mny = Math.min(mny, la); mxy = Math.max(mxy, la); }
    if (mxx < pb[0] || mnx > pb[2] || mxy < pb[1] || mny > pb[3]) continue;
    const contour = pts.map(([lo, la]) => new THREE.Vector2(lo, la));
    let tris; try { tris = THREE.ShapeUtils.triangulateShape(contour, []); } catch (e) { continue; }
    const pos = [];
    for (const t of tris) for (const vi of t) {
      const lo = pts[vi][0], la = pts[vi][1]; const [x, z] = xz(lo, la);
      pos.push(x, yAt(lo, la) + 0.14, z);
    }
    if (!pos.length) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const m = new THREE.Mesh(g, waterMat); m.renderOrder = 2; land.add(m); cnt++;
  }
  console.log('water polys rendered', cnt);
}

// ---------- streams ----------
function joinChain(lines) {
  const segs = lines.map(l => l.pts.map(([lo, la]) => [lo, la]));
  // start from northern-most endpoint
  let best = null;
  segs.forEach((s, si) => { for (const end of [0, 1]) { const p = s[end ? s.length - 1 : 0]; if (!best || p[1] > best.p[1]) best = { si, end, p }; } });
  let si = best.si, end = best.end;
  let chain = end ? segs[si].slice().reverse() : segs[si].slice();
  const used = new Set([si]);
  while (used.size < segs.length) {
    const tail = chain[chain.length - 1]; let bi = -1, be = 0, bd = 1e9;
    segs.forEach((s, k) => {
      if (used.has(k)) return;
      for (const e of [0, 1]) { const p = s[e ? s.length - 1 : 0]; const d = Math.hypot(p[0] - tail[0], p[1] - tail[1]); if (d < bd) { bd = d; bi = k; be = e; } }
    });
    if (bi < 0 || bd > 0.01) break;
    used.add(bi); const add = be ? segs[bi].slice().reverse() : segs[bi].slice();
    chain = chain.concat(add.slice(1));
  }
  return chain;
}
function chainToPts(chain, lift) {
  let cum = 0; const pts = []; let prev = null;
  for (const [lo, la] of chain) {
    const [x, z] = xz(lo, la);
    if (prev) cum += Math.hypot(x - prev[0], z - prev[1]);
    prev = [x, z];
    pts.push({ x, y: yAt(lo, la) + lift, z, u: cum });
  }
  const total = cum || 1; pts.forEach(p => p.u /= total);
  return pts;
}

// other named streams — thin cyan
{
  const byName = {};
  for (const l of map.waterLines) { if (!l.name) continue; (byName[l.name] ||= []).push(l); }
  const minorMat = new THREE.MeshBasicMaterial({ color: hex('waterMinor', 0x58d6f2), transparent: true, opacity: 0.62, depthWrite: false, side: THREE.DoubleSide });
  for (const [name, ls] of Object.entries(byName)) {
    if (name === 'ลำพันชาด') continue;
    for (const l of ls) {
      if (l.pts.length < 2) continue;
      const pts = chainToPts(l.pts, 0.12);
      const m = new THREE.Mesh(makeRibbon(pts, 0.11), minorMat); m.renderOrder = 2; land.add(m);
    }
  }
}

// Lam Phan Chat highlight stream — draws along the river during act 5
const streamUniforms = { uProgress: { value: 0 }, uTime: { value: 0 }, uStream: { value: rgb('stream', [0.30,0.86,1.0]) } };
let streamPts = null;
{
  const lines = map.waterLines.filter(l => l.name === 'ลำพันชาด');
  const chain = joinChain(lines);
  streamPts = chainToPts(chain, 0.2);
  console.log('Lam Phan Chat chain', streamPts.length, 'pts, starts', chain[0], 'ends', chain[chain.length - 1]);
  const mat = new THREE.ShaderMaterial({
    uniforms: streamUniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute float u; varying float vU; void main(){ vU=u; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `precision highp float; uniform float uProgress; uniform float uTime; uniform vec3 uStream; varying float vU;
      void main(){ if(vU>uProgress) discard;
        float pulse=fract(vU*22.0-uTime*0.9); float g=smoothstep(0.55,1.0,pulse);
        vec3 c=mix(uStream, vec3(1.0,1.0,1.0), g*0.85);
        gl_FragColor=vec4(c,1.0); }`,
  });
  const glow = new THREE.Mesh(makeRibbon(streamPts, 0.62), new THREE.ShaderMaterial({
    uniforms: streamUniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute float u; varying float vU; void main(){ vU=u; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `precision highp float; uniform float uProgress; varying float vU; void main(){ if(vU>uProgress) discard; gl_FragColor=vec4(0.35,0.85,1.0,0.20); }`,
  }));
  const core = new THREE.Mesh(makeRibbon(streamPts, 0.17), mat);
  glow.renderOrder = 5; core.renderOrder = 6;
  land.add(glow, core);
}

// stream samples (for keeping trees off the highlighted river)
const streamSamples = [];
if (streamPts) for (let i = 0; i < streamPts.length; i += 8) { const p = streamPts[i]; streamSamples.push([p.x, p.z]); }
function nearStream(x, z) { for (const q of streamSamples) { const dx = q[0] - x, dz = q[1] - z; if (dx * dx + dz * dz < 0.55) return true; } return false; }

// ---------- forest (instanced cones inside the district) ----------
const trees = new THREE.Group(); land.add(trees);
{
  const geo = new THREE.ConeGeometry(0.085, 0.42, 5); geo.translate(0, 0.21, 0);
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const N = 7000; const mesh = new THREE.InstancedMesh(geo, mat, N);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(); const col = new THREE.Color();
  let k = 0, guard = 0;
  let seed = 1234567;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  while (k < N && guard++ < 400000) {
    const lon = bounds.west + rnd() * (bounds.east - bounds.west);
    const lat = bounds.south + rnd() * (bounds.north - bounds.south);
    const e = elevAt(lon, lat);
    if (e < 200 || e > 415) continue;
    if (elevAt(lon + 0.006, lat) - e > 45 || elevAt(lon, lat + 0.006) - e > 45) continue;
    if (!insideDistrict(lon, lat)) continue;
    const sl = Math.hypot(elevAt(lon + 0.004, lat) - e, elevAt(lon, lat + 0.004) - e) / 0.004; // m per deg-ish
    const [x, z] = xz(lon, lat);
    if (nearStream(x, z)) continue;
    const s = 0.7 + rnd() * 0.9;
    m4.compose(new THREE.Vector3(x, hKm(e) - 0.05, z), q, sc.set(s, s * (0.9 + rnd() * 0.5), s));
    mesh.setMatrixAt(k, m4);
    col.setHSL(0.41 + rnd() * 0.05, 0.62, 0.035 + rnd() * 0.035); mesh.setColorAt(k, col);
    k++;
  }
  mesh.count = k; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  trees.add(mesh);
  console.log('trees', k);
}

// ---------- clouds ----------
const cloudTex = (() => {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
  for (let i = 0; i < 9; i++) {
    const x = 40 + Math.random() * 176, y = 50 + Math.random() * 34, r = 26 + Math.random() * 30;
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const clouds = [];
{
  let seed = 987654321; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 14; i++) {
    const lon = 103.36 + rnd() * 0.26, lat = 16.90 + rnd() * 0.22;
    const [x, z] = xz(lon, lat);
    const mat = new THREE.SpriteMaterial({ map: cloudTex, transparent: true, opacity: 0, depthWrite: false });
    const sp = new THREE.Sprite(mat); sp.scale.set(6 + rnd() * 5, 2.2 + rnd() * 1.6, 1);
    scene.add(sp);
    clouds.push({ sp, x, z, y: yAt(lon, lat) + 4.2 + rnd() * 2.2, seed: rnd(), a: 0.5 + rnd() * 0.35 });
  }
}

// ---------- birds ----------
const birdTex = (() => {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d');
  g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 7; g.lineCap = 'round';
  g.beginPath(); g.moveTo(10, 20); g.quadraticCurveTo(36, 42, 64, 32); g.quadraticCurveTo(92, 42, 118, 20); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const birds = [];
{
  let seed = 424242; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 8; i++) {
    const mat = new THREE.SpriteMaterial({ map: birdTex, transparent: true, opacity: 0, depthWrite: false });
    const sp = new THREE.Sprite(mat); sp.scale.set(1.5, 0.75, 1); scene.add(sp);
    birds.push({ sp, cx: -6 + rnd() * 14, cz: -8 + rnd() * 14, r: 3 + rnd() * 5, ph: rnd() * 6.28, w: 0.35 + rnd() * 0.3 });
  }
}

// ---------- pins (DOM labels anchored in 3D) ----------
const pinRoot = $('pins');
const pinEls = S.pins.map(p => {
  const el = document.createElement('div'); el.className = 'pin' + (p.kind ? ' ' + p.kind : '');
  el.innerHTML = `<div class="pinLabel">${p.label}</div><div class="pinStem"></div><div class="pinDot"></div>`;
  pinRoot.appendChild(el);
  const [x, z] = xz(p.lon, p.lat);
  return { el, p, x, z, base: yAt(p.lon, p.lat) };
});

// ---------- DOM: captions, heroes, chips ----------
const capEl = $('cap'), capInner = capEl.querySelector('.inner');
const seg = new Intl.Segmenter('th', { granularity: 'word' });
function wordStarts(text) { return [...seg.segment(text)].map(x => x.index).filter(i => i > 0); }
function chunkCaption(text, max = 42) {
  if (text.length <= max) return [text];
  const pieces = []; let rest = text.trim();
  while (rest.length > max) {
    let cut = -1;
    for (let i = Math.min(rest.length - 1, max); i >= Math.max(12, max - 18); i--) { if (rest[i] === ' ') { cut = i; break; } }
    if (cut < 0) { let bi = -1; for (const p of wordStarts(rest)) { if (p <= max) bi = p; } cut = bi > max * 0.5 ? bi : max; }
    pieces.push(rest.slice(0, cut).trim()); rest = rest.slice(cut).trim();
  }
  if (rest) pieces.push(rest);
  return pieces;
}
function balanceLines(text, maxW = 31) {
  if (text.length <= 27) return [text];
  const cands = [];
  for (let i = 1; i < text.length - 1; i++) if (text[i] === ' ') cands.push({ i, space: true });
  const score = (i, space, extra) => {
    const a = text.slice(0, i).trim(), b = text.slice(i).trim(); const m = Math.max(a.length, b.length), d = Math.abs(a.length - b.length);
    if (m > maxW + 7) return null;
    return { a, b, s: d * 10 + (space ? 0 : 14) + Math.max(0, m - maxW) * 12 + extra };
  };
  let best = null;
  for (const c of cands) { const r = score(c.i, true, 0); if (r && (!best || r.s < best.s)) best = r; }
  if (!best) { for (const i of wordStarts(text)) { const r = score(i, false, 0); if (r && (!best || r.s < best.s)) best = r; } }
  return best ? [best.a, best.b] : [text];
}
const captionPieces = [];
for (const [a, b, text] of S.captions) {
  const pieces = chunkCaption(text);
  const totalChars = pieces.reduce((s, x) => s + x.length, 0);
  let t0 = a;
  for (const piece of pieces) {
    const dt = (b - a) * piece.length / totalChars;
    captionPieces.push({ a: t0, b: t0 + dt, text: piece, html: balanceLines(piece).join('<br>') });
    t0 += dt;
  }
}

const heroEl = $('hero');
let heroIdx = -2;
function updateHero(t) {
  let idx = -1;
  for (let i = 0; i < S.heroes.length; i++) { const h = S.heroes[i]; if (t >= h.a - 0.05 && t <= h.b + 0.05) idx = i; }
  if (idx === -1) { heroEl.style.opacity = 0; if (heroIdx !== -1) heroIdx = -1; return; }
  const h = S.heroes[idx];
  if (idx !== heroIdx) {
    heroIdx = idx;
    let cls = '';
    if (h.big) cls += ' big'; if (h.final) cls += ' final'; if (h.main === 'อ.วังสามหมอ') cls += ' heroName';
    heroEl.className = cls.trim();
    heroEl.innerHTML =
      (h.kicker ? `<div class="kicker">${h.kicker}</div>` : '') +
      `<div class="main">${h.main}</div>` +
      (h.main2 ? `<div class="main2">${h.main2}</div>` : '') +
      (h.sub ? `<div class="sub">${h.sub}</div>` : '') +
      (h.stats ? `<div class="stats">${h.stats.map(s => `<span>${s}</span>`).join('')}</div>` : '');
  }
  const fi = smooth(h.a - 0.05, h.a + 0.45, t), fo = 1 - smooth(h.b - 0.35, h.b + 0.05, t);
  const o = fi * fo;
  heroEl.style.opacity = o.toFixed(3);
  heroEl.style.transform = `translateY(${((1 - fi) * 26 - (1 - fo) * 22).toFixed(1)}px) scale(${(0.97 + 0.03 * fi).toFixed(3)})`;
}

const chipsRoot = $('chips');
const chipEls = S.chips.map(c => {
  const el = document.createElement('div');
  let cls = 'chip' + (c.title ? ' title' : '') + (c.no ? ' no' : '');
  if (!c.title && c.text.length > 32) cls += ' xs'; else if (!c.title && c.text.length > 24) cls += ' sm';
  el.className = cls;
  let lead = '';
  if (c.title) lead = '';
  else if (c.n) lead = `<div class="num${c.n.length > 2 ? ' plain' : ''}">${c.n}</div>`;
  else if (c.icon) lead = `<div class="ic">${c.icon}</div>`;
  el.innerHTML = lead + `<span>${c.text}</span>`;
  el.style.top = (c.slot * 78) + 'px';
  chipsRoot.appendChild(el);
  return { el, c };
});
function updateChips(t) {
  for (const { el, c } of chipEls) {
    if (t < c.a - 0.05 || t > c.b + 0.4) { if (el.style.opacity !== '0') { el.style.opacity = '0'; el.style.transform = 'translateX(-24px)'; } continue; }
    const fi = smooth(c.a - 0.05, c.a + 0.32, t), fo = 1 - smooth(c.b - 0.1, c.b + 0.35, t);
    const o = fi * fo;
    el.style.opacity = o.toFixed(3);
    el.style.transform = `translateX(${((1 - fi) * -34).toFixed(1)}px)`;
  }
}

// ---------- timeline ----------
const kf = S.kf;
function camAt(t) {
  let i = 0; while (i < kf.length - 2 && t >= kf[i + 1][0]) i++;
  const A = kf[i], B = kf[i + 1]; const raw = clamp01((t - A[0]) / (B[0] - A[0]));
  const u = A[6] === 'out' ? 1 - (1 - raw) ** 3 : A[6] === 'linear' ? raw : easeIO(raw);
  const L = k => A[k] + (B[k] - A[k]) * u;
  return { lon: L(1), lat: L(2), dist: A[6] ? A[3] * (B[3] / A[3]) ** u : L(3), el: L(4), az: L(5) };
}

const sun = new THREE.Vector3();
const tmpV = new THREE.Vector3();
let ready = false;

function setTime(t) {
  t = Math.max(0, Math.min(S.duration, t));
  // terrain rise
  const rise = Math.max(0.015, easeIO((t - 0.25) / (S.fx.riseSec || 4.4)));
  land.scale.y = rise;

  // camera
  const c = camAt(t);
  const [tx, tz] = xz(c.lon, c.lat);
  const ty = Math.max(0.6, yAt(c.lon, c.lat)) * rise + 1.0;
  const elR = c.el * Math.PI / 180, azR = c.az * Math.PI / 180;
  camera.position.set(tx + c.dist * Math.cos(elR) * Math.sin(azR), ty + c.dist * Math.sin(elR), tz + c.dist * Math.cos(elR) * Math.cos(azR));
  camera.lookAt(tx, ty, tz);
  if (CFG.shift) camera.setViewOffset(W, H, -CFG.shift[0] * W, -CFG.shift[1] * H, W, H);
  camera.updateMatrixWorld();

  // sun & uniforms
  const sunAz = -0.9 + t * 0.004;
  sun.set(Math.cos(sunAz) * 0.62, 0.72, Math.sin(sunAz) * 0.62).normalize();
  terrainMat.uniforms.uSun.value.copy(sun);
  terrainMat.uniforms.uCam.value.copy(camera.position);

  // stream draw
  const sp = easeIO((t - S.fx.streamStart) / (S.fx.streamEnd - S.fx.streamStart));
  streamUniforms.uProgress.value = sp * 1.02;
  streamUniforms.uTime.value = t;

  // forest grows in
  trees.scale.y = Math.max(0.001, easeIO((t - S.fx.treesStart) / (S.fx.treesEnd - S.fx.treesStart)));

  // clouds
  const ca = smooth(S.fx.cloudsStart, S.fx.cloudsStart + 1.6, t) * (1 - smooth(S.fx.cloudsEnd - 1.0, S.fx.cloudsEnd, t));
  for (const cl of clouds) {
    cl.sp.material.opacity = ca * cl.a;
    cl.sp.visible = ca > 0.001;
    const xx = ((cl.x + 38 + t * 0.045 + cl.seed * 20) % 76) - 38;
    cl.sp.position.set(xx, cl.y, cl.z);
  }
  // birds
  const ba = smooth(S.fx.birdsStart, S.fx.birdsStart + 1.4, t) * (1 - smooth(S.fx.birdsEnd - 1.0, S.fx.birdsEnd, t));
  for (const b of birds) {
    const a = b.ph + t * b.w;
    const bx = b.cx + Math.cos(a) * b.r, bz = b.cz + Math.sin(a) * b.r * 0.72;
    const lon = LON0 + bx / KX, lat = LAT0 - bz / KZ;
    b.sp.position.set(bx, yAt(lon, lat) * rise + 5.2 + Math.sin(t * 0.7 + b.ph) * 0.5, bz);
    b.sp.material.opacity = ba * 0.9; b.sp.visible = ba > 0.001;
  }

  for (const tm of tambonMats) {
    const o = smooth(tm.a, tm.a + 0.35, t) * (1 - smooth(tm.b - 0.35, tm.b, t));
    tm.mat.opacity = o * 0.85; tm.m.visible = o > 0.001;
  }

  // pins
  for (const pe of pinEls) {
    const { p } = pe;
    const vis = smooth(p.a, p.a + 0.5, t) * (p.b ? 1 - smooth(p.b - 0.4, p.b, t) : 1);
    if (vis <= 0.001) { pe.el.style.opacity = '0'; continue; }
    tmpV.set(pe.x, pe.base * rise + 0.35, pe.z).project(camera);
    if (tmpV.z > 1) { pe.el.style.opacity = '0'; continue; }
    const px = (tmpV.x * 0.5 + 0.5) * W, py = (-tmpV.y * 0.5 + 0.5) * H;
    pe.el.style.opacity = vis.toFixed(3);
    pe.el.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) translate(-50%,-100%) scale(${(0.9 + 0.1 * vis).toFixed(3)})`;
  }

  // header
  const hd = $('header');
  const hOp = smooth(S.fx.headerIn, S.fx.headerIn + 0.7, t);
  hd.style.opacity = hOp.toFixed(3);
  hd.style.transform = `translateY(${((1 - hOp) * -14).toFixed(1)}px)`;

  // captions
  let cur = null;
  for (const p of captionPieces) { if (t >= p.a - 0.02 && t < p.b + 0.02) { cur = p; break; } }
  if (cur) {
    const o = Math.min(smooth(cur.a - 0.02, cur.a + 0.1, t), 1 - smooth(cur.b - 0.08, cur.b + 0.02, t));
    if (capInner.dataset.k !== cur.text) { capInner.dataset.k = cur.text; capInner.innerHTML = cur.html; }
    capEl.style.opacity = clamp01(o * 1.2).toFixed(3);
  } else {
    capEl.style.opacity = '0';
  }

  updateHero(t);
  updateChips(t);

  renderer.render(scene, camera);
}

window.setTime = t => { setTime(t); return true; };
window.__sceneInfo = { mapPolys: map.waterPolys.length, streamPts: streamPts ? streamPts.length : 0 };

// warm-up + ready
setTime(0);
await document.fonts.ready;
ready = true;
window.__ready = true;

// interactive preview when not in render mode
if (!new URLSearchParams(location.search).has('render')) {
  const q = new URLSearchParams(location.search);
  let t = parseFloat(q.get('t') || '0');
  if (q.has('play')) {
    let last = performance.now();
    const loop = now => { const dt = (now - last) / 1000; last = now; t += dt; if (t > S.duration) t = 0; setTime(t); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  } else setTime(t);
}
