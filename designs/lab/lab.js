// The Lab: a real-time robot arm fetches each project tile from a glass rack and shows it to you.
// Three.js scene, scroll story driven by Lenis + GSAP ScrollTrigger, procedural servo sound (Web Audio).
import * as THREE from './vendor/three.min.js';
import { buildWorld } from './world.js';
const { EffectComposer, RenderPass, UnrealBloomPass, BokehPass, OutputPass, ShaderPass, SMAAPass, N8AOPass, HDRLoader, RoundedBoxGeometry } = THREE;

const DBG = /[#&]p=/.test(location.hash);
try { await Promise.race([Promise.all(['600 54px Geist', '300 100px Geist', '500 20px "Geist Mono"'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 1500))]); } catch (e) {}
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const MOB = matchMedia('(max-width: 860px)').matches || matchMedia('(pointer: coarse)').matches;
const $ = (id) => document.getElementById(id);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const ease = (x) => { x = clamp(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const seg = (u, a, b) => clamp((u - a) / (b - a));
const lerp = (a, b, t) => a + (b - a) * t;

// ---------------------------------------------------------------- renderer, scene, camera
const canvas = $('gl');
// no 3D graphics on this device: say so and offer the other designs instead of a stuck loading screen
if (!(() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch (e) { return false; } })()) {
  $('veil').innerHTML = '<div style="text-align:center;line-height:1.9">This design needs 3D graphics, which this browser has turned off.<br><a href="../gallery/" style="color:#111;text-decoration:underline">Open the Gallery</a> &nbsp;or&nbsp; <a href="../../classic/" style="color:#111;text-decoration:underline">see the apps as a list</a></div>';
  throw new Error('WebGL2 unavailable');
}
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
let DPR = Math.min(MOB ? 1.5 : 2, devicePixelRatio || 1);
renderer.setPixelRatio(DPR);
renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = .95;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const BG = new THREE.Color('#e6e7e6'); scene.background = BG;
const camera = new THREE.PerspectiveCamera(MOB ? 46 : 34, innerWidth / innerHeight, 0.05, 60);

// ---------------------------------------------------------------- materials (PBR, with the studio HDRI for reflections)
// ---------------------------------------------------------------- small geometry helpers
// ---------------------------------------------------------------- the robot arm (procedural: clear polycarbonate exoskeleton over machined internals, see robot.js)
const TL = new THREE.TextureLoader();
const glassR = TL.load('assets/glass_r.webp'); glassR.wrapS = glassR.wrapT = THREE.RepeatWrapping; glassR.anisotropy = 8;   // tiles' frosted glass
const L1 = .80, L2 = .72, L3 = .27, HS = .64;     // upper arm, forearm, wrist-to-grip, shoulder height
const BASE = new THREE.Vector3(0, 0, -.72);
const { buildRobot } = await import('./robot.js');
const { M, parts, robot, j1, j2, j3, j4, j5, fingers, gripTip, ledRing, cylZ } = buildRobot(THREE, { MOB, TL, RoundedBoxGeometry, L1, L2, L3, HS, BASE });
scene.add(robot);

// ---------------------------------------------------------------- inverse kinematics
// pose = { p: grip point (world), pitch: angle of the gripper below horizontal (-90 = straight down), roll }
const Q = () => ({ a1: 0, a2: 0, a3: 0, a4: 0, a5: 0, grip: 0 });
function ik(p, pitch, roll, grip, out = Q()) {
  const ph = THREE.MathUtils.degToRad(pitch);
  let a1 = Math.atan2(p.x - BASE.x, p.z - BASE.z);
  const w = new THREE.Vector3(p.x - Math.sin(a1) * Math.cos(ph) * L3, p.y - Math.sin(ph) * L3, p.z - Math.cos(a1) * Math.cos(ph) * L3);
  a1 = Math.atan2(w.x - BASE.x, w.z - BASE.z);
  const r = Math.hypot(w.x - BASE.x, w.z - BASE.z), zz = w.y - HS;
  const D = clamp((r * r + zz * zz - L1 * L1 - L2 * L2) / (2 * L1 * L2), -1, 1);
  const a3 = -Math.acos(D), a2 = Math.atan2(zz, r) - Math.atan2(L2 * Math.sin(a3), L1 + L2 * Math.cos(a3));
  Object.assign(out, { a1, a2, a3, a4: ph - a2 - a3, a5: roll, grip }); return out;
}
function mixQ(A, B, t, out = Q()) {
  let d1 = B.a1 - A.a1; d1 = Math.atan2(Math.sin(d1), Math.cos(d1));
  out.a1 = A.a1 + d1 * t; out.a2 = lerp(A.a2, B.a2, t); out.a3 = lerp(A.a3, B.a3, t); out.a4 = lerp(A.a4, B.a4, t); out.a5 = lerp(A.a5, B.a5, t); out.grip = lerp(A.grip, B.grip, t); return out;
}
function applyQ(q) {
  j1.rotation.y = q.a1; j2.rotation.x = -q.a2; j3.rotation.x = -q.a3; j4.rotation.x = -q.a4; j5.rotation.z = q.a5;
  const gap = lerp(.05, TT / 2 + .0015, q.grip); fingers.forEach(f => f.position.y = f.userData.s * gap);
}

// ---------------------------------------------------------------- the world: a calm solarpunk hall, polished stone floor and plants (world.js)
const ripples = [new THREE.Vector4(0, 0, -99, 0), new THREE.Vector4(0, 0, -99, 0), new THREE.Vector4(0, 0, -99, 0), new THREE.Vector4(0, 0, -99, 0)];
let ripIdx = 0;
const shadowTex = TL.load('assets/floor_shadow.webp'); shadowTex.colorSpace = THREE.NoColorSpace;
const gridU = { tShadow: { value: shadowTex }, uTime: { value: 0 }, uRip: { value: ripples }, uBg: { value: BG }, uGlow: { value: new THREE.Vector3(0, 0, 0) } };
const world = buildWorld(THREE, scene, { MOB, BASE, RR: 1.22, floorU: gridU });   // RR: the rack radius (defined further down)
const floor = world.floor;
const shadowCatcher = new THREE.Mesh(new THREE.PlaneGeometry(14, 14).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: .16 })); shadowCatcher.position.y = .001; shadowCatcher.receiveShadow = true; scene.add(shadowCatcher);

// ---------------------------------------------------------------- the giant word behind everything
const word = { c: document.createElement('canvas'), mesh: null, text: '' };
word.c.width = 2048; word.c.height = 512;
const wordTex = new THREE.CanvasTexture(word.c); wordTex.colorSpace = THREE.SRGBColorSpace;
word.mesh = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.6), new THREE.MeshBasicMaterial({ map: wordTex, transparent: true, depthWrite: false, toneMapped: false, opacity: 0 }));
word.mesh.position.set(0, 1.72, -4.2); scene.add(word.mesh);
function setWord(t) {
  if (t === word.text) return; word.text = t; const x = word.c.getContext('2d'); x.clearRect(0, 0, 2048, 512);
  let fs = 420; x.font = `300 ${fs}px Geist,-apple-system,"Helvetica Neue",Arial,sans-serif`;
  const w = x.measureText(t).width; if (w > 1960) { fs *= 1960 / w; x.font = `300 ${fs}px Geist,-apple-system,"Helvetica Neue",Arial,sans-serif`; }
  x.fillStyle = 'rgba(20,22,24,.055)'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, 1024, 270); wordTex.needsUpdate = true;
}

// ---------------------------------------------------------------- the project tiles: printed face, frosted glass slab, coloured back plate
const TW = .40, TH = .26, TT = .016, RR = 1.22, SH = .70;
const glassMat = new THREE.MeshPhysicalMaterial({ color: '#f6f7f7', transmission: MOB ? 0 : .78, opacity: MOB ? .9 : 1, transparent: MOB, roughness: 1, roughnessMap: glassR, clearcoatRoughnessMap: glassR, thickness: .02, ior: 1.46, clearcoat: .7, clearcoatRoughness: .25, specularIntensity: .9 });
const rack = new THREE.Group; scene.add(rack);
let tiles = [];
function tileFace(a, m) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 666; const x = c.getContext('2d');
  const col = m ? m.c : '#6a6e72', glyph = m ? m.g : (a.name || '?').slice(0, 1);
  x.fillStyle = col; const r = 26, X = 830, Y = 64, S = 130; x.beginPath(); x.roundRect(X, Y, S, S, r); x.fill();
  x.fillStyle = '#fff'; x.font = '700 82px Geist,-apple-system,Helvetica,Arial,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(glyph, X + S / 2, Y + S / 2 + 4);
  x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.fillStyle = '#16171a';
  let fs = 78; const name = (a.name || '').toUpperCase(); x.font = `620 ${fs}px Geist,-apple-system,Helvetica,Arial,sans-serif`;
  while (x.measureText(name).width > 880 && fs > 40) { fs -= 4; x.font = `620 ${fs}px Geist,-apple-system,Helvetica,Arial,sans-serif`; }
  x.fillText(name, 64, 540);
  x.fillStyle = col; x.fillRect(64, 578, 46, 6);
  x.fillStyle = '#6d7175'; x.font = '650 30px Geist,-apple-system,Helvetica,Arial,sans-serif'; x.fillText((a.tag || (m ? m.town : 'Private')).toUpperCase().split('').join(String.fromCharCode(8202)), 126, 590);
  x.fillStyle = '#9a9ea2'; x.font = '600 26px "Geist Mono",ui-monospace,Menlo,monospace'; x.fillText(String(a.__i + 1).padStart(2, '0'), 64, 110);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function buildTiles(list) {
  tiles.forEach(t => { t.group.removeFromParent(); }); tiles = [];
  rack.clear();
  const n = Math.max(1, list.length);
  const span = THREE.MathUtils.degToRad(150), step = n > 1 ? span / (n - 1) : 0;
  // the curved steel shelf behind the arm
  const a0 = Math.PI - span / 2 - .16, a1 = Math.PI + span / 2 + .16;
  const shelfShape = new THREE.Shape(); const ri = RR - .07, ro = RR + .07;
  for (let k = 0; k <= 48; k++) { const a = a0 + (a1 - a0) * k / 48; shelfShape[k ? 'lineTo' : 'moveTo'](Math.sin(a) * ro, Math.cos(a) * ro); }
  for (let k = 48; k >= 0; k--) { const a = a0 + (a1 - a0) * k / 48; shelfShape.lineTo(Math.sin(a) * ri, Math.cos(a) * ri); }
  const shelfGeo = new THREE.ExtrudeGeometry(shelfShape, { depth: .05, bevelEnabled: true, bevelThickness: .008, bevelSize: .008, bevelSegments: 3, curveSegments: 4 }).rotateX(Math.PI / 2);
  const shelf = new THREE.Mesh(shelfGeo, M.steel); shelf.userData.static = true; shelf.position.set(BASE.x, SH, BASE.z); shelf.castShadow = shelf.receiveShadow = true; rack.add(shelf);
  const slotGeo = new THREE.ExtrudeGeometry(shelfShape, { depth: .006, bevelEnabled: false }).rotateX(Math.PI / 2).scale(1, 1, 1);
  const slot = new THREE.Mesh(slotGeo, M.black); slot.position.set(BASE.x, SH + .014, BASE.z); slot.scale.set(1, 1, 1); rack.add(slot);
  for (const a of [a0 + .05, a1 - .05, Math.PI]) { // legs
    const leg = new THREE.Mesh(cylZ(.018, SH).rotateX(Math.PI / 2), M.steel); leg.userData.static = true; leg.position.set(BASE.x + Math.sin(a) * RR, SH / 2 - .03, BASE.z + Math.cos(a) * RR); leg.castShadow = true; rack.add(leg);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(.05, .055, .012, 32), M.black); foot.position.set(leg.position.x, .006, leg.position.z); rack.add(foot);
  }
  list.forEach((a, i) => {
    a.__i = i; const m = a.slug && Designs.meta[a.slug];
    const ang = n > 1 ? Math.PI - span / 2 + step * i : Math.PI;
    const pos = new THREE.Vector3(BASE.x + Math.sin(ang) * RR, SH + TH / 2 - .006, BASE.z + Math.cos(ang) * RR);
    const group = new THREE.Group; group.position.copy(pos); group.rotation.y = ang + Math.PI; // face the arm
    const L = {};
    L.glass = new THREE.Mesh(new RoundedBoxGeometry(TW, TH, TT * .7, 4, .006), glassMat); group.add(L.glass);
    const back = new THREE.MeshPhysicalMaterial({ color: m ? m.c : '#7a7e82', roughness: .5, metalness: 0, transparent: true, opacity: .9 });
    L.back = new THREE.Mesh(new RoundedBoxGeometry(TW * .97, TH * .95, .003, 2, .002), back); L.back.position.z = -TT * .45; group.add(L.back);
    L.frame = new THREE.Group; group.add(L.frame);
    for (const [w, h, x, y] of [[TW + .006, .007, 0, TH / 2], [TW + .006, .007, 0, -TH / 2], [.007, TH, -TW / 2, 0], [.007, TH, TW / 2, 0]]) {
      const b = new THREE.Mesh(new RoundedBoxGeometry(w, h, TT + .002, 2, .002), M.steel); b.position.set(x, y, 0); b.castShadow = true; L.frame.add(b);
    }
    L.face = new THREE.Mesh(new THREE.PlaneGeometry(TW * .96, TH * .94), new THREE.MeshPhysicalMaterial({ map: tileFace(a, m), transparent: true, roughness: .4, clearcoat: .5 }));
    L.face.position.z = TT * .5 + .0015; group.add(L.face);
    group.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    rack.add(group);
    tiles.push({ a, group, L, home: { pos: pos.clone(), rotY: group.rotation.y }, ang, grip: pos.clone().add(new THREE.Vector3(0, TH / 2 - .014, 0)) });
  });
  // where each tile sits in the gripper: work it out once, at the moment the fingers close on it
  const keep = Q(); Object.assign(keep, { a1: j1.rotation.y, a2: -j2.rotation.x, a3: -j3.rotation.x, a4: -j4.rotation.x, a5: j5.rotation.z, grip: 0 });
  tiles.forEach((tt) => { applyQ(atQ(tt, 1)); robot.updateMatrixWorld(true); tt.group.updateMatrixWorld(true); tt.rel = new THREE.Matrix4().copy(gripTip.matrixWorld).invert().multiply(tt.group.matrixWorld); });
  applyQ(keep); robot.updateMatrixWorld(true);
  rack.traverse(o => { if (o.userData.static) o.castShadow = false; });
  robot.children.forEach(o => { if (o.isMesh) o.castShadow = false; });
}
function explodeTile(t, e, normalScale = 1) { // layers apart along the tile's normal
  t.L.face.position.z = TT * .5 + .0015 + e * .16 * normalScale;
  t.L.glass.position.z = e * .07 * normalScale;
  t.L.back.position.z = -TT * .45 - e * .07 * normalScale;
  t.L.frame.position.z = -e * .13 * normalScale; t.L.frame.scale.setScalar(1 + e * .06);
}

// ---------------------------------------------------------------- lights
const key = new THREE.DirectionalLight('#fff4e8', 2.3); key.position.set(-2.6, 4.2, 2.2); key.castShadow = true;
key.shadow.mapSize.set(MOB ? 1024 : 2048, MOB ? 1024 : 2048); key.shadow.camera.left = -2.6; key.shadow.camera.right = 2.6; key.shadow.camera.top = 2.6; key.shadow.camera.bottom = -2.6; key.shadow.radius = 6; key.shadow.bias = -.0004; key.shadow.normalBias = .02;
key.target.position.set(0, .6, -1); scene.add(key, key.target);
const rim = new THREE.DirectionalLight('#eef3ff', .55); rim.position.set(3, 2.5, -3.5); scene.add(rim);
const toolLight = new THREE.PointLight('#ff7a2a', 0, 1.2, 2); scene.add(toolLight);   // the gripper's glow, brighter when it moves

// ---------------------------------------------------------------- dust in the light (procedural, drifts and shies away from the pointer)
const DN = MOB ? 260 : 700, dpos = new Float32Array(DN * 3), dseed = new Float32Array(DN);
for (let i = 0; i < DN; i++) { dpos[i * 3] = (Math.random() - .5) * 5; dpos[i * 3 + 1] = Math.random() * 3; dpos[i * 3 + 2] = -2.6 + Math.random() * 4; dseed[i] = Math.random(); }
const dgeo = new THREE.BufferGeometry(); dgeo.setAttribute('position', new THREE.BufferAttribute(dpos, 3)); dgeo.setAttribute('seed', new THREE.BufferAttribute(dseed, 1));
const dustU = { uTime: { value: 0 }, uPtr: { value: new THREE.Vector3(0, 1, 0) }, uPx: { value: DPR } };
const dust = new THREE.Points(dgeo, new THREE.ShaderMaterial({
  uniforms: dustU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `uniform float uTime; uniform vec3 uPtr; uniform float uPx; attribute float seed; varying float vA;
    void main(){ vec3 p = position; float t = uTime*(.04+seed*.05);
      p.x += sin(t*2.+seed*40.)*.25; p.y = mod(p.y + t*.6, 3.); p.z += cos(t*1.7+seed*20.)*.2;
      vec3 d = p - uPtr; float k = exp(-dot(d,d)*6.); p += normalize(d+1e-4)*k*.25;
      vec4 mv = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv;
      gl_PointSize = (1.2+seed*2.2)*uPx*(3./-mv.z); vA = (.25+.5*seed)*smoothstep(0.,.4,p.y)*smoothstep(3.,2.4,p.y); }`,
  fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord-.5); gl_FragColor = vec4(vec3(1.,.97,.92), vA*smoothstep(.5,.0,d)*.5); }`,
}));
scene.add(dust);

// ---------------------------------------------------------------- post: bloom and depth of field
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { samples: MOB ? 0 : 4, type: THREE.HalfFloatType }));
const ao = new N8AOPass(scene, camera, innerWidth, innerHeight);
Object.assign(ao.configuration, { aoRadius: .35, distanceFalloff: .6, intensity: 2.2, aoSamples: MOB ? 8 : 16, denoiseSamples: MOB ? 4 : 8, halfRes: MOB, gammaCorrection: false, color: new THREE.Color('#1a1612') });
composer.addPass(ao);
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .4, .45, 6.5); composer.addPass(bloom);
const bokeh = new BokehPass(scene, camera, { focus: 3.2, aperture: .0016, maxblur: .006 }); bokeh.enabled = !MOB; composer.addPass(bokeh);
composer.addPass(new OutputPass());
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uCA: { value: MOB ? 0 : .0011 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uCA; varying vec2 vUv;
    void main(){ vec2 d = vUv - .5; float r2 = dot(d,d);
      vec3 c = vec3(texture2D(tDiffuse, vUv - d*uCA*r2*8.).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv + d*uCA*r2*8.).b);
      float l = dot(c, vec3(.2126,.7152,.0722));
      c = mix(vec3(l), c, .94);                                    // a touch less saturated, like a print
      c = c + (c - .5) * .06 * (1. - abs(c - .5) * 2.);              // gentle S-curve
      c += vec3(.012,.004,-.01) * smoothstep(.5,1.,l) + vec3(-.006,0.,.008) * (1.-smoothstep(0.,.45,l));  // warm highlights, cool shadows
      gl_FragColor = vec4(clamp(c,0.,1.), 1.); }`,
});
composer.addPass(grade);
const smaa = new SMAAPass(); composer.addPass(smaa);

// ---------------------------------------------------------------- sound: procedural servos, gripper and clicks (Web Audio, off until you turn it on)
const Snd = {
  on: false, ctx: null,
  init() {
    const c = this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.master = c.createGain(); this.master.gain.value = 0; this.master.connect(c.destination);
    const comp = c.createDynamicsCompressor(); comp.connect(this.master); this.out = comp;
    // servo: two detuned saws through a moving band-pass, plus a thin high whine
    this.bp = c.createBiquadFilter(); this.bp.type = 'bandpass'; this.bp.Q.value = 5; this.bp.frequency.value = 500;
    this.sg = c.createGain(); this.sg.gain.value = 0; this.bp.connect(this.sg); this.sg.connect(comp);
    this.o1 = c.createOscillator(); this.o1.type = 'sawtooth'; this.o1.frequency.value = 96;
    this.o2 = c.createOscillator(); this.o2.type = 'sawtooth'; this.o2.frequency.value = 97.3;
    this.o1.connect(this.bp); this.o2.connect(this.bp); this.o1.start(); this.o2.start();
    this.wh = c.createOscillator(); this.wh.type = 'sine'; this.wh.frequency.value = 1800; this.wg = c.createGain(); this.wg.gain.value = 0; this.wh.connect(this.wg); this.wg.connect(comp); this.wh.start();
    const nb = c.createBuffer(1, c.sampleRate, c.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noise = nb;
    this.nz = c.createBufferSource(); this.nz.buffer = nb; this.nz.loop = true; this.nhp = c.createBiquadFilter(); this.nhp.type = 'bandpass'; this.nhp.frequency.value = 2400; this.nhp.Q.value = 1.4;
    this.ng = c.createGain(); this.ng.gain.value = 0; this.nz.connect(this.nhp); this.nhp.connect(this.ng); this.ng.connect(comp); this.nz.start();
  },
  toggle() {
    if (!this.ctx) this.init(); this.on = !this.on; const t = this.ctx.currentTime;
    if (this.on) this.ctx.resume(); this.master.gain.setTargetAtTime(this.on ? .55 : 0, t, .08);
    return this.on;
  },
  motion(v) { // v: joint speed in rad/s
    if (!this.ctx || !this.on) return; const t = this.ctx.currentTime, k = clamp(v / 2.2);
    this.sg.gain.setTargetAtTime(k * .22, t, .05); this.bp.frequency.setTargetAtTime(380 + k * 1500, t, .06);
    this.o1.frequency.setTargetAtTime(80 + k * 70, t, .08); this.o2.frequency.setTargetAtTime(81.2 + k * 72, t, .08);
    this.wg.gain.setTargetAtTime(k * .018, t, .05); this.wh.frequency.setTargetAtTime(1500 + k * 1400, t, .06);
    this.ng.gain.setTargetAtTime(k * .035, t, .05);
  },
  hit(kind) {
    if (!this.ctx || !this.on) return; const c = this.ctx, t = c.currentTime;
    const n = c.createBufferSource(); n.buffer = this.noise; const f = c.createBiquadFilter(), gn = c.createGain();
    f.type = 'bandpass'; f.frequency.value = kind === 'click' ? 4200 : kind === 'grip' ? 2600 : 900; f.Q.value = kind === 'thunk' ? 1 : 8;
    gn.gain.setValueAtTime(kind === 'thunk' ? .5 : .35, t); gn.gain.exponentialRampToValueAtTime(.001, t + (kind === 'thunk' ? .16 : .05));
    n.connect(f); f.connect(gn); gn.connect(this.out); n.start(t, Math.random()); n.stop(t + .2);
    if (kind !== 'click') { const o = c.createOscillator(), og = c.createGain(); o.type = 'sine';
      o.frequency.setValueAtTime(kind === 'grip' ? 520 : 140, t); o.frequency.exponentialRampToValueAtTime(kind === 'grip' ? 260 : 70, t + .14);
      og.gain.setValueAtTime(kind === 'grip' ? .12 : .4, t); og.gain.exponentialRampToValueAtTime(.001, t + .18); o.connect(og); og.connect(this.out); o.start(t); o.stop(t + .2); }
  },
};

// ---------------------------------------------------------------- the story: one chapter for the intro, one per project, one to close
let list = [], N = 0, P = 0, PT = 0;  // P = story position in chapters, PT = where the scroll wants it
const homeQ = ik(new THREE.Vector3(0, 1.08, BASE.z + .5), -90, 0, 0);
const presentAt = new THREE.Vector3(0, 1.36, BASE.z + .98);
const tmpQ = Q(), qa = Q(), qb = Q();
function aboveQ(t, grip, roll = 0, lift = .2) { return ik(t.grip.clone().add(new THREE.Vector3(0, lift, 0)), -90, roll, grip); }
function atQ(t, grip) { return ik(t.grip, -90, 0, grip); }
function presentQ(grip) { return ik(presentAt, -76, Math.PI, grip); }
let held = -1; const heldRel = new THREE.Matrix4(), _m = new THREE.Matrix4();
function poseAt(p) {
  // returns { q, held: tile index or -1, heldExplode, placed explode per tile }
  if (!N || p < 1) return { q: homeQ, held: -1 };
  const i = Math.min(N - 1, Math.floor(p - 1)), u = Math.min(1, p - 1 - i);
  if (p >= N + 1) { const v = seg(p - (N + 1), 0, .5), last = N - 1; // close: put the last tile back and rest
    if (v < .6) { const w = v / .6; return { q: mixQ(presentQ(1), aboveQ(tiles[last], 1), ease(w), tmpQ), held: last, ex: 0 }; }
    if (v < .8) { const w = (v - .6) / .2; return { q: mixQ(aboveQ(tiles[last], 1), atQ(tiles[last], w < .7 ? 1 : 0), ease(Math.min(1, w / .7)), tmpQ), held: w < .7 ? last : -1, ex: 0 }; }
    return { q: mixQ(atQ(tiles[last], 0), homeQ, ease((v - .8) / .2), tmpQ), held: -1 };
  }
  const prev = i - 1, t = tiles[i], tp = tiles[prev];
  let q, h = -1, ex = 0;
  if (u < .08) { q = prev >= 0 ? presentQ(1) : homeQ; h = prev; }
  else if (u < .30 && prev >= 0) { q = mixQ(presentQ(1), aboveQ(tp, 1), ease(seg(u, .08, .30)), tmpQ); h = prev; ex = Math.sin(seg(u, .08, .30) * Math.PI) * .35; }
  else if (u < .36 && prev >= 0) { q = mixQ(aboveQ(tp, 1), atQ(tp, 1), ease(seg(u, .30, .36)), tmpQ); h = prev; }
  else if (u < .40 && prev >= 0) { q = atQ(tp, 1 - smooth(seg(u, .36, .40))); h = u < .38 ? prev : -1; }
  else if (u < .46 && prev >= 0) { q = mixQ(atQ(tp, 0), aboveQ(tp, 0), ease(seg(u, .40, .46)), tmpQ); }
  else if (u < .60) { const from = prev >= 0 ? aboveQ(tp, 0) : homeQ; q = mixQ(from, aboveQ(t, 0), ease(seg(u, prev >= 0 ? .46 : .08, .60)), tmpQ); }
  else if (u < .66) { q = mixQ(aboveQ(t, 0), atQ(t, 0), ease(seg(u, .60, .66)), tmpQ); }
  else if (u < .70) { q = atQ(t, smooth(seg(u, .66, .70))); h = u >= .68 ? i : -1; }
  else if (u < .76) { q = mixQ(atQ(t, 1), aboveQ(t, 1), ease(seg(u, .70, .76)), tmpQ); h = i; }
  else if (u < .92) { const w = seg(u, .76, .92); q = mixQ(aboveQ(t, 1), presentQ(1), ease(w), tmpQ); h = i; ex = smooth(seg(u, .76, .84)) * (1 - smooth(seg(u, .84, .93))); }
  else { q = presentQ(1); h = i; }
  return { q, held: h, ex };
}

// ---------------------------------------------------------------- camera: a slow orbit in the intro, then it follows the work
const camPos = new THREE.Vector3(), camTgt = new THREE.Vector3(), camPosS = new THREE.Vector3(0, 1.6, 4), camTgtS = new THREE.Vector3(0, 1, -1);
let px = 0, py = 0, spx = 0, spy = 0;
function cameraFor(p, gripWorld) {
  const far = MOB ? 1.32 : 1;
  if (p < 1) { const e = ease(p), a = lerp(.62, .1, e), R = lerp(5.4, 4.6, e) * far;
    camPos.set(Math.sin(a) * R, lerp(1.9, 1.6, e), BASE.z + Math.cos(a) * R); camTgt.set(lerp(-.75, 0, e) * (MOB ? .3 : 1), lerp(.95, .95, e), BASE.z - .3); return; }
  const u = (p - 1) % 1, pr = p >= N + 1 ? 1 - seg(p - (N + 1), 0, .5) : u >= .5 ? smooth(seg(u, .78, .96)) : (p >= 2 ? 1 - smooth(seg(u, .04, .22)) : 0);
  const wide = !MOB && innerWidth / innerHeight > 1.2;
  camPos.set(lerp(.6, .12, pr) * far, lerp(1.7, 1.46, pr), lerp(BASE.z + 4.4, BASE.z + 2.55, pr) + (far - 1) * 2.4);
  camTgt.set(lerp(0, presentAt.x, pr) - (wide ? lerp(.12, .2, pr) : 0), lerp(.92, presentAt.y - .1, pr), lerp(BASE.z - .4, presentAt.z, pr));
  camTgt.lerp(gripWorld, .06 * (1 - pr));
}

// ---------------------------------------------------------------- 4K stills: when you stop on a tile, a path-traced render of that exact view fades in
const STILL_FOV = 34, STILL_ASPECT = 2;
const stillImg = $('still'); let stills = null, stillOn = -1, still = { idle: 0, want: -1 };
fetch('stills/manifest.json').then(r => r.ok ? r.json() : null).then(m => { stills = m; }).catch(() => {});
const wideView = () => !MOB && innerWidth / innerHeight > 1.2;
function stillFor(i) { return stills && stills.n === N && stills.files && stills.files[i] ? stills.files[i] : null; }
function updateStill(dt, cur) {
  const u = (P - 1) % 1, i = Math.floor(P - 1);
  const resting = !RM && wideView() && P >= 1 && P < N + 1 && u > .93 && Math.abs(PT - P) < .002;
  const now = performance.now() / 1000; still.since = resting ? (still.since || now) : 0; still.idle = resting ? now - still.since : 0;
  const f = resting ? stillFor(i) : null;
  const aligned = Math.abs(spx) < .003 && Math.abs(spy) < .003 && camPosS.distanceTo(camPos) < .002;
  if (f && still.idle > .45 && aligned) {
    if (stillImg.dataset.src !== f) { stillImg.classList.remove('on'); stillImg.dataset.src = f; stillImg.onload = () => { if (stillImg.dataset.src === f) stillImg.classList.add('on'); }; stillImg.src = f; }
    else if (stillImg.complete && stillImg.naturalWidth) stillImg.classList.add('on');
  } else stillImg.classList.remove('on');
  return resting && f;   // while resting on a still, hold the camera dead still so the two line up
}

// ---------------------------------------------------------------- numbered callouts on the exploded view (thin technical leader lines)
const calloutSvg = $('callouts');
const baseAnchor = new THREE.Object3D(); baseAnchor.position.set(0, .2, 0); robot.add(baseAnchor);
const firstMesh = (grp, test = () => true) => { let f = null; grp.traverse(o => { if (!f && o.isMesh && o.userData.home && test(o)) f = o; }); return f; };
const drumOf = (j) => firstMesh(j.children.find(c => c.isGroup && c.children.some(m => m.isMesh)) || j);
const CALL = [['Gripper', firstMesh(j5, o => o.material === M.black) || gripTip], ['Wrist drive', drumOf(j4) || j4], ['Elbow servo', drumOf(j3) || j3], ['Shoulder gear', drumOf(j2) || j2], ['Base and slew ring', firstMesh(robot, o => o.geometry && o.geometry.type === 'LatheGeometry') || baseAnchor]];
const _cv = new THREE.Vector3();
CALL.forEach(([name], k) => {
  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  g.innerHTML = '<circle r="2.6" class="dot"/><polyline class="ln"/><circle r="11" class="nb"/><text class="nt" text-anchor="middle" dy="3.6">' + String(k + 1).padStart(2, '0') + '</text><text class="lb" dy="4"></text>';
  g.querySelector('.lb').textContent = name.toUpperCase(); calloutSvg.appendChild(g);
});
function updateCallouts(e) {
  const o = smooth(clamp((e - .15) / .5));
  calloutSvg.style.opacity = o.toFixed(3); if (o <= 0) return;
  const W = innerWidth, H = innerHeight, small = W < 700;
  CALL.forEach(([, obj], k) => {
    obj.getWorldPosition(_cv); _cv.project(camera);
    const x = (_cv.x * .5 + .5) * W, y = (-_cv.y * .5 + .5) * H, g = calloutSvg.children[k];
    const right = x < W * (small ? .5 : .72), dir = right ? 1 : -1, ly = y - 34 - (k % 2) * 16, lx = x + dir * (small ? 54 : 96);
    g.querySelector('.dot').setAttribute('cx', x); g.querySelector('.dot').setAttribute('cy', y);
    g.querySelector('.ln').setAttribute('points', `${x},${y} ${x + dir * 22},${ly} ${lx},${ly}`);
    const nx = lx + dir * 13; g.querySelector('.nb').setAttribute('cx', nx); g.querySelector('.nb').setAttribute('cy', ly);
    const nt = g.querySelector('.nt'); nt.setAttribute('x', nx); nt.setAttribute('y', ly);
    const lb = g.querySelector('.lb'); lb.setAttribute('x', nx + dir * 18); lb.setAttribute('y', ly); lb.setAttribute('text-anchor', right ? 'start' : 'end');
    g.style.display = small && k % 2 ? 'none' : '';
  });
}

// ---------------------------------------------------------------- frame loop
const clock = new THREE.Clock(); let lastQ = Q(), first = true, prevH = -1, prevStage = '';
const gw = new THREE.Vector3();
function frame() { frame.n = (frame.n || 0) + 1;
  const dt = Math.min(.05, clock.getDelta()), t = clock.elapsedTime;
  P += (PT - P) * (RM || DBG ? 1 : 1 - Math.exp(-dt * 7));
  const pose = poseAt(P);
  // exploded view: everything flies apart in the intro and fits together as you scroll in
  const ex = 1 - ease(clamp(P / .85));
  for (const m of parts) { m.position.copy(m.userData.home).addScaledVector(m.userData.ex, ex * .42); m.rotation.z = m.userData.spin * ex * .6; }
  applyQ(pose.q); robot.updateMatrixWorld(true);
  // joint speed drives the servo sound and the tool light
  const v = (Math.abs(pose.q.a1 - lastQ.a1) + Math.abs(pose.q.a2 - lastQ.a2) + Math.abs(pose.q.a3 - lastQ.a3) + Math.abs(pose.q.a4 - lastQ.a4) * .6 + Math.abs(pose.q.a5 - lastQ.a5) * .4) / Math.max(dt, 1e-3);
  if (!first) Snd.motion(v); Object.assign(lastQ, pose.q);
  gripTip.getWorldPosition(gw);
  // tiles: one rides in the gripper, the rest sit in the rack (and fly apart in the intro)
  if (pose.held !== prevH) {
    if (pose.held >= 0 && !first) { Snd.hit('grip'); ripple(tiles[pose.held].home.pos, .7); }
    if (prevH >= 0 && pose.held !== prevH && !first) { Snd.hit('thunk'); ripple(tiles[prevH].home.pos, 1); }
    prevH = pose.held;
  }
  tiles.forEach((tt, k) => {
    if (k === pose.held) { _m.copy(gripTip.matrixWorld).multiply(tt.rel); _m.decompose(tt.group.position, tt.group.quaternion, tt.group.scale); explodeTile(tt, pose.ex || 0); }
    else { tt.group.position.copy(tt.home.pos); tt.group.position.y += ex * (.12 + (k % 3) * .05); tt.group.rotation.set(ex * .12 * Math.sin(k * 1.7), tt.home.rotY + ex * .15 * Math.cos(k), 0); explodeTile(tt, ex * .8); }
  });
  // stage text, giant word and events
  const stage = P < .6 ? 'intro' : P >= N + 1.25 ? 'end' : 'p' + Math.min(N - 1, Math.max(0, Math.floor(P - 1.55)));
  if (stage !== prevStage) { prevStage = stage; showStage(stage); }
  const present = P >= 1 && P < N + 1 ? smooth(seg((P - 1) % 1, .8, .95)) : 0;
  if (present > .9 && !frame.clicked) { frame.clicked = true; if (!first) Snd.hit('click'); } if (present < .5) frame.clicked = false;
  word.mesh.material.opacity = lerp(word.mesh.material.opacity, 1, .05);
  // camera
  cameraFor(P, gw);
  const hold = updateStill(dt);
  const tx = hold || DBG ? 0 : px, ty = hold || DBG ? 0 : py;
  spx += (tx - spx) * (hold ? .12 : .04); spy += (ty - spy) * (hold ? .12 : .04); if (DBG) { spx = spy = 0; }
  camPosS.lerp(camPos, RM || DBG ? 1 : .08); camTgtS.lerp(camTgt, RM || DBG ? 1 : .1);
  camera.position.copy(camPosS); camera.position.x += spx * .18; camera.position.y += -spy * .1; camera.lookAt(camTgtS);
  // dynamic light: the gripper glows while it moves, and its glow lands on the floor
  const k = clamp(v / 2.5); toolLight.position.copy(gw); toolLight.intensity = lerp(toolLight.intensity, .05 + k * .45, .15);
  { const L = 4 + k * 4; ledRing.material.color.setRGB(L, .48 * L, .16 * L); }
  gridU.uTime.value = t; gridU.uGlow.value.set(gw.x, gw.z, .4 + k * 1.6); dustU.uTime.value = t;
  dustU.uPtr.value.set(spx * 2.2, 1.3 - spy * 1.4, BASE.z + .6);
  // depth of field holds focus on the gripper and what it carries
  if (bokeh.enabled) bokeh.uniforms.focus.value = camera.position.distanceTo(gw.clone().add(new THREE.Vector3(0, -.12, 0)));
  updateCallouts(ex);
  composer.render(dt);
  first = false;
  perf(dt);
}
function ripple(pos, s) { ripples[ripIdx].set(pos.x, pos.z, clock.elapsedTime, s); ripIdx = (ripIdx + 1) % 4; }
// if frames run slow, drop depth of field first, then resolution
let pf = { n: 0, acc: 0, stage: 0 };
function perf(dt) { if (pf.stage > 1) return; pf.n++; pf.acc += dt; if (pf.n < 90) return; const ms = pf.acc / pf.n * 1000; pf.n = 0; pf.acc = 0;
  if (ms > 30 && bokeh.enabled) { bokeh.enabled = false; pf.stage = 1; } else if (ms > 30 && !ao.configuration.halfRes) { ao.configuration.halfRes = true; pf.stage = 1; } else if (ms > 30) { DPR = Math.max(1, DPR * .75); renderer.setPixelRatio(DPR); resize(); pf.stage = 2; } }

// ---------------------------------------------------------------- page text, index, scroll
const story = $('story');
// chapter text: the old copy lifts away quickly, the new title rises line by line out of a mask, then lead, meta and action follow
let copyTl = null, stageAnim = null;
const words = (el) => [...el.querySelectorAll('.wm>b')];
function byLine(bs) { // group word spans by the line they sit on, so a wrapped title reveals one line at a time
  const rows = []; let top = null;
  bs.forEach((b) => { const t = Math.round(b.parentNode.offsetTop); if (top === null || Math.abs(t - top) > 4) { rows.push([]); top = t; } rows[rows.length - 1].push(b); });
  return rows;
}
function fillCopy(i) {
  const a = list[i], m = a.slug && Designs.meta[a.slug];
  setWord((a.name || '').toUpperCase());
  $('cno').innerHTML = '<b>' + String(i + 1).padStart(2, '0') + '</b> <em>/ ' + String(N).padStart(2, '0') + '</em>';
  const place = m ? m.town : (a.tag || ''); $('cplace').textContent = place;
  const h = $('cname'); h.textContent = '';
  (a.name || '').split(/\s+/).filter(Boolean).forEach((w, k) => { if (k) h.appendChild(document.createTextNode(' ')); const sp = document.createElement('span'); sp.className = 'wm'; const b = document.createElement('b'); b.textContent = w; sp.appendChild(b); h.appendChild(sp); });
  $('cdesc').textContent = a.description || '';
  const meta = $('cmeta'); meta.textContent = '';
  [a.tag && a.tag !== place ? a.tag : null, a.date ? new Date(a.date + 'T00:00:00').toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }) : null].filter(Boolean)
    .forEach((t) => { const sp = document.createElement('span'); sp.textContent = t; meta.appendChild(sp); });
  const go = $('cgo'); go.href = Designs.href(a); go.removeAttribute('target'); if (/^https:/.test(go.href) && go.host !== location.host) { go.target = '_blank'; go.rel = 'noopener'; }
  document.querySelectorAll('#idx button').forEach((b, k) => k === i ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'));
  $('cdot').style.setProperty('--c', m ? m.c : '#6a6e72');
}
function copyIn() {
  const box = $('copy'), no = box.querySelector('.no'), acts = box.querySelector('.acts'), tl = gsap.timeline();
  if (RM) { tl.fromTo([no, $('cname'), $('cdesc'), $('cmeta'), acts], { opacity: 0 }, { opacity: 1, duration: .3, ease: 'none' }); return tl; }
  gsap.set([no, $('cname'), $('cmeta'), acts], { opacity: 1 });
  tl.fromTo(no, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: .7, ease: 'power3.out' }, 0)
    .fromTo('#cdot', { scaleX: 0 }, { scaleX: 1, duration: 1, ease: 'expo.out' }, .05);
  byLine(words($('cname'))).forEach((row, k) => tl.fromTo(row, { yPercent: 112 }, { yPercent: 0, duration: 1.05, ease: 'expo.out' }, .08 + k * .09));
  tl.fromTo('#cdesc', { opacity: 0, y: 14, filter: 'blur(6px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: .95, ease: 'power3.out', clearProps: 'filter' }, .3)
    .fromTo('#cmeta', { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: .8, ease: 'power3.out' }, .44)
    .fromTo(acts, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: .8, ease: 'power3.out' }, .52);
  return tl;
}
function copyOut(done) {
  const box = $('copy'), rest = [box.querySelector('.no'), $('cdesc'), $('cmeta'), box.querySelector('.acts')], tl = gsap.timeline({ onComplete: done });
  if (RM) { tl.to([$('cname'), ...rest], { opacity: 0, duration: .15, ease: 'none' }); return tl; }
  tl.to(words($('cname')), { yPercent: -105, duration: .32, ease: 'power2.in', stagger: .015 }, 0)
    .to(rest, { opacity: 0, y: -8, duration: .26, ease: 'power2.in', stagger: .02 }, 0);
  return tl;
}
function showStage(s) {
  const prev = document.body.dataset.stage;
  document.body.dataset.stage = s;
  if (copyTl) { copyTl.kill(); copyTl = null; }        // a new chapter mid-transition: drop the old one, start from where things are
  if (stageAnim && s !== prev) { stageAnim.kill(); stageAnim = null; }   // (same stage again, e.g. the first frame: let the hero entrance run)
  if (s === 'intro') {
    setWord('THE LAB');
    if (prev && prev !== 'intro') stageAnim = RM ? null : gsap.timeline()   // coming back to the start: the title rises again
      .fromTo('.hero .big b', { yPercent: 112 }, { yPercent: 0, duration: 1.2, ease: 'expo.out', stagger: .1 }, .15)
      .fromTo('.hero .sub, .hero .cta', { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: .9, ease: 'power3.out', stagger: .08 }, .4);
  }
  else if (s === 'end') {
    setWord('ALL TILES');
    stageAnim = RM ? null : gsap.timeline()
      .fromTo('.end .no', { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: .7, ease: 'power3.out' }, .1)
      .fromTo('.end .li', { yPercent: 112 }, { yPercent: 0, duration: 1.1, ease: 'expo.out', stagger: .1 }, .15)
      .fromTo('.end .lead, .end .acts', { opacity: 0, y: 12, filter: 'blur(4px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: .9, ease: 'power3.out', stagger: .08, clearProps: 'filter' }, .4);
  }
  else {
    const i = +s.slice(1);
    const enter = () => { fillCopy(i); copyTl = copyIn(); };
    if (/^p/.test(prev || '') && $('cname').childNodes.length) copyTl = copyOut(enter);   // project to project: old copy leaves first
    else enter();
  }
}
let lenis = null, vh = innerHeight;
const CH = () => vh * (MOB ? 1.1 : 1.25);   // scroll length of one chapter
function layout() { vh = innerHeight; story.style.height = (CH() * (N + 1.5) + vh) + 'px'; }
function scrollFor(p) { return p * CH(); }
function goChapter(i) { const y = scrollFor(1 + i + .95); lenis ? lenis.scrollTo(y, { duration: RM ? 0 : 2.4, easing: (x) => 1 - Math.pow(1 - x, 4) }) : scrollTo(0, y); }
function current() { return Math.min(N - 1, Math.max(0, Math.floor(P - 1.55))); }
$('next').onclick = () => { if (P < 1) goChapter(0); else if (current() < N - 1) goChapter(current() + 1); else lenis ? lenis.scrollTo(scrollFor(N + 1.5)) : scrollTo(0, scrollFor(N + 1.5)); };
$('begin').onclick = () => goChapter(0);
$('top').onclick = () => lenis ? lenis.scrollTo(0, { duration: 2.4 }) : scrollTo(0, 0);
addEventListener('keydown', (e) => {
  if (e.target.closest && e.target.closest('.dsw,input')) return;
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') { e.preventDefault(); $('next').click(); }
  if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); if (P >= 1.5) goChapter(Math.max(0, current() - (P - 1 - current() > .9 ? 0 : 1) - (P - 1 - current() > .9 ? 1 : 0))); else lenis ? lenis.scrollTo(0) : scrollTo(0, 0); }
});
addEventListener('pointermove', (e) => { px = e.clientX / innerWidth - .5; py = e.clientY / innerHeight - .5; });
$('snd').onclick = () => { const on = Snd.toggle(); $('snd').toggleAttribute('data-on', on); $('snd').setAttribute('aria-pressed', String(on)); $('snd').dataset.tip = on ? 'Sound on' : 'Sound off'; };

function resize() {
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); composer.setPixelRatio(DPR); composer.setSize(w, h);
  camera.aspect = w / h; camera.fov = (w / h < .8 ? 52 : MOB ? 46 : (w / h > STILL_ASPECT ? THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(STILL_FOV / 2)) * STILL_ASPECT / (w / h))) : STILL_FOV)); camera.updateProjectionMatrix(); bloom.resolution.set(w / 2, h / 2); dustU.uPx.value = DPR; layout();
}
addEventListener('resize', resize);

// ---------------------------------------------------------------- start
function buildIndex() {
  const ix = $('idx'); ix.textContent = '';
  list.forEach((a, i) => { const m = a.slug && Designs.meta[a.slug], b = document.createElement('button'); b.type = 'button'; b.style.setProperty('--c', m ? m.c : '#6a6e72');
    b.innerHTML = '<em></em><span></span><i></i>'; b.querySelector('em').textContent = String(i + 1).padStart(2, '0'); b.querySelector('span').textContent = a.name; b.onclick = () => goChapter(i); ix.appendChild(b); });
}
let state = { apps: [], priv: [], unlocked: false };
function rebuild() {
  list = state.apps.slice().reverse().concat(state.unlocked ? state.priv.map(a => Object.assign({}, a, { slug: null, tag: 'Private' })) : []);
  N = list.length; buildTiles(list); buildIndex(); layout(); prevStage = ''; prevH = -1;
  if (lenis) lenis.resize(); ScrollTrigger.refresh();
}
const pmrem = new THREE.PMREMGenerator(renderer);
const hdr = new HDRLoader().loadAsync('assets/studio.hdr').then((tx) => { const env = pmrem.fromEquirectangular(tx).texture; scene.environment = env; scene.environmentIntensity = .58; tx.dispose(); }).catch(() => {});
Promise.all([Designs.data(), hdr]).then(([d]) => {
  state = d; Designs.lock($('lock'), state, rebuild); rebuild(); resize();
  gsap.registerPlugin(ScrollTrigger);
  if (!RM) { lenis = new Lenis({ lerp: .085, wheelMultiplier: .9, smoothWheel: true, syncTouch: false }); lenis.on('scroll', ScrollTrigger.update); gsap.ticker.add((tm) => lenis.raf(tm * 1000)); gsap.ticker.lagSmoothing(0); }
  ScrollTrigger.create({ trigger: story, start: 'top top', end: 'bottom bottom', onUpdate: (st) => { if (!DBG) PT = (st.scroll() / CH()); $('bar').style.transform = 'scaleX(' + st.progress.toFixed(4) + ')'; } });
  // settle on the nearest "shown" moment when scrolling stops
  let idle = null; const settle = () => { if (!lenis || P < .2) return; const c = PT - 1; if (c < 0 || PT > N + 1) return; const i = Math.round(c - .95); const tgt = 1 + Math.max(0, Math.min(N - 1, i)) + .95; if (Math.abs(tgt - PT) > .02 && Math.abs(tgt - PT) < .45) lenis.scrollTo(scrollFor(tgt), { duration: 1.1 }); };
  addEventListener('scroll', () => { clearTimeout(idle); idle = setTimeout(settle, 220); }, { passive: true });
  if (DBG) { PT = P = parseFloat(location.hash.split('p=')[1]); }
  renderer.compile(scene, camera);
  gsap.ticker.add(frame);
  gsap.to('#veil', { opacity: 0, duration: 1.4, ease: 'power2.inOut', delay: .2, onComplete: () => $('veil').remove() });
  // hero entrance: the title rises out of its mask as the veil lifts, the lead clears from a soft blur, then the action and top label
  if (RM) gsap.from('.hero .big, .hero .sub, .hero .cta, .top', { opacity: 0, duration: .6, ease: 'none', delay: .4 });
  else {
    stageAnim = gsap.timeline({ delay: .55 })
      .fromTo('.hero .big b', { yPercent: 112 }, { yPercent: 0, duration: 1.5, ease: 'expo.out', stagger: .12 }, 0)
      .fromTo('.hero .sub', { opacity: 0, y: 16, filter: 'blur(6px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: 1.1, ease: 'power3.out', clearProps: 'filter' }, .45)
      .fromTo('.hero .cta', { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 1, ease: 'power3.out' }, .6);
    gsap.fromTo('.top', { opacity: 0 }, { opacity: 1, duration: 1.2, ease: 'power2.out', delay: .95 });
  }
});
window.__lab = { get dbg() { const u = (P - 1) % 1; return { fn: frame.n, RM, u, c1: P >= 1 && P < N + 1, c2: u > .93, c3: Math.abs(PT - P), stills, N, PT, P, idle: still.idle, spx, spy, d: camPosS.distanceTo(camPos), wide: wideView() }; }, get P() { return P; }, set PT(v) { PT = v; }, goChapter, get N() { return N; },
  async exportGLB(opts = {}) {
    const { GLTFExporter } = await import('./vendor/exporter.dev.js');
    const hide = [floor, shadowCatcher, dust]; hide.forEach(o => o.visible = false);   // the hall and plants export; the floor shader is rebuilt in Blender
    const keepVis = []; if (opts.staticOnly) scene.traverse(o => { if (o.isMesh && !o.userData.static && !(o.parent === robot && !o.isGroup)) { if (o.visible) { keepVis.push(o); o.visible = false; } } });
    const cam = camera.clone(); cam.name = 'StillCam'; cam.aspect = STILL_ASPECT; cam.fov = STILL_FOV; cam.updateProjectionMatrix(); scene.add(cam);
    const glb = await new GLTFExporter().parseAsync(scene, { binary: true, onlyVisible: true, maxTextureSize: 2048 });
    scene.remove(cam); hide.forEach(o => o.visible = true); keepVis.forEach(o => o.visible = true);
    let b = ''; const u8 = new Uint8Array(glb); for (let k = 0; k < u8.length; k += 32768) b += String.fromCharCode.apply(null, u8.subarray(k, k + 32768));
    return { glb: btoa(b), cam: { pos: camera.position.toArray(), quat: camera.quaternion.toArray(), fov: STILL_FOV, aspect: STILL_ASPECT }, key: { pos: key.position.toArray(), target: key.target.position.toArray(), color: key.color.getHexString(), intensity: key.intensity }, rim: { pos: rim.position.toArray(), intensity: rim.intensity }, env: scene.environmentIntensity, exposure: renderer.toneMappingExposure, n: N };
  } };
