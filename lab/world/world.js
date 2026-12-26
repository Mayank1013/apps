// App world: an edgeless, living landscape where every app is a small town.
// Real-time three.js scene: procedural terrain, water shader, sun bar, people, boats, sheep, birds, fish.
import * as THREE from 'three';
import { MapControls } from './lib/MapControls.js';
import { mergeGeometries } from './lib/BufferGeometryUtils.js';
import { SimplexNoise } from './lib/SimplexNoise.js';

const $ = id => document.getElementById(id);
const MOBILE = matchMedia('(max-width: 760px)').matches || navigator.maxTouchPoints > 1 && innerWidth < 1000;
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const Q = new URLSearchParams(location.search);

// ---------- seeded randomness ----------
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const rnd = mulberry(20261226);
const R = (a, b) => a + (b - a) * rnd();
const simplex = new SimplexNoise({ random: mulberry(7) });
const n2 = (x, y) => simplex.noise(x, y);
const fbm = (x, y, o = 4) => { let s = 0, a = 1, f = 1, t = 0; for (let i = 0; i < o; i++) { s += a * n2(x * f, y * f); t += a; a *= .5; f *= 2.03; } return s / t; };
const ridge = (x, y, o = 5) => { let s = 0, a = 1, f = 1, t = 0; for (let i = 0; i < o; i++) { s += a * (1 - Math.abs(n2(x * f, y * f))); t += a; a *= .5; f *= 2.1; } return s / t; };
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

// ---------- apps and towns ----------
const BASE = 'https://mayank1013.github.io/apps/';
const APPS = [
  { k: 'complaints-snapshot', n: 'Complaints Snapshot', t: 'Prototype', d: 'Case workspace prototype for the SRO team.', c: '#2f7de1', town: 'Town hall', w: 'The glass-domed town hall in the middle of the valley.', x: 0, z: 8 },
  { k: 'complaint-predictor', n: 'Complaint Predictor', t: 'Prototype', d: 'Complaint predictor and forecaster for servicing.', c: '#f0ad1f', town: 'Observatory', w: 'The hilltop observatory, with wind turbines turning beside it.', x: -64, z: -18 },
  { k: 'vrm-concept', n: 'VRM concept', t: 'Concept', d: 'Interactive vision of the Virtual Relationship Manager.', c: '#e03a33', town: 'Lighthouse harbour', w: 'The harbour on the southern cape, under the lighthouse.', x: 58, z: 86 },
  { k: 'hdfc-life-vrm', n: 'HDFC Life VRM', t: 'Concept', d: 'First version of the VRM vision experience.', c: '#93b51c', town: 'Market village', w: 'The market village by the river, with its stalls.', x: 48, z: 14 },
  { k: 'variable-pcvc', n: 'Variable PCVC', t: 'Concept', d: 'Conversational verification call, as a click-through deck.', c: '#d14f7a', town: 'Radio station', w: 'The radio station on the eastern ridge.', x: 74, z: -40 },
  { k: 'agent-quality-score', n: 'Agent quality score', t: 'Concept', d: 'Agent quality score and new business controls.', c: '#4a7fe0', town: 'Arena', w: 'The arena in the western meadows.', x: -48, z: 44 },
  { k: 'download', n: 'Download', t: 'Files', d: 'Files made by Claude, ready to download.', c: '#3fa37f', town: 'Port', w: 'The port on the south coast, with cranes and crates.', x: -12, z: 84 },
  { k: 'hello', n: 'Hello', t: 'Test', d: 'Test app that proves the publish pipeline works.', c: '#2f7a5f', town: 'Terrace farm', w: 'The farm on the terraced slopes below the peaks.', x: -26, z: -46 },
];
const REEF = { x: 18, z: 128 };

// ---------- terrain field ----------
const SIZE = 520, HALF = SIZE / 2;
const RIVER = [[8, -110], [2, -80], [-6, -55], [6, -30], [22, -8], [30, 20], [24, 48], [36, 70], [40, 104]];
function segD(px, pz, ax, az, bx, bz) { const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz; const t = L ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / L)) : 0; return Math.hypot(px - ax - t * dx, pz - az - t * dz); }
function riverD(x, z) { let d = 1e9; for (let i = 0; i < RIVER.length - 1; i++) d = Math.min(d, segD(x, z, ...RIVER[i], ...RIVER[i + 1])); return d; }
function landMask(x, z) {
  // main island plus a ring of distant islands; ocean beyond
  const wx = x + 28 * fbm(x * .006, z * .006, 3), wz = z + 28 * fbm(x * .006 + 9, z * .006 + 9, 3);
  const d = Math.hypot(wx * 0.92, (wz + 8) * 1.05);
  let m = 1 - sstep(105, 150, d);
  for (const [ix, iz, r] of [[150, 40, 30], [-160, 10, 38], [110, -170, 40], [-130, -160, 46], [60, 170, 22], [-90, 150, 26], [200, -60, 34], [-210, -70, 30]]) {
    const di = Math.hypot(wx - ix, wz - iz); m = Math.max(m, 1 - sstep(r * .55, r, di));
  }
  // southern cape for the lighthouse and a bay for the port
  m = Math.max(m, 1 - sstep(10, 22, Math.hypot(x - 58, z - 90)));
  m = Math.max(m, 1 - sstep(14, 26, Math.hypot(x + 12, z - 80)));
  m *= sstep(8, 20, Math.hypot(x - 18, z - 120)); // keep the reef offshore
  return m;
}
const TERR = [];
function townFlat(x, z, h) {
  for (const a of APPS) {
    const d = Math.hypot(x - a.x, z - a.z); const k = 1 - sstep(9, 22, d);
    if (k > 0) h = lerp(h, a.base, k);
  }
  return h;
}
function rawH(x, z) {
  const m = landMask(x, z);
  const rolling = 3 + 4 * fbm(x * .012, z * .012, 4) + 2 * fbm(x * .04, z * .04, 2);
  const north = sstep(-20, -110, z + 25 * fbm(x * .01, 3.3, 2));
  const mtn = north * (8 + 62 * Math.pow(ridge(x * .011 + 4, z * .011 + 1, 5), 2.2)) * sstep(130, 60, Math.abs(x) - 10);
  const hills = 9 * Math.max(0, fbm(x * .02 + 7, z * .02, 3)) + 7 * (1 - sstep(10, 28, Math.hypot(x + 64, z + 18))) + 8 * (1 - sstep(10, 26, Math.hypot(x - 74, z + 40)));
  let land = rolling + mtn + hills;
  // terraces on the slope below the farm
  const tk = 1 - sstep(16, 34, Math.hypot(x + 26, z + 52));
  if (tk > 0) { const st = 1.6; const q = Math.floor(land / st) * st + st * sstep(.8, 1, (land / st) % 1); land = lerp(land, q, tk); }
  // shore: rocky cliff edge on most coasts, beaches in a few places
  const beach = sstep(.25, .6, fbm(x * .02 + 30, z * .02, 2));
  const shore = sstep(0.0, lerp(0.12, 0.35, beach), m);
  let h = m > 0.02 ? lerp(lerp(-1.5, 1.6, sstep(0, .05, m)), land, shore) : -1.5;
  // sea floor
  const deep = -2 - 22 * (1 - sstep(0, .02, m)) * sstep(0, 1, 1 - m);
  if (m < 0.03) h = Math.min(h, lerp(-1.6, -18 - 6 * fbm(x * .02, z * .02, 2), sstep(0.03, 0, m) * 1));
  // reef shelf
  const rd = Math.hypot(x - REEF.x, z - REEF.z);
  if (rd < 34) h = lerp(h, -7 + 2.5 * fbm(x * .08, z * .08, 3), 1 - sstep(18, 34, rd));
  // river channel
  const dr = riverD(x, z);
  if (m > .1) { const low = 1 - sstep(4, 16, dr); h = lerp(h, Math.min(h, 1.6), low); if (dr < 4.5) h = Math.min(h, lerp(-1.4, h, sstep(1.5, 4.5, dr))); }
  return h;
}
for (const a of APPS) {
  // base height of each town from its neighbourhood, kept above water
  let s = 0; for (let i = 0; i < 8; i++) s += rawH(a.x + Math.cos(i) * 6, a.z + Math.sin(i) * 6);
  a.base = Math.max(1.8, s / 8);
}
const H = (x, z) => townFlat(x, z, rawH(x, z));

// ---------- renderer, scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: Q.has('shot') });
renderer.setPixelRatio(Math.min(devicePixelRatio, MOBILE ? 1.5 : 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
$('vp').append(renderer.domElement);
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xdfe9e6, 220, 620);
const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.5, 3000);
camera.position.set(40, 150, 230);
const controls = new MapControls(camera, renderer.domElement);
controls.target.set(0, 0, 20); controls.enableDamping = true; controls.dampingFactor = .08;
controls.minDistance = 22; controls.maxDistance = 330; controls.maxPolarAngle = 1.32; controls.minPolarAngle = .25;
controls.screenSpacePanning = false; controls.zoomToCursor = true;

// ---------- lights ----------
const hemi = new THREE.HemisphereLight(0xdfefff, 0x6b7a4a, .8); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 2.6); sun.castShadow = true;
const SM = MOBILE ? 1024 : 2048; sun.shadow.mapSize.set(SM, SM);
Object.assign(sun.shadow.camera, { left: -150, right: 150, top: 150, bottom: -150, near: 1, far: 900 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.6; scene.add(sun); scene.add(sun.target);

// ---------- sky ----------
const skyU = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, sunCol: { value: new THREE.Color() }, under: { value: 0 } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
  vertexShader: `varying vec3 vd; void main(){ vd=normalize((modelMatrix*vec4(position,1.)).xyz-cameraPosition); gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); gl_Position.z=gl_Position.w; }`,
  fragmentShader: `uniform vec3 top,hor,sunDir,sunCol; uniform float under; varying vec3 vd;
   void main(){ float h=clamp(vd.y,0.,1.); vec3 c=mix(hor,top,pow(h,.55)); float s=max(dot(normalize(vd),normalize(sunDir)),0.);
    c+=sunCol*(pow(s,600.)*2.5+pow(s,12.)*.25); if(vd.y<0.) c=mix(hor,hor*.92,clamp(-vd.y*3.,0.,1.)); gl_FragColor=vec4(c,1.); }`
}));
sky.frustumCulled = false; scene.add(sky);

// ---------- terrain mesh ----------
const SEG = MOBILE ? 300 : 460;
const tg = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG); tg.rotateX(-Math.PI / 2);
const tp = tg.attributes.position, tcols = new Float32Array(tp.count * 3);
const C = h => new THREE.Color(h);
const G1 = C('#8dbd4c'), G2 = C('#6fa23c'), G3 = C('#a9cf5e'), G4 = C('#5d8f35'), SNOW = C('#f3f4f1'), ROCK = C('#8f8a80'), ROCK2 = C('#6e6a63'), SAND = C('#e6d6a6'), SEAB = C('#d8c79a'), DEEPB = C('#5b8f86');
const CROPS = [C('#d9c35a'), C('#9ccb52'), C('#c9a64a'), C('#b5d36a'), C('#e2b860')];
const tmp = new THREE.Color();
for (let i = 0; i < tp.count; i++) {
  const x = tp.getX(i), z = tp.getZ(i), h = H(x, z); tp.setY(i, h);
}
tg.computeVertexNormals();
const tn = tg.attributes.normal;
for (let i = 0; i < tp.count; i++) {
  const x = tp.getX(i), z = tp.getZ(i), h = tp.getY(i), slope = 1 - tn.getY(i);
  const nA = fbm(x * .05, z * .05, 2), nB = fbm(x * .015 + 3, z * .015, 2);
  tmp.copy(G1).lerp(G2, sstep(-.3, .5, nA)).lerp(G3, sstep(.1, .6, nB) * .7);
  if (h > 2 && nA < -.35) tmp.lerp(G4, .5);
  // terraced fields: stripes by height
  const tk = 1 - sstep(16, 32, Math.hypot(x + 26, z + 52));
  if (tk > 0 && slope < .25) { const band = Math.floor(h / 1.6) % CROPS.length; tmp.lerp(CROPS[(band + 5) % 5], tk * .9); }
  // patchwork fields in the valley
  const fx = Math.floor((x + 400) / 9), fz = Math.floor((z + 400) / 7);
  const pf = fbm(fx * .7, fz * .7, 1);
  if (h > 1.5 && h < 10 && slope < .12 && pf > .35 && riverD(x, z) > 8) tmp.lerp(CROPS[(fx * 7 + fz * 3) % 5], .75);
  if (slope > .38) tmp.lerp(ROCK, sstep(.38, .6, slope));
  if (h > 28) tmp.lerp(SNOW, sstep(28, 38, h + 8 * nA) * (slope > .75 ? .5 : 1));
  if (h > 24 && h < 34 && slope > .45) tmp.lerp(ROCK2, .4);
  if (h < 2.2 && h > -.2) tmp.lerp(SAND, sstep(2.2, .6, h) * (slope < .35 ? 1 : .2));
  if (h < 1.4 && slope > .3 && h > -1.6) tmp.lerp(ROCK2, .65);
  if (h <= -.2) tmp.copy(SEAB).lerp(DEEPB, sstep(-1, -14, h));
  tcols[i * 3] = tmp.r; tcols[i * 3 + 1] = tmp.g; tcols[i * 3 + 2] = tmp.b;
}
tg.setAttribute('color', new THREE.BufferAttribute(tcols, 3));
const timeU = { value: 0 }, underU = { value: 0 };
const terrMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .96, metalness: 0 });
terrMat.onBeforeCompile = s => {
  s.uniforms.uTime = timeU; s.uniforms.uUnder = underU;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
   varying vec3 vW; uniform float uTime,uUnder;
   float hsh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
   float caus(vec2 p){ vec2 q=p*.35; float c=0.; for(int i=0;i<3;i++){ q+=vec2(sin(q.y*1.7+uTime*.6),cos(q.x*1.3-uTime*.5)); c+=.5/length(fract(q)-.5+.001);} return c; }`)
    .replace('#include <color_fragment>', `#include <color_fragment>
   float sp=hsh(floor(vW.xz*6.)); diffuseColor.rgb*=.93+.1*sp;
   if(vW.y<0.){ float d=clamp(-vW.y/14.,0.,1.); diffuseColor.rgb+= vec3(.9,1.,.95)*clamp(caus(vW.xz)-2.2,0.,1.5)*.18*(1.-d); }`);
};
const terrain = new THREE.Mesh(tg, terrMat); terrain.receiveShadow = true; terrain.castShadow = true; scene.add(terrain);

// heightmap texture for the water shader (depth below sea level)
const HM = 256, hmData = new Uint8Array(HM * HM * 4);
for (let j = 0; j < HM; j++) for (let i = 0; i < HM; i++) {
  const x = -HALF + (i + .5) / HM * SIZE, z = -HALF + (j + .5) / HM * SIZE, h = H(x, z);
  const d = Math.max(0, Math.min(1, -h / 20)); const k = (j * HM + i) * 4; hmData[k] = d * 255; hmData[k + 1] = h > 0 ? 255 : 0; hmData[k + 3] = 255;
}
const hmTex = new THREE.DataTexture(hmData, HM, HM); hmTex.magFilter = hmTex.minFilter = THREE.LinearFilter; hmTex.needsUpdate = true;

// ---------- water ----------
const waterU = { uTime: timeU, uSun: skyU.sunDir, uSunCol: skyU.sunCol, uSky: skyU.hor, uTop: skyU.top, uHm: { value: hmTex }, uSize: { value: SIZE }, fogColor: { value: scene.fog.color }, fogNear: { value: scene.fog.near }, fogFar: { value: scene.fog.far }, uUnder: underU };
const water = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000, 1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: waterU,
  vertexShader: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `uniform float uTime,uSize,fogNear,fogFar,uUnder; uniform vec3 uSun,uSunCol,uSky,uTop,fogColor; uniform sampler2D uHm; varying vec3 vW;
   vec2 wave(vec2 p,float t){ vec2 g=vec2(0.);
     g+=vec2(.8,.6)*cos(dot(p,vec2(.8,.6))*.35+t*1.1)*.35; g+=vec2(-.5,.9)*cos(dot(p,vec2(-.5,.9))*.55+t*1.5)*.22;
     g+=vec2(.2,-1.)*cos(dot(p,vec2(.2,-1.))*1.4+t*2.1)*.1; g+=vec2(-.9,-.3)*cos(dot(p,vec2(-.9,-.3))*2.7+t*2.8)*.05; return g; }
   void main(){
     vec2 uv=(vW.xz/uSize)+.5; float inside=step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.);
     vec4 hm=texture2D(uHm,uv); float depth=mix(1.,hm.r,inside); float land=hm.g*inside;
     vec2 g=wave(vW.xz,uTime); vec3 n=normalize(vec3(-g.x*.35,1.,-g.y*.35));
     vec3 v=normalize(cameraPosition-vW); float fres=pow(1.-max(dot(n,v),0.),4.);
     vec3 shallow=vec3(.42,.80,.76), mid=vec3(.16,.56,.60), deep=vec3(.07,.30,.40);
     vec3 col=mix(shallow,mid,smoothstep(.0,.15,depth)); col=mix(col,deep,smoothstep(.15,.9,depth));
     vec3 L=normalize(uSun); float diff=.55+.45*max(L.y,0.); col*=diff*mix(vec3(1.),uSunCol,.35);
     col=mix(col,uSky*1.02,fres*.55);
     vec3 hv=normalize(L+v); float spec=pow(max(dot(n,hv),0.),220.)*1.6; col+=uSunCol*spec*step(0.,L.y);
     float foamBand=(1.-smoothstep(.0,.035,depth))*inside; float fn=fract(sin(dot(floor(vW.xz*1.3),vec2(12.9898,78.233)))*43758.5453);
     float foam=foamBand*smoothstep(.35,.75,sin(depth*160.-uTime*1.6+fn*2.)*.5+.5); col=mix(col,vec3(1.),foam*.65);
     float a=mix(.55,.93,smoothstep(.0,.25,depth)); a=max(a,foam*.8);
     if(!gl_FrontFacing){ col=mix(vec3(.35,.72,.74),vec3(.85,.97,.95),pow(max(dot(-n,v),0.),3.))+uSunCol*spec*.3; a=.85; }
     float d=length(cameraPosition-vW); float f=smoothstep(fogNear,fogFar,d); col=mix(col,fogColor,f); a=mix(a,1.,f);
     gl_FragColor=vec4(col,a); }`
}));
water.renderOrder = 2; scene.add(water);

// ---------- geometry helpers (vertex coloured, merged) ----------
function colored(geo, hex) { const g = geo.index ? geo.toNonIndexed() : geo; const c = new THREE.Color(hex); const a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); if (g.attributes.uv) g.deleteAttribute('uv'); return g; }
function place(geo, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0) { const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0)), new THREE.Vector3(sx, sy, sz)); return geo.clone().applyMatrix4(m); }
const BOX = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0);
function prism() { const s = new THREE.Shape(); s.moveTo(-.5, 0); s.lineTo(.5, 0); s.lineTo(0, .5); s.lineTo(-.5, 0); const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }); g.translate(0, 0, -.5); return g; }
const PRISM = prism();
const CYL = new THREE.CylinderGeometry(.5, .5, 1, 20).translate(0, .5, 0);
const CONE = new THREE.ConeGeometry(.5, 1, 20).translate(0, .5, 0);
const SPH = new THREE.IcosahedronGeometry(.5, 2);
const STATIC = { parts: [], glow: [], glass: [] };
const add = (geo, hex) => STATIC.parts.push(colored(geo, hex));
const WOODS = ['#8e3b2b', '#a4482f', '#7c3324', '#b5603a', '#efe6d6', '#e8d8bd'];
const ROOFC = ['#5e5248', '#6b5b4e', '#4f4740', '#7a6a5c'];

function house(x, z, ry, w = 3.2, d = 2.6, h = 2.2, wall, roof) {
  const y = H(x, z) - .3; wall = wall || WOODS[Math.floor(rnd() * WOODS.length)]; roof = roof || ROOFC[Math.floor(rnd() * ROOFC.length)];
  add(place(BOX, x, y, z, ry, w, h + .3, d), wall);
  add(place(PRISM, x, y + h + .3, z, ry + Math.PI / 2, d, d * .9, w), wall);
  add(place(PRISM, x, y + h + .25, z, ry + Math.PI / 2, d * 1.18, d * 1.05, w * 1.08), roof);
  // windows (glow at dusk) and a door
  const cs = Math.cos(ry), sn = Math.sin(ry);
  for (const s of [-1, 1]) for (let k = -1; k <= 1; k += 2) {
    const lx = k * w * .25, lz = s * (d / 2 + .02); const wx = x + lx * cs + lz * sn, wz = z - lx * sn + lz * cs;
    STATIC.glow.push(colored(place(BOX, wx, y + 1.0, wz, ry, .5, .6, .08), '#ffd58a'));
    add(place(BOX, wx, y + .95, wz, ry, .68, .08, .1), '#f6efe2');
  }
  const lz = -(d / 2 + .03); add(place(BOX, x + lz * sn, y + .3, z + lz * cs, ry, .6, 1.1, .08), '#4a3426');
  if (rnd() < .5) add(place(BOX, x + w * .28 * cs, y + h + .3, z - w * .28 * sn, ry, .45, 1.6, .45), '#9a948b');
  occ(x, z, Math.max(w, d) * .7);
}
function modern(x, z, ry, w, d, h, accent) {
  const y = H(x, z) - .3;
  add(place(BOX, x, y, z, ry, w, h, d), '#f4f3ef');
  const fl = Math.max(1, Math.round(h / 2.2));
  for (let f = 0; f < fl; f++) { STATIC.glass.push(colored(place(BOX, x, y + .9 + f * (h / fl), z, ry, w * 1.01, (h / fl) * .3, d * 1.01), '#7fa6b1')); }
  add(place(BOX, x, y + h, z, ry, w * .9, .35, d * .9), '#7fb347');
  for (let k = 0; k < 4; k++) add(place(SPH, x + R(-w * .3, w * .3), y + h + .5, z + R(-d * .3, d * .3), 0, 1.1, .9, 1.1), ['#5fa23c', '#7db84a', '#4d8f33'][k % 3]);
  if (accent) add(place(BOX, x, y + .6, z, ry, w * 1.02, .3, d * 1.02), accent);
  occ(x, z, Math.max(w, d) * .7);
}
function treeAt(x, z, kind, s) { TREES.push({ x, z, kind, s }); }
const OCC = [];
function occ(x, z, r) { OCC.push([x, z, r]); }
function free(x, z, r) { for (const [a, b, rr] of OCC) if ((x - a) ** 2 + (z - b) ** 2 < (r + rr) ** 2) return false; return true; }
const TREES = [];
const TURB = [], GLOWS = [];

// ---------- town builders ----------
function ring(a, n, r0, r1, fn) { let p = 0, t = 0; while (p < n && t < 400) { t++; const ang = rnd() * 6.283, r = R(r0, r1), x = a.x + Math.cos(ang) * r, z = a.z + Math.sin(ang) * r; if (H(x, z) < 1.2 || !free(x, z, 2.6)) continue; fn(x, z, Math.atan2(a.x - x, a.z - z)); p++; } }
function plaza(a, r) { add(place(CYL, a.x, a.base - .25, a.z, 0, r * 2, .4, r * 2), '#ebe3d2'); occ(a.x, a.z, r); }
function flag(x, z, col) { const y = H(x, z); add(place(CYL, x, y, z, 0, .12, 5, .12), '#f4f3ef'); add(place(BOX, x + .8, y + 4, z, 0, 1.6, 1, .06), col); }
const B = {
  'complaints-snapshot'(a) {
    plaza(a, 11); const y = a.base;
    add(place(CYL, a.x, y - .3, a.z, 0, 12, 3.4, 12), '#f4f3ef');
    STATIC.glass.push(colored(new THREE.SphereGeometry(5.6, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2).translate(a.x, y + 3.1, a.z), '#bfe1e6'));
    for (let k = 0; k < 8; k++) add(new THREE.TorusGeometry(5.62, .07, 6, 48, Math.PI).rotateY(k * Math.PI / 8).translate(a.x, y + 3.1, a.z), '#40484c');
    STATIC.glow.push(colored(place(CYL, a.x, y + 2.9, a.z, 0, 5, 3.5, 5), '#ffe6b0'));
    modern(a.x - 12, a.z - 4, .4, 6, 5, 7, a.c); modern(a.x + 12, a.z - 3, -.4, 5, 5, 9, a.c); modern(a.x + 2, a.z - 13, 0, 8, 4, 5);
    add(place(CYL, a.x, y - .2, a.z + 8, 0, 4, .5, 4), '#d8d2c6'); add(place(CYL, a.x, y + .1, a.z + 8, 0, 3.4, .25, 3.4), '#7ccdc4');
    flag(a.x - 6, a.z + 10, a.c); flag(a.x + 6, a.z + 10, a.c);
    ring(a, 16, 16, 30, (x, z, r) => house(x, z, r)); ring(a, 5, 16, 28, (x, z, r) => modern(x, z, r, R(4, 6), R(4, 5), R(5, 10)));
  },
  'complaint-predictor'(a) {
    plaza(a, 8); const y = a.base;
    add(place(CYL, a.x, y - .3, a.z, 0, 9, 4, 9), '#f4f3ef'); add(new THREE.SphereGeometry(4.6, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2).translate(a.x, y + 3.7, a.z), '#f8f8f6');
    add(place(BOX, a.x, y + 3.7, a.z, .6, 1.2, 4.8, 9.4), a.c);
    for (let k = 0; k < 4; k++) add(place(BOX, a.x + 9 + k * 2.6, y - .3, a.z + 3 - k, .3, 2, 2 + k * 2.2, 2), k === 3 ? a.c : '#f4f3ef');
    for (const [dx, dz] of [[-16, 8], [-19, -5], [-8, 17], [6, 16], [-12, -15]]) { const x = a.x + dx, z = a.z + dz, yy = H(x, z); add(place(CYL, x, yy - .3, z, 0, .55, 15, .55), '#f6f5f1'); add(place(BOX, x, yy + 14.6, z + .3, 0, .9, .9, 1.8), '#f6f5f1'); TURB.push(new THREE.Vector3(x, yy + 15, z + 1.3)); occ(x, z, 2); }
    ring(a, 7, 13, 24, (x, z, r) => house(x, z, r));
  },
  'vrm-concept'(a) {
    const y = a.base, lx = a.x + 8, lz = a.z + 10, ly = H(lx, lz) - .4;
    for (let k = 0; k < 5; k++) add(place(CYL, lx, ly + k * 2.4, lz, 0, 3 - k * .2, 2.4, 3 - k * .2), k % 2 ? '#f6f5f1' : a.c);
    STATIC.glow.push(colored(place(CYL, lx, ly + 12, lz, 0, 2.1, 1.8, 2.1), '#fff0c0')); add(place(CONE, lx, ly + 13.8, lz, 0, 2.8, 2.2, 2.8), a.c); GLOWS.push(new THREE.Vector3(lx, ly + 12.9, lz));
    occ(lx, lz, 3);
    add(place(BOX, a.x - 6, -.6, a.z + 12, .3, 3, 1.1, 16), '#8b6a4c');
    ring(a, 13, 6, 18, (x, z, r) => house(x, z, r, 3, 2.4, 2, rnd() < .5 ? '#f2ede3' : undefined));
  },
  'hdfc-life-vrm'(a) {
    plaza(a, 10); const y = a.base;
    for (let k = 0; k < 8; k++) { const t = k / 8 * 6.283, x = a.x + Math.cos(t) * 6, z = a.z + Math.sin(t) * 6; add(place(CYL, x, y, z, 0, .14, 2, .14), '#efe6d6'); add(place(CONE, x, y + 1.9, z, 0, 3.2, .9, 3.2), k % 2 ? a.c : '#f6efe2'); add(place(BOX, x + .6, y - .2, z, t, 1.2, 1, 1), '#9a7656'); }
    treeAt(a.x, a.z, 0, 1.8);
    ring(a, 20, 12, 26, (x, z, r) => house(x, z, r)); modern(a.x + 13, a.z + 8, -.4, 5, 5, 11, a.c);
  },
  'variable-pcvc'(a) {
    plaza(a, 7); const y = a.base;
    for (let k = 0; k < 4; k++) { const t = k * Math.PI / 2 + Math.PI / 4; add(place(CYL, a.x + Math.cos(t) * 1.5, y - .3, a.z + Math.sin(t) * 1.5, 0, .25, 22, .25), '#f6f5f1'); }
    for (let k = 0; k < 9; k++) add(place(BOX, a.x, y + k * 2.4, a.z, Math.PI / 4, 3.2 - k * .25, .3, 3.2 - k * .25), k % 2 ? a.c : '#f6f5f1');
    STATIC.glow.push(colored(place(SPH, a.x, y + 22, a.z, 0, 1, 1, 1), '#ff9fbd')); GLOWS.push(new THREE.Vector3(a.x, y + 22, a.z));
    add(place(SPH, a.x + 8, y + 3.5, a.z - 3, .6, 5, 5, 1.6), '#f4f3ef'); add(place(CYL, a.x + 8, y - .3, a.z - 3, 0, .4, 3.5, .4), '#f4f3ef');
    modern(a.x - 7, a.z - 4, .4, 6, 4, 3.4, a.c); occ(a.x + 8, a.z - 3, 3.5);
    ring(a, 7, 12, 22, (x, z, r) => house(x, z, r));
  },
  'agent-quality-score'(a) {
    const y = a.base; occ(a.x, a.z, 15);
    add(new THREE.CylinderGeometry(12, 10.5, 4, 64).scale(1.35, 1, 1).translate(a.x, y + 1.7, a.z), '#f4f3ef');
    add(new THREE.CylinderGeometry(9.2, 9.2, 4.2, 64).scale(1.35, 1, 1).translate(a.x, y + 1.8, a.z), '#79b84a');
    add(new THREE.TorusGeometry(11.2, .35, 8, 72).rotateX(Math.PI / 2).scale(1.35, 1, 1).translate(a.x, y + 3.8, a.z), a.c);
    for (let k = 0; k < 4; k++) { const t = k * Math.PI / 2 + Math.PI / 4, x = a.x + Math.cos(t) * 15, z = a.z + Math.sin(t) * 12; add(place(CYL, x, H(x, z) - .3, z, 0, .3, 10, .3), '#f6f5f1'); STATIC.glow.push(colored(place(BOX, x, H(x, z) + 9.6, z, t, 2, .9, .4), '#fff4d2')); }
    add(place(BOX, a.x, y + 3, a.z - 13, 0, 7, 3.2, .6), '#3d4340'); add(place(BOX, a.x, y + 3.5, a.z - 12.6, 0, 5.6, 1.8, .1), a.c);
    ring(a, 9, 18, 30, (x, z, r) => house(x, z, r)); ring(a, 3, 18, 28, (x, z, r) => modern(x, z, r, 5, 5, R(6, 9)));
  },
  'download'(a) {
    const y = a.base;
    for (let k = 0; k < 3; k++) { const x = a.x - 9 + k * 9, z = a.z - 3, yy = H(x, z) - .3; add(place(BOX, x, yy, z, 0, 7.5, 4.2, 5.6), '#f2efe8'); add(place(PRISM, x, yy + 4.2, z, Math.PI / 2, 5.8, 2.2, 7.7), k === 1 ? '#c8643f' : a.c); occ(x, z, 4.5); }
    add(place(BOX, a.x, -1.2, a.z + 7, 0, 30, 1.8, 5), '#d8d4cc'); occ(a.x, a.z + 7, 14);
    for (const dx of [-11, 10]) { add(place(BOX, a.x + dx, .6, a.z + 7, 0, .5, 12, .5), '#f2b84b'); add(place(BOX, a.x + dx + 3, 12.4, a.z + 7, 0, 9, .5, .5), '#f2b84b'); }
    const cc = [a.c, '#e4734c', '#f3d68a', '#7bb6c2', '#f4ebdb'];
    for (let k = 0; k < 14; k++) add(place(BOX, a.x - 5 + (k % 7) * 1.9, .6 + Math.floor(k / 7) * 1.4, a.z + 6.4, 0, 1.7, 1.3, 2.4), cc[k % 5]);
    ring(a, 11, 12, 24, (x, z, r) => house(x, z, r));
  },
  'hello'(a) {
    house(a.x, a.z, .4, 4.2, 3, 2.6, '#8e3b2b', '#5e5248'); house(a.x + 8, a.z + 3, .2, 5, 3.6, 3.2, '#a4482f', '#4f4740');
    const x = a.x - 8, z = a.z + 2, yy = H(x, z) - .3; add(place(CYL, x, yy, z, 0, 3.4, 8, 3.4), '#efe6d6'); add(place(CONE, x, yy + 8, z, 0, 4, 2.6, 4), '#7c3324'); TURB.push(new THREE.Vector3(x, yy + 8.2, z + 2.1)); TURB.at(-1).mill = true; occ(x, z, 3);
    flag(a.x + 3, a.z - 5, a.c);
    ring(a, 6, 10, 20, (xx, zz, r) => house(xx, zz, r));
  },
};

// ---------- roads ----------
const ROADS = [['complaints-snapshot', 'complaint-predictor'], ['complaints-snapshot', 'hdfc-life-vrm'], ['complaints-snapshot', 'agent-quality-score'], ['complaints-snapshot', 'download'],
  ['hdfc-life-vrm', 'vrm-concept'], ['hdfc-life-vrm', 'variable-pcvc'], ['complaints-snapshot', 'hello'], ['agent-quality-score', 'download'], ['download', 'vrm-concept']];
const PATHS = [];
const byK = k => APPS.find(a => a.k === k);
for (const [ka, kb] of ROADS) {
  const A = byK(ka), Bt = byK(kb); const mx = (A.x + Bt.x) / 2 + (Bt.z - A.z) * .15, mz = (A.z + Bt.z) / 2 - (Bt.x - A.x) * .15;
  const pts = [];
  for (let i = 0; i <= 120; i++) { const t = i / 120, u = 1 - t; const x = u * u * A.x + 2 * u * t * mx + t * t * Bt.x, z = u * u * A.z + 2 * u * t * mz + t * t * Bt.z; if (Math.hypot(x - A.x, z - A.z) < 9 || Math.hypot(x - Bt.x, z - Bt.z) < 9) continue; pts.push([x, z]); }
  const pos = [], idx = [], col = [], pc = new THREE.Color('#d9c8a0');
  pts.forEach(([x, z], i) => { const [nx, nz] = i < pts.length - 1 ? [pts[i + 1][0] - x, pts[i + 1][1] - z] : [x - pts[i - 1][0], z - pts[i - 1][1]]; const L = Math.hypot(nx, nz) || 1, ox = -nz / L * 1.3, oz = nx / L * 1.3;
    const y = Math.max(H(x, z), .9) + .15; pos.push(x + ox, y, z + oz, x - ox, y, z - oz); col.push(pc.r, pc.g, pc.b, pc.r, pc.g, pc.b); if (i) idx.push(2 * i - 2, 2 * i - 1, 2 * i + 1, 2 * i - 2, 2 * i + 1, 2 * i); occ(x, z, 2.2);
    if (H(x, z) < .6 && i % 2 === 0) add(place(BOX, x, -.6, z, Math.atan2(nx, nz), 3.4, 1.6, 2), '#f0ebe0'); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  STATIC.parts.push(g.toNonIndexed()); PATHS.push(pts.map(([x, z]) => new THREE.Vector3(x, Math.max(H(x, z), .9) + .15, z)));
}
for (const a of APPS) B[a.k](a);

// ---------- static meshes ----------
function addStatic(parts, mat, shadow = true) { if (!parts.length) return null; const g = mergeGeometries(parts.map(p => { if (!p.attributes.normal) p.computeVertexNormals(); return p; })); const m = new THREE.Mesh(g, mat); m.castShadow = shadow; m.receiveShadow = true; scene.add(m); return m; }
addStatic(STATIC.parts, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }));
const glowMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, emissive: 0xffc070, emissiveIntensity: 0 });
addStatic(STATIC.glow, glowMat, false);
addStatic(STATIC.glass, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .08, metalness: .1, transparent: true, opacity: .82, clearcoat: 1 }), false);

// ---------- trees (instanced) ----------
function treeGeo(kind) {
  const parts = [];
  if (kind === 0) { parts.push(colored(place(CYL, 0, 0, 0, 0, .5, 2.2, .5), '#7a5a40')); for (let k = 0; k < 6; k++) { const t = k / 6 * 6.28, r = k ? 1 : 0; parts.push(colored(place(new THREE.IcosahedronGeometry(1, 1), Math.cos(t) * r, 3 + (k ? .3 : .6), Math.sin(t) * r, 0, k ? 1.3 : 1.9, k ? 1.2 : 1.7, k ? 1.3 : 1.9), '#ffffff')); } }
  else if (kind === 1) { parts.push(colored(place(CYL, 0, 0, 0, 0, .45, 1.6, .45), '#6e4f39')); for (let k = 0; k < 3; k++) parts.push(colored(place(CONE, 0, 1.2 + k * 1.8, 0, 0, 3.6 - k * .9, 2.8, 3.6 - k * .9), '#ffffff')); }
  else { parts.push(colored(place(CYL, 0, 0, 0, 0, .4, 1.2, .4), '#6e4f39')); parts.push(colored(place(new THREE.IcosahedronGeometry(1, 2), 0, 3.6, 0, 0, 1.1, 3.2, 1.1), '#ffffff')); }
  const g = mergeGeometries(parts); const n = g.attributes.position.count, cc = g.attributes.color;
  // trunk keeps its colour through the instance tint by darkening below 1.6 units
  for (let i = 0; i < n; i++) { const y = g.attributes.position.getY(i); if (y < (kind === 1 ? 1.25 : 1.9)) cc.setXYZ(i, .45, .32, .22); }
  return g;
}
const treeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85 });
treeMat.onBeforeCompile = s => { s.uniforms.uTime = timeU; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>
  float sw=max(position.y-1.5,0.)*.035; vec4 ip=instanceMatrix*vec4(0.,0.,0.,1.); transformed.x+=sin(uTime*1.3+ip.x*.3+ip.z*.2)*sw; transformed.z+=cos(uTime*1.1+ip.x*.2)*sw*.6;`); };
const NT = MOBILE ? 4200 : 10000;
let tries = 0;
while (TREES.length < NT && tries < NT * 8) {
  tries++; const x = R(-HALF + 6, HALF - 6), z = R(-HALF + 6, HALF - 6), h = H(x, z);
  if (h < 1.6 || h > 40) continue;
  const dens = .5 + .5 * fbm(x * .018 + 50, z * .018, 3); if (rnd() > Math.pow(Math.max(0, dens - .32) * 1.7, 1.4)) continue;
  if (riverD(x, z) < 5) continue;
  if (!free(x, z, 1.4)) continue;
  const kind = h > 16 ? (rnd() < .85 ? 1 : 2) : (rnd() < .14 ? 2 : (rnd() < .18 ? 1 : 0));
  TREES.push({ x, z, kind, s: R(.75, 1.35) });
}
const TPAL = [['#5fa23c', '#6fb244', '#4d8f33', '#86bf4f', '#9ccc5a', '#e3a33d', '#d9743a'], ['#2f6e3a', '#3c7e40', '#4a8a45'], ['#3d7f3c', '#4f9443']];
for (let kind = 0; kind < 3; kind++) {
  const list = TREES.filter(t => t.kind === kind); if (!list.length) continue;
  const im = new THREE.InstancedMesh(treeGeo(kind), treeMat, list.length); im.castShadow = true; im.receiveShadow = true;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  list.forEach((t, i) => { e.set(0, rnd() * 6.28, 0); q.setFromEuler(e); m4.compose(new THREE.Vector3(t.x, H(t.x, t.z) - .3, t.z), q, new THREE.Vector3(t.s, t.s * R(.9, 1.2), t.s)); im.setMatrixAt(i, m4);
    const pal = TPAL[kind]; let ci = Math.floor(rnd() * pal.length); if (kind === 0 && ci >= 5 && rnd() < .8) ci = Math.floor(rnd() * 5); im.setColorAt(i, new THREE.Color(pal[ci])); });
  scene.add(im);
}
// rocks along the coasts and in the mountains
{ const g = new THREE.DodecahedronGeometry(1, 0); const im = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0x8a857c, roughness: .95, flatShading: true }), MOBILE ? 400 : 900); let i = 0; const m4 = new THREE.Matrix4();
  for (let k = 0; k < 9000 && i < im.count; k++) { const x = R(-HALF, HALF), z = R(-HALF, HALF), h = H(x, z); if (!((h > -1.2 && h < 1.6 && landMask(x, z) > .05) || (h > 20 && rnd() < .2))) continue; const s = R(.6, 2.2); m4.compose(new THREE.Vector3(x, h - .2, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 3, rnd() * 3, 0)), new THREE.Vector3(s, s * R(.5, .9), s)); im.setMatrixAt(i++, m4); }
  im.count = i; im.castShadow = true; im.receiveShadow = true; scene.add(im); }

// ---------- clay clouds ----------
const clouds = [];
{ const cm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
  cm.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
   transformed+=normal*(sin(position.x*9.)*sin(position.y*11.)*sin(position.z*10.))*.06;`); };
  for (let k = 0; k < (MOBILE ? 10 : 18); k++) {
    const parts = []; const n = 3 + Math.floor(rnd() * 4);
    for (let j = 0; j < n; j++) parts.push(place(new THREE.IcosahedronGeometry(1, 4), j * 4.5 - n * 2.2, R(-1, 1.5), R(-2, 2), 0, R(3.5, 5.5), R(3.2, 4.8), R(3.5, 5.5)));
    const m = new THREE.Mesh(mergeGeometries(parts), cm); m.castShadow = true;
    m.position.set(R(-300, 300), R(55, 85), R(-260, 200)); m.userData.v = R(1.2, 2.6); scene.add(m); clouds.push(m);
  } }

// ---------- people, sheep, carts ----------
function capsuleGeo() { return mergeGeometries([colored(place(CYL, 0, 0, 0, 0, .55, 1.1, .55), '#ffffff'), colored(place(SPH, 0, 1.45, 0, 0, .62, .62, .62), '#f0c9a5')]); }
const NP = MOBILE ? 160 : 420;
const people = new THREE.InstancedMesh(capsuleGeo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7 }), NP); people.castShadow = true;
const PCOL = ['#e25b4a', '#3d7ed6', '#f2c14e', '#ffffff', '#4caf7a', '#9b6bd6', '#ff8a5c', '#2f3b46'];
const walkers = [];
for (let i = 0; i < NP; i++) {
  if (i % 3 === 0) { const a = APPS[i % APPS.length]; walkers.push({ type: 'loop', a, r: R(4, 12), t: rnd() * 6.28, v: R(.08, .18) * (rnd() < .5 ? 1 : -1) }); }
  else { const P = PATHS[i % PATHS.length]; walkers.push({ type: 'path', P, s: rnd() * (P.length - 1), v: R(1.2, 2.4) * (rnd() < .5 ? 1 : -1), off: R(-.8, .8) }); }
  people.setColorAt(i, new THREE.Color(PCOL[i % PCOL.length]));
}
scene.add(people);
function sheepGeo() { const p = []; for (let k = 0; k < 5; k++) p.push(colored(place(new THREE.IcosahedronGeometry(1, 1), R(-.6, .6), 1.2 + R(-.1, .2), R(-.4, .4), 0, .8, .7, .8), '#fbfaf6')); p.push(colored(place(BOX, .95, 1.1, 0, 0, .55, .6, .5), '#2f2b28')); for (const [x, z] of [[.5, .3], [.5, -.3], [-.5, .3], [-.5, -.3]]) p.push(colored(place(CYL, x, 0, z, 0, .18, .7, .18), '#2f2b28')); return mergeGeometries(p); }
const NS = MOBILE ? 60 : 140;
const sheep = new THREE.InstancedMesh(sheepGeo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), NS); sheep.castShadow = true;
const flock = [];
for (let i = 0; i < NS; i++) { let x, z, t = 0; do { x = R(-120, 120); z = R(-70, 80); t++; } while ((H(x, z) < 2 || H(x, z) > 14 || !free(x, z, 1)) && t < 50); flock.push({ x, z, a: rnd() * 6.28, sp: 0, wait: rnd() * 4 }); }
// two sheep afloat in the sea, as in your reference
flock.push({ x: 30, z: 112, a: 1, sea: true }); flock.push({ x: -40, z: 118, a: 2, sea: true });
scene.add(sheep);
const carts = [];
{ const g = mergeGeometries([colored(place(BOX, 0, .6, 0, 0, 1.6, .7, 2.6), '#9a7656'), colored(place(CYL, 0, 1.1, 0, 0, 1.5, 2.4, 1.5, Math.PI / 2), '#f3ead8'), ...[[-.85, .9], [.85, .9], [-.85, -.9], [.85, -.9]].map(([x, z]) => colored(place(CYL, x, .45, z, 0, .9, .15, .9, 0).rotateZ(Math.PI / 2).translate(0, 0, 0), '#4a3828')), colored(place(BOX, 0, .5, 2.4, 0, .9, 1.4, 1.6), '#c9a27a')]);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 });
  for (let k = 0; k < (MOBILE ? 5 : 10); k++) { const m = new THREE.Mesh(g, mat); m.castShadow = true; scene.add(m); carts.push({ m, P: PATHS[k % PATHS.length], s: rnd() * 60, v: R(2.5, 4) * (k % 2 ? 1 : -1) }); } }

// ---------- boats ----------
const boats = [];
function boatMesh(col) { const g = mergeGeometries([colored(place(BOX, 0, -.3, 0, 0, 2.2, 1, 5.5), '#f8f4ec'), colored(place(BOX, 0, -.4, 0, 0, 2.3, .3, 5.6), col), colored(place(CYL, 0, .5, .4, 0, .15, 7, .15), '#8a6448')]);
  const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0, 6); s.lineTo(3.4, 0); s.lineTo(0, 0); const sail = new THREE.ShapeGeometry(s); sail.rotateY(-Math.PI / 2); sail.translate(0, 1.2, .5);
  const grp = new THREE.Group(); const hull = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5 })); hull.castShadow = true; grp.add(hull);
  const sm = new THREE.Mesh(sail, new THREE.MeshStandardMaterial({ color: 0xfffdf6, side: THREE.DoubleSide, roughness: .7 })); sm.castShadow = true; grp.add(sm); return grp; }
for (let k = 0; k < 7; k++) { const b = boatMesh(['#c8643f', '#3d7ed6', '#2f7a5f', '#e2b34a'][k % 4]); scene.add(b); const cx = [40, -30, 120, -140, 10, 90, -90][k], cz = [125, 120, 60, 40, 150, -20, 110][k]; boats.push({ b, cx, cz, r: R(14, 30), t: rnd() * 6.28, v: R(.03, .06) * (k % 2 ? 1 : -1) }); }

// ---------- birds ----------
const birds = [];
{ const wing = new THREE.BufferGeometry(); wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -.4, 0, 0, .4, 2.2, 0, 0], 3)); wing.computeVertexNormals();
  const bm = new THREE.MeshBasicMaterial({ color: 0x3a3f3c, side: THREE.DoubleSide });
  for (let f = 0; f < 4; f++) { const cx = R(-120, 120), cz = R(-120, 80), r = R(30, 70), y = R(35, 55), sp = R(.08, .14);
    for (let k = 0; k < 9; k++) { const g = new THREE.Group(); const l = new THREE.Mesh(wing, bm), rr = new THREE.Mesh(wing, bm); rr.scale.x = -1; g.add(l, rr); g.scale.setScalar(.9); scene.add(g); birds.push({ g, l, rr, cx, cz, r, y, sp, off: k, ph: rnd() * 6 }); } } }

// ---------- underwater reef ----------
const fishes = [], weeds = [], STATIC_UW = [];
{ const branch = () => { const p = [new THREE.CylinderGeometry(.14, .2, 1.6, 6).translate(0, .8, 0)]; for (let k = 0; k < 6; k++) { const a = k / 6 * 6.28; p.push(new THREE.CylinderGeometry(.08, .13, 1.4, 5).translate(0, .7, 0).rotateZ(.55 + (k % 2) * .25).rotateY(a).translate(0, .9 + (k % 3) * .35, 0)); p.push(new THREE.SphereGeometry(.13, 6, 4).translate(Math.cos(a) * .75, 2.1 + (k % 3) * .35, Math.sin(a) * .75)); } return mergeGeometries(p); };
  const fan = () => { const g = new THREE.CircleGeometry(1.2, 18, 0, Math.PI); g.translate(0, .2, 0); return g; };
  const brain = new THREE.SphereGeometry(1, 16, 10, 0, 6.29, 0, 1.7); brain.scale(1, .65, 1);
  const cg = [brain, branch(), fan()];
  const CC = ['#ff7a8a', '#ffb347', '#c77dff', '#ffd166', '#ff6f59', '#f7a1c4', '#6ee7d8'];
  for (let t = 0; t < 3; t++) { const n = MOBILE ? 120 : 260; const im = new THREE.InstancedMesh(cg[t], new THREE.MeshStandardMaterial({ roughness: .8, side: t === 2 ? THREE.DoubleSide : THREE.FrontSide }), n); const m4 = new THREE.Matrix4(); let i = 0;
    for (let k = 0; k < n * 3 && i < n; k++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * 30, x = REEF.x + Math.cos(a) * r, z = REEF.z + Math.sin(a) * r, h = H(x, z); if (h > -2 || h < -14) continue; const s = R(.5, 1.4);
      m4.compose(new THREE.Vector3(x, h - .1, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(R(-.3, .3), rnd() * 6, R(-.3, .3))), new THREE.Vector3(s, s * R(.7, 1.6), s)); im.setMatrixAt(i, m4); im.setColorAt(i, new THREE.Color(CC[Math.floor(rnd() * CC.length)])); i++; }
    im.count = i; scene.add(im); }
  const wg = new THREE.ConeGeometry(.12, 5, 4, 8).translate(0, 2.5, 0); const wm = new THREE.MeshStandardMaterial({ color: 0x3f9a5a, roughness: .9 });
  wm.onBeforeCompile = s => { s.uniforms.uTime = timeU; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>
   vec4 ip=instanceMatrix*vec4(0.,0.,0.,1.); transformed.x+=sin(uTime*1.2+ip.x+position.y*.6)*position.y*.12;`); };
  const nwd = MOBILE ? 150 : 400; const wim = new THREE.InstancedMesh(wg, wm, nwd); const m4 = new THREE.Matrix4(); let i = 0;
  for (let k = 0; k < nwd * 3 && i < nwd; k++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * 34, x = REEF.x + Math.cos(a) * r, z = REEF.z + Math.sin(a) * r, h = H(x, z); if (h > -2.5) continue; const s = R(.6, 1.3); m4.compose(new THREE.Vector3(x, h - .2, z), new THREE.Quaternion(), new THREE.Vector3(s, s * R(.7, 1.3), s)); wim.setMatrixAt(i++, m4); }
  wim.count = i; scene.add(wim);
  const tail = new THREE.BufferGeometry(); tail.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -.55, 0, .35, -1, 0, -.35, -1], 3)); tail.computeVertexNormals(); const fg = mergeGeometries([colored(new THREE.SphereGeometry(.3, 10, 8).scale(.55, 1, 1.9), '#ffffff'), colored(tail, '#ffffff')]);
  const nf = MOBILE ? 200 : 520; const fim = new THREE.InstancedMesh(fg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .4, metalness: .1, side: THREE.DoubleSide }), nf);
  const FC = ['#ffb020', '#ff6f59', '#5fd3e0', '#ffe066', '#ff8fb1', '#ffffff'];
  for (let k = 0; k < nf; k++) { const school = k % 8; fishes.push({ school, r: R(6, 24), y: R(-5.8, -2.2), t: rnd() * 6.28, v: R(.25, .5) * (school % 2 ? 1 : -1), cx: REEF.x + Math.cos(school) * 10, cz: REEF.z + Math.sin(school) * 10, j: rnd() }); fim.setColorAt(k, new THREE.Color(FC[school % FC.length])); }
  scene.add(fim); fishes.mesh = fim;
  for (const [dx, dz, r] of [[-8, 6, 3.2], [-2, 12, 2.2], [-12, 13, 1.8], [-5, 0, 1.5]]) { const x = REEF.x + dx, z = REEF.z + dz, y = H(x, z);
    STATIC_UW.push(colored(new THREE.CylinderGeometry(r * 1.05, r * 1.1, .5, 32).translate(x, y + .1, z), '#d9d2c3'));
    STATIC_UW.push(colored(place(BOX, x, y, z, 0, r * .9, r * .6, r * .9), '#fff0c8'));
    const dome = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 16, 0, 6.29, 0, Math.PI / 2).translate(x, y + .3, z), new THREE.MeshPhysicalMaterial({ color: 0xcff3f0, roughness: .05, transparent: true, opacity: .35, clearcoat: 1 })); scene.add(dome);
  }
  addStatic(STATIC_UW, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, emissive: 0xffc77a, emissiveIntensity: .55 }), false); }

// ---------- sun bar ----------
const KEYS = [
  { t: 0.00, sun: '#ffb27a', si: 1.7, top: '#a9bccb', hor: '#f6c9a2', hemi: .7, fog: '#ecd7c4', exp: 1.08 },
  { t: 0.16, sun: '#ffe2bf', si: 2.1, top: '#a7cbd6', hor: '#f3e2cf', hemi: .65, fog: '#e8e5dc', exp: 1 },
  { t: 0.50, sun: '#fffaf0', si: 2.9, top: '#9fd0dd', hor: '#eaf3ee', hemi: .85, fog: '#e1ebe7', exp: 1.02 },
  { t: 0.84, sun: '#ffd9a8', si: 2.1, top: '#a6bfd0', hor: '#f4dcc4', hemi: .65, fog: '#ebdccd', exp: 1 },
  { t: 1.00, sun: '#ff9a6b', si: 1.6, top: '#8f9cb8', hor: '#f3a582', hemi: .65, fog: '#e9c7b3', exp: 1.06 }];
const ca = new THREE.Color(), cb = new THREE.Color();
let dayT = Q.has('t') ? +Q.get('t') : .32, auto = !RM && !Q.has('t');
function setDay(t) {
  dayT = t; let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1].t < t) i++; const A = KEYS[i], Bk = KEYS[i + 1], k = (t - A.t) / (Bk.t - A.t);
  const mix = (p) => ca.set(A[p]).lerp(cb.set(Bk[p]), k).clone();
  const ang = lerp(.12, Math.PI - .12, t); const dir = new THREE.Vector3(-Math.cos(ang), Math.sin(ang) * .9 + .08, .45).normalize();
  skyU.sunDir.value.copy(dir); sun.color.copy(mix('sun')); sun.intensity = lerp(A.si, Bk.si, k);
  skyU.sunCol.value.copy(sun.color); skyU.top.value.copy(mix('top')); skyU.hor.value.copy(mix('hor'));
  hemi.intensity = lerp(A.hemi, Bk.hemi, k); hemi.color.copy(skyU.top.value).lerp(new THREE.Color('#ffffff'), .4);
  if (!underU.value) { scene.fog.color.copy(mix('fog')); }
  renderer.toneMappingExposure = lerp(A.exp, Bk.exp, k);
  const low = 1 - Math.min(1, Math.sin(ang) * 1.5); glowMat.emissiveIntensity = low * 2.2;
  $('sunR').value = Math.round(t * 1000); $('sunLbl').textContent = t < .2 ? 'Sunrise' : t > .8 ? 'Sunset' : t > .4 && t < .6 ? 'Noon' : t < .5 ? 'Morning' : 'Afternoon';
}
$('sunR').addEventListener('input', e => { auto = false; $('play').setAttribute('aria-pressed', 'false'); $('play').textContent = 'Play day'; setDay(e.target.value / 1000); });
$('play').addEventListener('click', () => { auto = !auto; $('play').setAttribute('aria-pressed', String(auto)); $('play').textContent = auto ? 'Pause' : 'Play day'; });
$('play').textContent = auto ? 'Pause' : 'Play day';

// ---------- tags, rail, card, list ----------
const pins = $('pins'), items = $('items'), listG = $('listG');
let hover = -1, active = -1;
APPS.forEach((a, i) => {
  const dot = () => { const s = document.createElement('span'); s.className = 'dot'; s.style.background = a.c; return s; };
  const b = document.createElement('button'); b.type = 'button'; b.className = 'it';
  const tx = document.createElement('span'), nm = document.createElement('span'), tg = document.createElement('span'); nm.className = 'nm'; tg.className = 'tg'; nm.textContent = a.n; tg.textContent = a.t; tx.append(nm, tg); b.append(dot(), tx);
  b.onpointerenter = () => setHover(i); b.onpointerleave = () => setHover(-1); b.onfocus = () => setHover(i); b.onclick = () => open(i); items.append(b); a.el = b;
  const p = document.createElement('div'); p.className = 'pin'; p.style.setProperty('--c', a.c);
  const gd = document.createElement('span'); gd.className = 'gd'; const ln = document.createElement('span'); ln.className = 'ln';
  const tag = document.createElement('button'); tag.type = 'button'; tag.className = 'tag'; tag.setAttribute('aria-label', 'Open ' + a.n);
  const ic = document.createElement('span'); ic.className = 'ic'; ic.textContent = a.n[0]; const tw = document.createElement('span'); tw.className = 'tx'; const tb = document.createElement('b'); tb.textContent = a.n; const ts = document.createElement('small'); ts.textContent = a.town; tw.append(tb, ts); tag.append(ic, tw);
  p.append(ln, gd, tag); tag.onpointerenter = () => setHover(i); tag.onpointerleave = () => setHover(-1); tag.onclick = () => open(i); pins.append(p); a.pin = p; a.anchor = new THREE.Vector3(a.x, a.base + 2, a.z);
  const l = document.createElement('a'); l.href = BASE + a.k + '/'; l.target = '_blank'; l.rel = 'noopener'; const lb = document.createElement('b'); lb.append(dot(), document.createTextNode(a.n)); const ls = document.createElement('span'); ls.textContent = a.d; l.append(lb, ls); listG.append(l);
});
function setHover(i) { hover = i; APPS.forEach((a, k) => { const on = k === i || k === active; a.el.classList.toggle('on', on); a.pin.classList.toggle('on', on); a.pin.classList.toggle('dim', (i >= 0 || active >= 0) && !on); }); }
let fly = null;
function flyTo(target, dist, polar = 1.0, azim = null, dur = 1.8) {
  const off = camera.position.clone().sub(controls.target); const sph = new THREE.Spherical().setFromVector3(off);
  fly = { t0: performance.now(), dur: RM ? .01 : dur, fromT: controls.target.clone(), toT: target.clone(), fromS: sph.clone(), toS: new THREE.Spherical(dist, polar, azim ?? sph.theta) };
}
function open(i) {
  active = i; setHover(hover); const a = APPS[i];
  flyTo(new THREE.Vector3(a.x, a.base, a.z), MOBILE ? 75 : 62, .95);
  $('cT').textContent = a.t; $('cN').textContent = a.n; $('cD').textContent = a.d; $('cW').textContent = a.w; $('cA').href = BASE + a.k + '/'; $('cA').textContent = 'Open ' + a.n;
  const card = $('card'); card.style.setProperty('--c', a.c); card.classList.add('on'); card.setAttribute('aria-hidden', 'false');
}
function home() { controls.maxPolarAngle = 1.32; controls.minDistance = 22; active = -1; setHover(-1); $('card').classList.remove('on'); $('card').setAttribute('aria-hidden', 'true'); flyTo(new THREE.Vector3(0, 0, -5), MOBILE ? 320 : 255, 1.2, 0.12); }
function dive() { controls.maxPolarAngle = 1.66; controls.minDistance = 6; active = -1; setHover(-1); $('card').classList.remove('on'); flyTo(new THREE.Vector3(REEF.x - 4, -5, REEF.z + 6), 40, 1.53, .5, 2.6); }
$('cB').onclick = home; $('homeBtn').onclick = home; $('diveBtn').onclick = () => (camera.position.y < 0 ? home() : dive());
function toggleList(on) { const l = $('list'); on = on ?? !l.classList.contains('on'); l.classList.toggle('on', on); if (on) $('listX').focus(); }
$('listBtn').onclick = () => toggleList(true); $('listX').onclick = () => toggleList(false);
addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; if (e.key === 'Escape') { if ($('list').classList.contains('on')) toggleList(false); else home(); } if (e.key === 'l' || e.key === 'L') toggleList(); if (e.key === 'ArrowRight') open((active + 1) % APPS.length); if (e.key === 'ArrowLeft') open((active - 1 + APPS.length) % APPS.length); });
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

// ---------- loop ----------
const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), vv = new THREE.Vector3(), ss = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
const clock = new THREE.Clock();
const rotors = TURB.map(p => { const g = new THREE.Group(); g.position.copy(p); const bl = p.mill ? new THREE.BoxGeometry(1.1, 7.5, .15).translate(0, 3.75, 0) : new THREE.BoxGeometry(.5, 7, .12).translate(0, 3.5, 0); const mat = new THREE.MeshStandardMaterial({ color: p.mill ? 0xf3ead8 : 0xf8f6f1, roughness: .6 }); for (let k = 0; k < (p.mill ? 4 : 3); k++) { const m = new THREE.Mesh(bl, mat); m.rotation.z = k * Math.PI * 2 / (p.mill ? 4 : 3); m.castShadow = true; g.add(m); } scene.add(g); return g; });
setDay(dayT);
if (Q.has('cam')) { const [x, y, z, tx, ty, tz] = Q.get('cam').split(',').map(Number); camera.position.set(x, y, z); controls.target.set(tx, ty, tz); }
else { camera.position.set(20, 230, 300); }
if (!Q.has('cam')) home();
function frame() {
  const dt = Math.min(clock.getDelta(), .05), t = clock.elapsedTime; timeU.value = t;
  if (auto) { setDay((dayT + dt / 70) % 1); }
  if (fly) { const k = Math.min(1, (performance.now() - fly.t0) / 1000 / fly.dur), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    controls.target.lerpVectors(fly.fromT, fly.toT, e); const s = new THREE.Spherical(lerp(fly.fromS.radius, fly.toS.radius, e), lerp(fly.fromS.phi, fly.toS.phi, e), lerp(fly.fromS.theta, fly.toS.theta, e)); camera.position.copy(controls.target).add(vv.setFromSpherical(s)); if (k >= 1) fly = null; }
  controls.target.x = Math.max(-200, Math.min(200, controls.target.x)); controls.target.z = Math.max(-200, Math.min(200, controls.target.z));
  controls.update();
  // underwater state
  const uw = camera.position.y < 0 ? 1 : 0;
  if (uw !== underU.value) { underU.value = uw; $('diveBtn').textContent = uw ? 'Back to the surface' : 'Dive to the reef'; document.body.classList.toggle('under', !!uw); if (!uw) setDay(dayT); }
  if (uw) { scene.fog.color.set('#2f8f92'); scene.fog.near = 4; scene.fog.far = 110; } else { scene.fog.near = 220; scene.fog.far = 620; }
  waterU.fogNear.value = scene.fog.near; waterU.fogFar.value = scene.fog.far;
  sky.visible = !uw; scene.background = uw ? scene.fog.color : null;
  // sun follows the view so shadows stay sharp where you look
  sun.position.copy(controls.target).addScaledVector(skyU.sunDir.value, 400); sun.target.position.copy(controls.target); sky.position.copy(camera.position);
  const d = camera.position.distanceTo(controls.target); const sh = Math.max(60, Math.min(240, d * 1.1)); Object.assign(sun.shadow.camera, { left: -sh, right: sh, top: sh, bottom: -sh }); sun.shadow.camera.updateProjectionMatrix();
  if (!RM) {
    walkers.forEach((w, i) => { let x, z, ang;
      if (w.type === 'loop') { w.t += w.v * dt; x = w.a.x + Math.cos(w.t) * w.r; z = w.a.z + Math.sin(w.t) * w.r; ang = w.t + (w.v > 0 ? 0 : Math.PI); }
      else { const P = w.P; w.s += w.v * dt * .35; if (w.s > P.length - 1.01) { w.s = P.length - 1.01; w.v *= -1; } if (w.s < 0) { w.s = 0; w.v *= -1; } const j = Math.floor(w.s), f = w.s - j; const A = P[j], Bp = P[j + 1]; x = lerp(A.x, Bp.x, f); z = lerp(A.z, Bp.z, f); const dx = Bp.x - A.x, dz = Bp.z - A.z, L = Math.hypot(dx, dz) || 1; x += -dz / L * w.off; z += dx / L * w.off; }
      const y = Math.max(H(x, z), .9) + .1 + Math.abs(Math.sin(t * 7 + i)) * .08; m4.compose(vv.set(x, y, z), qq.identity(), ss.set(.62, .62, .62)); people.setMatrixAt(i, m4); });
    people.instanceMatrix.needsUpdate = true;
    flock.forEach((s, i) => { if (s.sea) { const y = Math.sin(t * 1.3 + i) * .25 - .9; m4.compose(vv.set(s.x + Math.sin(t * .2 + i) * 2, y, s.z), qq.setFromAxisAngle(up, s.a + Math.sin(t * .3) * .3), ss.set(.7, .7, .7)); sheep.setMatrixAt(i, m4); return; }
      s.wait -= dt; if (s.wait < 0) { s.a += R(-1, 1); s.sp = rnd() < .4 ? R(.6, 1.2) : 0; s.wait = R(2, 6); }
      const nx = s.x + Math.cos(s.a) * s.sp * dt, nz = s.z + Math.sin(s.a) * s.sp * dt; const h = H(nx, nz); if (h > 2 && h < 16) { s.x = nx; s.z = nz; } else s.a += Math.PI;
      m4.compose(vv.set(s.x, H(s.x, s.z) - .1 + (s.sp ? Math.abs(Math.sin(t * 6 + i)) * .1 : 0), s.z), qq.setFromAxisAngle(up, -s.a), ss.set(.55, .55, .55)); sheep.setMatrixAt(i, m4); });
    sheep.instanceMatrix.needsUpdate = true;
    carts.forEach(c => { const P = c.P; c.s += c.v * dt * .2; if (c.s > P.length - 1.01) { c.s = P.length - 1.01; c.v *= -1; } if (c.s < 0) { c.s = 0; c.v *= -1; } const j = Math.floor(c.s), f = c.s - j, A = P[j], Bp = P[j + 1]; c.m.position.set(lerp(A.x, Bp.x, f), lerp(A.y, Bp.y, f) + .1, lerp(A.z, Bp.z, f)); c.m.rotation.y = Math.atan2(Bp.x - A.x, Bp.z - A.z) + (c.v < 0 ? Math.PI : 0); });
    boats.forEach(b => { b.t += b.v * dt; const x = b.cx + Math.cos(b.t) * b.r, z = b.cz + Math.sin(b.t) * b.r * .7; b.b.position.set(x, Math.sin(t * 1.4 + b.t) * .15, z); b.b.rotation.y = Math.atan2(-Math.sin(b.t) * b.r * Math.sign(b.v), Math.cos(b.t) * b.r * .7 * Math.sign(b.v)); b.b.rotation.z = Math.sin(t * 1.1 + b.cx) * .05; });
    birds.forEach(b => { const a = t * b.sp + b.off * .12; const x = b.cx + Math.cos(a) * b.r, z = b.cz + Math.sin(a) * b.r; const back = b.off - 4; b.g.position.set(x + Math.cos(a + 1.57) * back * .8, b.y + Math.abs(back) * .4, z + Math.sin(a + 1.57) * back * .8); b.g.rotation.y = -a; const fl = Math.sin(t * 9 + b.ph) * .6; b.l.rotation.x = 0; b.l.rotation.z = fl; b.rr.rotation.z = -fl; });
    rotors.forEach((r, i) => { r.rotation.z = t * (TURB[i].mill ? .8 : 2.2) + i; });
    clouds.forEach(c => { c.position.x += c.userData.v * dt; if (c.position.x > 340) c.position.x = -340; });
    fishes.forEach((f, i) => { f.t += f.v * dt; const x = f.cx + Math.cos(f.t) * f.r + Math.sin(t + f.j * 9) * .6, z = f.cz + Math.sin(f.t) * f.r * .8, y = f.y + Math.sin(t * 1.5 + f.j * 6) * .3; const dirA = f.t + (f.v > 0 ? Math.PI / 2 : -Math.PI / 2); m4.compose(vv.set(x, y, z), qq.setFromAxisAngle(up, -dirA + Math.PI / 2), ss.set(1, 1, 1)); fishes.mesh.setMatrixAt(i, m4); });
    fishes.mesh.instanceMatrix.needsUpdate = true;
  }
  // tags
  const w = innerWidth, h = innerHeight;
  APPS.forEach(a => { vv.copy(a.anchor).project(camera); const on = vv.z < 1 && !uw && Math.abs(vv.x) < 1.15 && Math.abs(vv.y) < 1.15; a.pin.style.opacity = on ? '' : '0'; a.pin.style.pointerEvents = on ? '' : 'none'; a.pin.style.transform = `translate(${(vv.x * .5 + .5) * w}px,${(-vv.y * .5 + .5) * h}px)`; });
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(() => { $('veil').classList.add('gone'); setTimeout(() => $('veil').remove(), 1600); frame(); });
window.__world = { setDay, camera, controls, dive, home, open };
