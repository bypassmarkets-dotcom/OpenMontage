// Satellite look for studio clips: Sentinel-2 imagery on terrain, light baked by studio/bake_sat.py.
// Same contract as scene.js: reads STORY + MAPCFG, exposes setTime(t) and __ready.
import * as THREE from './vendor/three/three.module.js';

const S = window.STORY, C = window.MAPCFG, W = C.width, H = C.height, q = new URLSearchParams(location.search);
const $ = id => document.getElementById(id), c01 = x => Math.min(1, Math.max(0, x));
const smooth = (a, b, t) => { const u = c01((t - a) / (b - a)); return u * u * (3 - 2 * u); }, io = u => .5 - .5 * Math.cos(Math.PI * c01(u));
const M = await (await fetch('sat/meta.json')).json(), { OUT, IN, VEX } = M, KX = 106.5, KZ = 110.6, LON = 103.49, LAT = 17.015, BASE = 150;
const xz = (o, a) => [(o - LON) * KX, -(a - LAT) * KZ];

// ---------- baked data ----------
const buf = async n => (await fetch('sat/' + n)).arrayBuffer();
const loader = new THREE.TextureLoader(), img = async n => { const t = await loader.loadAsync('sat/' + n); t.flipY = false; t.anisotropy = +(q.get('an') || 1); return t; };
const [dO, dI, ln, sO, sI, lO, lI, vO, vI, tb] = await Promise.all([buf('dem_out.bin'), buf('dem_in.bin'), buf('lines.bin'), ...['sat_out.jpg', 'sat_in.jpg', 'lit_out.png', 'lit_in.png', 'veg_out.png', 'veg_in.png', 'tambon.png'].map(img)]);
const demO = new Float32Array(dO), demI = new Float32Array(dI);
const lines = new THREE.DataTexture(new Uint16Array(ln), M.inShape[1], M.inShape[0], THREE.RGBAFormat, THREE.HalfFloatType);
lines.minFilter = lines.magFilter = THREE.LinearFilter; lines.needsUpdate = true;
tb.minFilter = tb.magFilter = THREE.NearestFilter; tb.generateMipmaps = false;
function samp(a, [h, w], b, o, l) {
  const x = c01((o - b.w) / (b.e - b.w)) * (w - 1.001), y = c01((b.n - l) / (b.n - b.s)) * (h - 1.001), i = x | 0, j = y | 0, u = x - i, v = y - j, k = j * w + i;
  return (a[k] * (1 - u) + a[k + 1] * u) * (1 - v) + (a[k + w] * (1 - u) + a[k + w + 1] * u) * v;
}
function yAt(o, l) {
  const e = Math.min((o - IN.w) / (IN.e - IN.w), (IN.e - o) / (IN.e - IN.w), (IN.n - l) / (IN.n - IN.s), (l - IN.s) / (IN.n - IN.s)), k = smooth(0, .03, e);
  return ((k < 1 ? samp(demO, M.outShape, OUT, o, l) * (1 - k) : 0) + (k > 0 ? samp(demI, M.inShape, IN, o, l) * k : 0) - BASE) * VEX / 1000;
}

// ---------- one grid, dense over the district ----------
const axis = (a, b, c, d, n, m) => [...Array(m).keys()].map(i => a + (b - a) * i / m).concat([...Array(n).keys()].map(i => b + (c - b) * i / n), [...Array(m + 1).keys()].map(i => c + (d - c) * i / m));
const gx = axis(OUT.w, IN.w, IN.e, OUT.e, 480, 80), gy = axis(OUT.n, IN.n, IN.s, OUT.s, 560, 80), nx = gx.length, ny = gy.length;
const pos = new Float32Array(nx * ny * 3), idx = new Uint32Array((nx - 1) * (ny - 1) * 6);
for (let j = 0, p = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const [x, z] = xz(gx[i], gy[j]); pos[p++] = x; pos[p++] = yAt(gx[i], gy[j]); pos[p++] = z; }
for (let j = 0, p = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i; idx.set([a, a + nx, a + 1, a + 1, a + nx, a + nx + 1], p); p += 6; }

const R = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true, alpha: true, preserveDrawingBuffer: true });
const SS = +(q.get('ss') || 1); R.setPixelRatio(SS); R.setSize(W, H, false); R.outputColorSpace = THREE.LinearSRGBColorSpace; R.setClearColor(0, 0);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(C.lens, W / H, 2, 900);
const col = k => { const n = parseInt(C.theme[k].slice(1), 16); return new THREE.Vector3((n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); };
const box = b => new THREE.Vector4(b.w, b.s, b.e, b.n), v = x => ({ value: x });
const U = { sO: v(sO), sI: v(sI), lO: v(lO), lI: v(lI), vO: v(vO), vI: v(vI), lines: v(lines), tb: v(tb), bO: v(box(OUT)), bI: v(box(IN)), eye: v(new THREE.Vector3()), fwd: v(new THREE.Vector2()), pr: v(SS * Math.min(W, H) / 1080),
  sweep: v(0), focus: v(0), rise: v(1), river: v(0), riverOn: v(0), tl: v(0), ta: v(new Float32Array(8)),
  cB: v(col('border')), cG: v(col('glow')), cT: v(col('tambon')), cS: v(col('stream')), cH: v(col('haze')), cO: v(col('outside')) };
const mat = new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, blending: THREE.NoBlending,
  vertexShader: 'varying vec3 P;uniform float rise;void main(){P=position;P.y*=rise;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}',
  fragmentShader: `precision highp float;varying vec3 P;uniform sampler2D sO,sI,lO,lI,vO,vI,lines,tb;uniform vec4 bO,bI;uniform vec3 eye,cB,cG,cT,cS,cH,cO;uniform vec2 fwd;uniform float pr,sweep,focus,rise,river,riverOn,tl,ta[8];
vec2 at(vec2 l,vec4 b){return vec2((l.x-b.x)/(b.z-b.x),(b.w-l.y)/(b.w-b.y));}
vec3 sat(vec3 c,float s){return mix(vec3(dot(c,vec3(.3,.59,.11))),c,s);}
float stroke(float d,float aa,float w){return 1.-smoothstep((w-.5)*pr,(w+.5)*pr,abs(d)/aa);}
void main(){
  vec2 l=vec2(${LON}+P.x/${KX},${LAT}-P.z/${KZ}),a=at(l,bI),b=at(l,bO),e=min(a,1.-a);float k=smoothstep(0.,.03,min(e.x,e.y));
  vec4 L=texture2D(lines,clamp(a,0.,1.));float d=mix(9.,L.r,k),aa=max(fwidth(d),1e-4),ins=1.-smoothstep(-aa,aa,d);
  vec3 S=mix(mix(texture2D(sO,b).rgb,texture2D(sI,a,.3).rgb,k),mix(texture2D(sO,b,2.5).rgb,texture2D(sI,a,3.5).rgb,k),.42);
  vec3 T=mix(texture2D(lO,b).rgb,texture2D(lI,a).rgb,k);vec2 V=mix(texture2D(vO,b).rg,texture2D(vI,a).rg,k);
  S=mix(S,vec3(.56,.50,.40),smoothstep(.40,.85,dot(S,vec3(.333)))*.5);
  float ao=mix(1.,pow(T.r,1.6),rise),sh=mix(1.,T.g,rise),nl=mix(1.,V.g*2.5,rise),w=smoothstep(.35,.65,T.b);
  vec3 c=pow(S,vec3(1.25))*vec3(.88,1.02,.99);c=mix(c,c*vec3(.72,1.10,.80),smoothstep(.45,.9,V.r));c=sat(c,.80)*1.24;
  c=mix(c,vec3(.06,.245,.28),w*.85);
  vec3 vw=normalize(eye-P);float fr=pow(1.-max(vw.y,0.),3.);
  c*=vec3(1.22,1.02,.80)*nl*mix(.12,1.,sh)+vec3(.30,.38,.50)*ao;c+=w*fr*vec3(.9,.62,.42)*.5;
  // the rest of the map falls into dusk as the district is picked out
  vec3 o=mix(c,sat(c,.45)*cO*1.12,focus);c=mix(o,c*mix(1.,1.06,focus),ins);
  vec2 g=P.xz-vec2(0.,-1.4);float an=fract(atan(g.x,-g.y)/6.2832+1.),on=smoothstep(an-.004,an+.004,sweep),head=exp(-abs(sweep-an)*70.)*step(.001,sweep)*(1.-smoothstep(1.,1.12,sweep));
  c+=cG*exp(-abs(d)/.32)*(.24*on+head*1.4);c=mix(c,cB,stroke(d,aa,1.9+head*2.)*max(on,min(1.,head*2.)));
  if(tl>0.){int id=int(texture2D(tb,a).r*255./30.+.5);float hi=0.;for(int i=1;i<8;i++)if(i==id)hi=ta[i];c=mix(c,mix(c*vec3(.50,.54,.60),c*1.12+cG*.12,hi),tl*ins);
    float ta_=max(fwidth(L.g),1e-4);c=mix(c,cT,stroke(L.g,ta_,1.5)*ins*smoothstep(.35,.8,-d)*tl*.9);}
  if(riverOn>0.&&k>0.){float ra=max(fwidth(L.b),1e-4),r=smoothstep(L.a-.004,L.a+.004,river),rh=exp(-abs(river-L.a)*90.);
    c=mix(c,c*.72,exp(-L.b/.55)*r*riverOn*.6);c+=cS*exp(-L.b/.16)*(r*.35+rh*.9)*riverOn;c=mix(c,cS,stroke(L.b,ra,2.6)*r*riverOn);}
  float dep=dot(g,fwd),r=length(g);
  c=mix(c,cH,smoothstep(18.,56.,dep)*(1.-ins)*.92);c=mix(c,vec3(.085,.12,.165),smoothstep(30.,72.,abs(dot(g,vec2(-fwd.y,fwd.x))))*(1.-smoothstep(0.,40.,dep))*.85*(1.-ins));
  c=mix(c,vec3(.085,.12,.165),smoothstep(20.,58.,-dep)*(1.-ins));
  c=c/(c*.22+.86);float A=1.-smoothstep(34.,60.,dep)*(1.-ins);gl_FragColor=vec4(clamp(c,0.,1.)*A,A);
}` });
const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(new THREE.BufferAttribute(idx, 1));
const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; scene.add(mesh);

// ---------- text ----------
const el = (cls, html, root) => { const e = document.createElement('div'); e.className = cls; e.innerHTML = html; root.appendChild(e); return e; };
const pins = S.pins.map(p => { const [x, z] = xz(p.lon, p.lat); return { p, x, z, y: yAt(p.lon, p.lat), e: el('pin' + (p.kind === 'area' ? ' area' : ''), `<div class="pinLabel">${p.label}</div><div class="pinStem"></div><div class="pinDot"></div>`, $('pins')) }; });
const heroes = S.heroes.map(h => ({ h, e: el('hero', ['kicker', 'main', 'main2', 'sub'].map(k => h[k] ? `<div class="${k}">${h[k]}</div>` : '').join(''), $('hero')) })); $('hero').style.opacity = 1;
const fade = (a, b, t) => smooth(a, a + .45, t) * (1 - smooth(b - .3, b, t)), tmp = new THREE.Vector3(), kf = S.kf, fx = S.fx;

function camAt(t) {
  let i = 0; while (i < kf.length - 2 && t >= kf[i + 1][0]) i++;
  const A = kf[i], B = kf[i + 1], raw = c01((t - A[0]) / (B[0] - A[0])), u = A[6] === 'out' ? 1 - (1 - raw) ** 3 : A[6] === 'linear' ? raw : io(raw), m = n => A[n] + (B[n] - A[n]) * u;
  return [m(1), m(2), A[3] * (B[3] / A[3]) ** u, m(4), m(5)];
}
function setTime(t) {
  t = Math.min(S.duration, Math.max(0, t));
  const [lon, lat, dist, el_, az_] = camAt(t), [x, z] = xz(lon, lat), e = el_ * Math.PI / 180, az = az_ * Math.PI / 180, y = Math.max(0, yAt(lon, lat));
  U.rise.value = .25 + .75 * io(t / fx.riseSec); U.focus.value = io((t - .3) / 1.6); U.sweep.value = 1.25 * io((t - .2) / 2.2);
  cam.position.set(x + dist * Math.cos(e) * Math.sin(az), y + dist * Math.sin(e), z + dist * Math.cos(e) * Math.cos(az)); cam.lookAt(x, y, z);
  cam.setViewOffset(W, H, -C.shift[0] * W, -C.shift[1] * H, W, H); cam.updateMatrixWorld(); U.eye.value.copy(cam.position); U.fwd.value.set(-Math.sin(az), -Math.cos(az));
  U.river.value = 1.02 * io((t - fx.streamStart) / (fx.streamEnd - fx.streamStart)); const shot = C.shots.find(s => t >= s.a && t < s.b) || C.shots.at(-1); U.riverOn.value = fx.streamStart >= shot.a && fx.streamStart < shot.b ? 1 : 0;
  U.tl.value = 0; U.ta.value.fill(0);
  for (const b of C.tambons) { const n = M.tambons.indexOf(b.code) + 1; U.tl.value = Math.max(U.tl.value, fade(b.a - .5, b.b, t)); U.ta.value[n] = smooth(b.a, b.a + .25, t) * (1 - .75 * smooth(b.a + .45, b.a + 1.1, t)) * (1 - smooth(b.b - .3, b.b, t)); }
  for (const { p, x, y, z, e } of pins) {
    const o = smooth(p.a, p.a + .4, t) * (1 - smooth(p.b - .3, p.b, t)); e.style.opacity = o.toFixed(3); if (o < .001) continue;
    tmp.set(x, y * U.rise.value + .15, z).project(cam); e.style.transform = `translate(${((tmp.x * .5 + .5) * W).toFixed(2)}px,${((-tmp.y * .5 + .5) * H).toFixed(2)}px) translate(-50%,-100%) translateY(${((1 - o) * 14).toFixed(1)}px)`;
  }
  heroes.forEach(({ h, e }) => { const o = fade(h.a, h.b, t); e.style.opacity = o.toFixed(3); e.style.visibility = o < .001 ? 'hidden' : 'visible'; e.style.transform = `translateY(${((1 - smooth(h.a, h.a + .45, t)) * 24).toFixed(1)}px)`; });
  $('credit').style.opacity = smooth(C.shots.at(-1).a + .3, C.shots.at(-1).a + .9, t).toFixed(3);
  R.render(scene, cam);
}
window.setTime = t => { setTime(t); return true; };
setTime(0); await document.fonts.ready; window.__ready = true;
if (!q.has('render')) { let t = +(q.get('t') || 0), last = performance.now(); const go = n => { t = (t + (n - last) / 1000) % S.duration; last = n; setTime(t); requestAnimationFrame(go); }; q.has('play') ? requestAnimationFrame(go) : setTime(t); }
