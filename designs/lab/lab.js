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
let DPR = Math.min(2, devicePixelRatio || 1);
renderer.setPixelRatio(DPR);
// Neutral tone mapping keeps a high-key white white (AgX greys it) while still rolling highlights off softly
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = .78;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;   // r18x PCF honours shadow.radius: one soft, wide-penumbra contact shadow
const scene = new THREE.Scene();
const BG = new THREE.Color('#e9eaea'); scene.background = BG;   // a pale neutral studio grey-white, never blue
// The studio the materials see: a photo studio built from light, then pre-filtered (PMREM) into the reflection map.
// A soft mid-grey cove with one huge overhead softbox, two tall strip boxes behind the subject for crisp edge lines on the
// clear shells, a big frontal scrim, one faintly cool fill and two black flags so glass edges read dark against light.
// The studio HDRI, when it arrives, is mixed in faintly as the room's ambient texture so reflections are not too clean.
function studioEnv(hdrTex) {
  const s = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.BoxGeometry(14, 8, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(.36, .365, .37), side: THREE.BackSide }));
  room.position.y = 2.5; s.add(room);
  if (hdrTex) { hdrTex.mapping = THREE.EquirectangularReflectionMapping; s.background = hdrTex; s.backgroundIntensity = .32; room.material.transparent = true; room.material.opacity = .72; }
  const floorC = new THREE.Mesh(new THREE.PlaneGeometry(14, 14).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(.55, .55, .55) })); floorC.position.y = -1.2; s.add(floorC);
  const panel = (w, h, rgb, pos, look) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(...rgb), side: THREE.DoubleSide })); m.position.set(...pos); m.lookAt(...look); s.add(m); return m; };
  panel(5.2, 3.6, [9, 9, 9], [0, 6.2, .4], [0, 0, .4]);               // the broad overhead key softbox
  panel(.55, 4.6, [9.5, 9.6, 9.9], [-3.4, 2.4, -3.2], [0, 1.2, 0]);   // strip box, back left (edge line)
  panel(.55, 4.6, [8.8, 9.1, 9.7], [3.6, 2.4, -2.8], [0, 1.2, 0]);    // strip box, back right, faintly cool
  panel(4.6, 2.6, [3.4, 3.4, 3.35], [-.6, 2.2, 5.6], [0, 1.2, 0]);     // big frontal scrim
  panel(2.4, 2.8, [2.3, 2.55, 2.9], [5.6, 1.8, 1.6], [0, 1.2, 0]);     // the cool fill, camera right
  panel(2.4, 3.6, [.02, .02, .022], [-5.8, 1.6, 1.4], [0, 1.2, 0]);    // black flag, left
  panel(3.2, 1.2, [.03, .03, .03], [1.4, .1, -5.6], [0, 1.2, 0]);      // low black flag behind: a dark band in the shells' lower edges
  const pm = new THREE.PMREMGenerator(renderer); const rt = pm.fromScene(s, .035); pm.dispose();
  s.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  return rt.texture;
}
scene.environment = studioEnv(null); scene.environmentIntensity = .62;
const envReady = new HDRLoader().loadAsync('assets/studio.hdr').then((tx) => { const old = scene.environment; scene.environment = studioEnv(tx); scene.environmentIntensity = .62; old.dispose(); tx.dispose(); }).catch(() => {});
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
// wall-scale lettering on the studio wall, like a painted gallery title: very light Geist, cropped by the frame,
// with a hairline rule, fine ticks and a mono figure caption underneath, as on a drawing sheet
const word = { c: document.createElement('canvas'), mesh: null, text: '', cap: '' };
word.c.width = 2048; word.c.height = 640;
const wordTex = new THREE.CanvasTexture(word.c); wordTex.colorSpace = THREE.SRGBColorSpace; wordTex.anisotropy = 8;
word.mesh = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 2.25), new THREE.MeshBasicMaterial({ map: wordTex, transparent: true, depthWrite: false, toneMapped: false, opacity: 0 }));
word.mesh.position.set(-.35, 1.95, -3.42); scene.add(word.mesh);
function setWord(t, cap = '') {
  if (t === word.text && cap === word.cap) return; word.text = t; word.cap = cap; const x = word.c.getContext('2d'); x.clearRect(0, 0, 2048, 640);
  const F = (w, s) => `${w} ${s}px Geist,-apple-system,"Helvetica Neue",Arial,sans-serif`;
  let fs = 430; x.font = F(200, fs);
  const w = x.measureText(t).width; if (w > 1960) { fs *= 1960 / w; x.font = F(200, fs); }
  x.fillStyle = 'rgba(24,26,29,.1)'; x.textAlign = 'left'; x.textBaseline = 'alphabetic';
  try { x.letterSpacing = (-fs * .04) + 'px'; } catch (e) {}
  x.fillText(t, 40, 420);
  // hairline baseline rule with ticks every 40 px and a longer one every 200 px, plus a figure caption
  x.fillStyle = 'rgba(24,26,29,.16)'; x.fillRect(40, 470, 1968, 2);
  for (let k = 0; k <= 49; k++) x.fillRect(40 + k * 40, 470, 2, k % 5 ? 10 : 22);
  x.font = '500 30px "Geist Mono",ui-monospace,Menlo,monospace'; x.fillStyle = 'rgba(24,26,29,.22)';
  try { x.letterSpacing = '3px'; } catch (e) {}
  if (cap) x.fillText(cap, 40, 540);
  wordTex.needsUpdate = true;
}

// ---------------------------------------------------------------- the project tiles: machined titanium frame, frosted polycarbonate, printed face
// Each tile is a small precision object: a chamfered brushed-titanium frame held by two hex-socket fasteners, a frosted
// polycarbonate pane with real thickness and a glossy front (Fresnel reflections of the softboxes), the app's name and number
// printed on it in Geist / Geist Mono with a fine millimetre scale, and the app's colour only as one small mark.
const TW = .40, TH = .26, TT = .016, RR = 1.22, SH = .70;
const TB = .0095;                                    // frame border width
const TIW = TW - 2 * TB, TIH = TH - 2 * TB;          // the pane's visible opening
// brushed-metal roughness, drawn once: fine directional streaks (green channel is what roughnessMap reads)
const brushTex = (() => {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const x = c.getContext('2d');
  x.fillStyle = 'rgb(120,120,120)'; x.fillRect(0, 0, 1024, 128);
  for (let k = 0; k < 2600; k++) { const v = 85 + Math.random() * 80 | 0; x.fillStyle = `rgba(${v},${v},${v},.55)`; x.fillRect(Math.random() * 1024 - 200, Math.random() * 128, 80 + Math.random() * 600, Math.random() < .2 ? 1.5 : .7); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
})();
const TM = {
  titanium: new THREE.MeshPhysicalMaterial({ name: 'tile_titanium', color: '#8f9296', metalness: 1, roughness: .48, roughnessMap: brushTex, anisotropy: .8, anisotropyRotation: 0 }),
  alu: new THREE.MeshPhysicalMaterial({ name: 'rack_aluminium', color: '#cdd0d3', metalness: 1, roughness: .6, roughnessMap: brushTex, anisotropy: .7 }),
  graphite: new THREE.MeshPhysicalMaterial({ name: 'graphite', color: '#1c1e21', metalness: .35, roughness: .48 }),
  chrome: new THREE.MeshPhysicalMaterial({ name: 'fastener_chrome', color: '#eceef0', metalness: 1, roughness: .1 }),
  back: new THREE.MeshPhysicalMaterial({ name: 'tile_back', color: '#e3e5e7', roughness: .62, metalness: 0, sheen: .12, sheenColor: new THREE.Color('#ffffff') }),
  // optical polycarbonate (ior 1.585): a frosted pane with a glossy hard-coat on the front and a faint cool body tint
  pane: new THREE.MeshPhysicalMaterial(MOB
    ? { name: 'tile_polycarbonate', color: '#e7eaec', transparent: true, opacity: .86, roughness: .34, clearcoat: 1, clearcoatRoughness: .05, specularIntensity: 1 }
    : { name: 'tile_polycarbonate', color: '#ffffff', transmission: 1, roughness: .42, thickness: .009, ior: 1.585, attenuationColor: new THREE.Color('#aeb7bf'), attenuationDistance: .03, clearcoat: .6, clearcoatRoughness: .04, specularIntensity: .9 }),
};
const glassMat = TM.pane;   // (old name, kept for anything that still refers to it)
// shared tile geometry (built once for every tile)
const TG = (() => {
  const rr = (w, h, r) => { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; };
  const outer = rr(TW, TH, .009); const hole = rr(TIW, TIH, .0035); outer.holes.push(new THREE.Path(hole.getPoints(6)));
  const ch = .0009, frame = new THREE.ExtrudeGeometry(outer, { depth: TT - 2 * ch, bevelEnabled: true, bevelThickness: ch, bevelSize: ch, bevelSegments: 1, curveSegments: 6 }).translate(0, 0, -(TT - 2 * ch) / 2);
  // planar uv along x so the brushing runs the long way
  { const p = frame.attributes.position, uv = frame.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) * 2.2 + p.getZ(i) * 3, p.getY(i) * 2.2); }
  const head = new THREE.LatheGeometry([[0, 0], [.0029, 0], [.0031, .0003], [.0031, .0009], [.0026, .0014], [0, .0015]].map(([a, b]) => new THREE.Vector2(a, b)), 24).rotateX(Math.PI / 2);
  const socket = new THREE.CylinderGeometry(.00125, .00125, .0004, 6).rotateX(Math.PI / 2);
  return {
    frame, head, socket,
    pane: new RoundedBoxGeometry(TIW + .003, TIH + .003, .009, 2, .0015),
    back: new RoundedBoxGeometry(TIW + .003, TIH + .003, .0018, 1, .0008),
    face: new THREE.PlaneGeometry(TIW, TIH),
  };
})();
const FZ = { face: .0065, pane: .0015, back: -.0058 };   // resting depth of each layer (frame front face sits at +TT/2)
const rack = new THREE.Group; scene.add(rack);
let tiles = [];
function tileFace(a, m, n = 0) {
  const W = 1024, H = Math.round(1024 * TIH / TIW), c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const col = m ? m.c : '#6a6e72', glyph = m ? m.g : (a.name || '?').slice(0, 1), INK = '#16181b', MID = '#5d6268', FAINT = 'rgba(36,40,44,.42)';
  const SANS = 'Geist,-apple-system,"Helvetica Neue",Arial,sans-serif', MONO = '"Geist Mono",ui-monospace,Menlo,monospace';
  const mm = W / (TIW * 1000), L = 54;                     // pixels per millimetre, left margin
  const ls = (v) => { try { x.letterSpacing = v; } catch (e) {} };
  // a fine millimetre scale along the top edge: 1 mm ticks, longer every 10 mm, numbered every 50 mm
  x.fillStyle = FAINT; x.font = `500 15px ${MONO}`; x.textBaseline = 'top'; x.textAlign = 'center';
  for (let k = 0; k * mm < W - 20; k++) { const px = 20 + k * mm, h = k % 10 === 0 ? 16 : k % 5 === 0 ? 10 : 6; x.fillRect(Math.round(px), 0, 1, h); if (k % 50 === 0 && k) x.fillText(String(k), px, 20); }
  // number, module code
  x.textAlign = 'left'; x.textBaseline = 'alphabetic'; ls('1px');
  x.fillStyle = INK; x.font = `500 34px ${MONO}`; const no = String(a.__i + 1).padStart(2, '0'); x.fillText(no, L, 104);
  x.fillStyle = MID; x.font = `500 21px ${MONO}`; ls('2px');
  x.fillText((n ? '/ ' + String(n).padStart(2, '0') : '') + '   MOD-' + no + '·TIF', L + x.measureText(no).width + 64, 102);
  // the app's colour: one small rounded mark with its glyph, top right
  const S = 62, X = W - L - S, Y = 56; ls('0px');
  x.fillStyle = col; x.beginPath(); x.roundRect(X, Y, S, S, 12); x.fill();
  x.fillStyle = '#fff'; x.font = `650 34px ${SANS}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(glyph, X + S / 2, Y + S / 2 + 2);
  // name: large, tight, graphite ink
  x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.fillStyle = INK;
  const name = (a.name || '').toUpperCase(); let fs = 80; ls('-1.5px'); x.font = `600 ${fs}px ${SANS}`;
  while (x.measureText(name).width > W - 2 * L && fs > 38) { fs -= 3; x.font = `600 ${fs}px ${SANS}`; }
  x.fillText(name, L - 3, H - 128);
  // tag line with a short colour bar, and the part's dimensions at the right
  x.fillStyle = col; x.fillRect(L, H - 92, 30, 4);
  x.fillStyle = MID; x.font = `500 22px ${MONO}`; ls('3px'); x.fillText((a.tag || (m ? m.town : 'Private')).toUpperCase(), L + 46, H - 84);
  x.textAlign = 'right'; x.fillStyle = MID; x.font = `500 17px ${MONO}`; ls('2px'); x.fillText(`${Math.round(TW * 1000)} × ${Math.round(TH * 1000)} × ${Math.round(TT * 1000)} MM`, W - L, H - 84);
  // the glazing gasket: a thin dark seal where the pane meets the frame's inner lip
  x.strokeStyle = 'rgba(18,20,22,.55)'; x.lineWidth = 5; x.beginPath(); x.roundRect(2.5, 2.5, W - 5, H - 5, 9); x.stroke();
  x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 1.5; x.beginPath(); x.roundRect(6, 6, W - 12, H - 12, 7); x.stroke();
  // a hairline datum with end ticks, bottom
  x.fillStyle = FAINT; x.fillRect(L, H - 52, W - 2 * L, 1); x.fillRect(L, H - 60, 1, 17); x.fillRect(W - L - 1, H - 60, 1, 17);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (a.slug) { const im = new Image(); im.onload = () => { const S2 = 96, X2 = W - L - S2, Y2 = 44;   // the app's own icon replaces the letter mark
      x.clearRect(X2 - 4, Y2 - 4, S2 + 8, S2 + 8); x.fillStyle = '#eeefef'; x.fillRect(X2 - 4, Y2 - 4, S2 + 8, S2 + 8);
      x.save(); x.beginPath(); x.roundRect(X2, Y2, S2, S2, 20); x.clip(); x.drawImage(im, X2, Y2, S2, S2); x.restore();
      x.strokeStyle = 'rgba(20,22,24,.18)'; x.lineWidth = 1.5; x.beginPath(); x.roundRect(X2 + .75, Y2 + .75, S2 - 1.5, S2 - 1.5, 20); x.stroke(); t.needsUpdate = true; };
    im.onerror = () => {}; im.src = '../../' + a.slug + '/favicon.svg'; }
  return t;
}
function buildTiles(list) {
  tiles.forEach(t => { t.group.removeFromParent(); t.L.face.material.map.dispose(); t.L.face.material.dispose(); }); tiles = [];
  rack.clear();
  const n = Math.max(1, list.length);
  const span = THREE.MathUtils.degToRad(150), step = n > 1 ? span / (n - 1) : 0;
  // the curved brushed-aluminium shelf behind the arm, with a graphite slot
  const a0 = Math.PI - span / 2 - .16, a1 = Math.PI + span / 2 + .16;
  const shelfShape = new THREE.Shape(); const ri = RR - .07, ro = RR + .07;
  for (let k = 0; k <= 48; k++) { const a = a0 + (a1 - a0) * k / 48; shelfShape[k ? 'lineTo' : 'moveTo'](Math.sin(a) * ro, Math.cos(a) * ro); }
  for (let k = 48; k >= 0; k--) { const a = a0 + (a1 - a0) * k / 48; shelfShape.lineTo(Math.sin(a) * ri, Math.cos(a) * ri); }
  const shelfGeo = new THREE.ExtrudeGeometry(shelfShape, { depth: .05, bevelEnabled: true, bevelThickness: .004, bevelSize: .004, bevelSegments: 1, curveSegments: 4 }).rotateX(Math.PI / 2);
  { const p = shelfGeo.attributes.position, uv = shelfGeo.attributes.uv; for (let i = 0; i < p.count; i++) { const ang = Math.atan2(p.getX(i), p.getZ(i)); uv.setXY(i, ang * 1.4, p.getY(i) * 3 + Math.hypot(p.getX(i), p.getZ(i)) * 3); } }
  const shelf = new THREE.Mesh(shelfGeo, TM.alu); shelf.userData.static = true; shelf.position.set(BASE.x, SH, BASE.z); shelf.castShadow = shelf.receiveShadow = true; rack.add(shelf);
  const slotGeo = new THREE.ExtrudeGeometry(shelfShape, { depth: .006, bevelEnabled: false }).rotateX(Math.PI / 2).scale(1, 1, 1);
  const slot = new THREE.Mesh(slotGeo, TM.graphite); slot.position.set(BASE.x, SH + .014, BASE.z); slot.scale.set(1, 1, 1); rack.add(slot);
  for (const a of [a0 + .05, a1 - .05, Math.PI]) { // legs
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(.016, .016, SH, 32), TM.alu); leg.userData.static = true; leg.position.set(BASE.x + Math.sin(a) * RR, SH / 2 - .03, BASE.z + Math.cos(a) * RR); leg.castShadow = true; rack.add(leg);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(.042, .046, .01, 32), TM.graphite); foot.position.set(leg.position.x, .005, leg.position.z); rack.add(foot);
  }
  list.forEach((a, i) => {
    a.__i = i; const m = a.slug && Designs.meta[a.slug];
    const ang = n > 1 ? Math.PI - span / 2 + step * i : Math.PI;
    const pos = new THREE.Vector3(BASE.x + Math.sin(ang) * RR, SH + TH / 2 - .006, BASE.z + Math.cos(ang) * RR);
    const group = new THREE.Group; group.position.copy(pos); group.rotation.y = ang + Math.PI; // face the arm
    const L = {};
    L.glass = new THREE.Mesh(TG.pane, TM.pane); L.glass.position.z = FZ.pane; group.add(L.glass);
    L.back = new THREE.Mesh(TG.back, TM.back); L.back.position.z = FZ.back; group.add(L.back);
    L.frame = new THREE.Group; group.add(L.frame);
    L.frame.add(new THREE.Mesh(TG.frame, TM.titanium));
    for (const [sx, sy] of [[-1, 1], [1, -1]]) { // two hex-socket fasteners on the frame's front face, diagonal corners
      const fx = sx * (TW / 2 - TB / 2), fy = sy * (TH / 2 - TB / 2);
      const h = new THREE.Mesh(TG.head, TM.chrome); h.position.set(fx, fy, TT / 2 - .0002); L.frame.add(h);
      const k = new THREE.Mesh(TG.socket, TM.graphite); k.position.set(fx, fy, TT / 2 + .0013); k.rotation.z = i * .7 + sx; L.frame.add(k);
    }
    L.face = new THREE.Mesh(TG.face, new THREE.MeshPhysicalMaterial({ map: tileFace(a, m, list.length), transparent: true, roughness: .5, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2 }));
    L.face.position.z = FZ.face; group.add(L.face);
    group.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    L.glass.castShadow = false; L.face.castShadow = false;   // light passes the pane: the frame and back plate cast the tile's shadow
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
function explodeTile(t, e, normalScale = 1) { // layers apart along the tile's normal, like an assembly drawing
  t.L.face.position.z = FZ.face + e * .16 * normalScale;
  t.L.glass.position.z = FZ.pane + e * .07 * normalScale;
  t.L.back.position.z = FZ.back - e * .07 * normalScale;
  t.L.frame.position.z = -e * .13 * normalScale; t.L.frame.scale.setScalar(1 + e * .06);
}

// ---------------------------------------------------------------- lights
// Product-photography lighting. The shape of every highlight comes from the studio environment's softboxes (above);
// these lights add the direct component: one broad overhead key (the only shadow caster, soft and wide), a faintly cool
// fill from camera right, and a crisp back rim that draws bright edge lines along the clear shells and the tile frames.
const key = new THREE.DirectionalLight('#fffcf7', 1.9); key.position.set(-.7, 5.6, 1.2); key.castShadow = true;
key.shadow.mapSize.set(MOB ? 1024 : 2048, MOB ? 1024 : 2048); key.shadow.camera.left = -2.4; key.shadow.camera.right = 2.4; key.shadow.camera.top = 2.4; key.shadow.camera.bottom = -2.4;
key.shadow.camera.near = 2; key.shadow.camera.far = 9; key.shadow.radius = MOB ? 4 : 7; key.shadow.blurSamples = 12; key.shadow.bias = -.0003; key.shadow.normalBias = .018;
key.target.position.set(0, .5, -.8); scene.add(key, key.target);
const fill = new THREE.DirectionalLight('#e6eef6', .42); fill.position.set(3.4, 1.6, 3.2); fill.target.position.set(0, .8, -.8); scene.add(fill, fill.target);   // icy, very low
const rim = new THREE.DirectionalLight('#f4f8ff', 1.35); rim.position.set(2.6, 3.0, -4.2); rim.target.position.set(0, .9, -.6); scene.add(rim, rim.target);
const rimL = new THREE.DirectionalLight('#ffffff', .7); rimL.position.set(-3.2, 2.2, -3.6); rimL.target.position.set(0, .9, -.6); scene.add(rimL, rimL.target);
// the gripper's faint warm spill while it moves: the frame loop drives its intensity, the colour is scaled way down so the
// inverse-square near field never paints an orange hotspot on the tile it is holding
const toolLight = new THREE.PointLight(new THREE.Color('#ff7a2a').multiplyScalar(.05), 0, .6, 2); scene.add(toolLight);

// ---------------------------------------------------------------- dust in the light (removed: the studio is clean air; stubs keep the old hooks harmless)
const dustU = { uTime: { value: 0 }, uPtr: { value: new THREE.Vector3() }, uPx: { value: DPR } };
const dust = new THREE.Group(); dust.visible = false;

// ---------------------------------------------------------------- post: bloom and depth of field
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { samples: 4, type: THREE.HalfFloatType }));
const ao = new N8AOPass(scene, camera, innerWidth, innerHeight);
// contact-scale ambient occlusion: tight radius so seams, fasteners and the base read as machined, graphite not brown
Object.assign(ao.configuration, { aoRadius: .22, distanceFalloff: .45, intensity: 2.4, aoSamples: MOB ? 8 : 16, denoiseSamples: MOB ? 4 : 8, denoiseRadius: 10, halfRes: MOB, gammaCorrection: false, color: new THREE.Color('#121417') });
composer.addPass(ao);
// bloom only softens true specular peaks (threshold well above paper white); no halos on the UI or the backdrop
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .07, .28, 7); composer.addPass(bloom);
const bokeh = new BokehPass(scene, camera, { focus: 3.2, aperture: .0011, maxblur: .0045 }); bokeh.enabled = !MOB; composer.addPass(bokeh);
composer.addPass(new OutputPass());
// the print grade: neutral whites, graphite (not black, not blue) shadows, a whisper of cool in the top highlights,
// gentle filmic toe and shoulder, a soft optical falloff at the corners and fine animated grain
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uCA: { value: MOB ? 0 : .0007 }, uTime: { value: 0 }, uGrain: { value: MOB ? .012 : .016 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uCA, uTime, uGrain; varying vec2 vUv;
    float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    void main(){ vec2 d = vUv - .5; float r2 = dot(d,d);
      vec3 c = vec3(texture2D(tDiffuse, vUv - d*uCA*r2*8.).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv + d*uCA*r2*8.).b);
      float l = dot(c, vec3(.2126,.7152,.0722));
      c = mix(vec3(l), c, .9);                                                 // restrained saturation: a printed photograph
      c = c + (c - .5) * .09 * (1. - abs(c - .5) * 2.);                         // gentle S-curve
      c = mix(vec3(.035,.038,.042), vec3(1.), c);                               // lift the toe: shadows are graphite, never crushed
      c += vec3(-.004,.0,.007) * smoothstep(.62,1.,l);                          // faint icy cast only in the brightest highlights
      c *= 1. - .07 * smoothstep(.12,.5,r2);                                    // soft lens falloff
      c += (h(gl_FragCoord.xy + fract(uTime) * 917.) - .5) * uGrain * (1. - .5 * l);   // fine grain, quieter in the whites
      gl_FragColor = vec4(clamp(c,0.,1.), 1.); }`,
});
{ const r = grade.render.bind(grade); grade.render = (...a) => { grade.uniforms.uTime.value = (window.Designs && Designs.motion ? Designs.motion.time(performance.now()) : performance.now()) / 1000; r(...a); }; }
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
let list = [], N = 0, P = 0, PT = 0, vP = 0;  // P = story position in chapters (a critically damped spring on PT, so every move starts and stops with mass), PT = where the scroll wants it
const homeQ = ik(new THREE.Vector3(0, 1.08, BASE.z + .5), -90, 0, 0);
// three presentation set-ups, used in turn: the arm reaches out to one side, and the wrist rolls the tile back toward
// the lens, so the tile reads face-on while the arm is seen in three-quarter. phi: where the arm reaches (rad, around
// the base), psi: which way the tile ends up facing; the roll that gives psi is solved once the tiles exist (solvePresent)
const PRES = [   // the camera sits to the right of the arm's own plane, so the arm sweeps in from the right, behind and beside the tile
  { phi: .28, psi: .62, h: .08, d: 1.45, a: .06, kx: .13, ky: .01 },      // three-quarter: the upper arm leaves the top right of the frame
  { phi: -.3, psi: .2, h: -.16, d: 1.46, a: .04, kx: .125, ky: -.03 },    // low: just under the tile, the arm looming over it
  { phi: .05, psi: .36, h: .05, d: 1.12, a: .22, kx: .115, ky: -.02 },        // tight and oblique: fingers, tile edge and the glass thickness
];
PRES.forEach(c => { c.at = new THREE.Vector3(BASE.x + Math.sin(c.phi) * .95, 1.33, BASE.z + Math.cos(c.phi) * .95); c.roll = Math.PI; c.C = c.at.clone(); c.n = new THREE.Vector3(0, 0, 1); });
const presCfg = (k) => PRES[((k % 3) + 3) % 3];
const tmpQ = Q(), qa = Q(), qb = Q();
function aboveQ(t, grip, roll = 0, lift = .2) { return ik(t.grip.clone().add(new THREE.Vector3(0, lift, 0)), -90, roll, grip); }
function atQ(t, grip) { return ik(t.grip, -90, 0, grip); }
function presentQ(grip, k = 0) { const c = presCfg(k); return ik(c.at, -76, c.roll, grip); }
// for each set-up: find the wrist roll that turns the tile to face psi, and keep where the tile then sits and faces
function solvePresent() {
  if (!tiles.length || !tiles[0].rel) return;
  const keep = Q(); Object.assign(keep, { a1: j1.rotation.y, a2: -j2.rotation.x, a3: -j3.rotation.x, a4: -j4.rotation.x, a5: j5.rotation.z, grip: 0 });
  const rel = tiles[0].rel, n = new THREE.Vector3(), probe = (c, roll) => { applyQ(ik(c.at, -76, roll, 1)); robot.updateMatrixWorld(true); _m.copy(gripTip.matrixWorld).multiply(rel); n.set(0, 0, 1).transformDirection(_m); return Math.atan2(n.x, n.z); };
  for (const c of PRES) {
    let best = 1e9;
    for (let s = -44; s <= 44; s++) { const r = Math.PI + s * .025, e = Math.abs(Math.atan2(Math.sin(probe(c, r) - c.psi), Math.cos(probe(c, r) - c.psi))); if (e < best) { best = e; c.roll = r; } }
    probe(c, c.roll); c.C.setFromMatrixPosition(_m); c.n.copy(n);
  }
  applyQ(keep); robot.updateMatrixWorld(true);
}
let held = -1; const heldRel = new THREE.Matrix4(), _m = new THREE.Matrix4();
function poseAt(p) {
  // returns { q, held: tile index or -1, heldExplode, placed explode per tile }
  if (!N || p < 1) return { q: homeQ, held: -1 };
  const i = Math.min(N - 1, Math.floor(p - 1)), u = Math.min(1, p - 1 - i);
  if (p >= N + 1) { const v = seg(p - (N + 1), 0, .5), last = N - 1; // close: put the last tile back and rest
    if (v < .6) { const w = v / .6; return { q: mixQ(presentQ(1, last), aboveQ(tiles[last], 1), ease(w), tmpQ), held: last, ex: 0 }; }
    if (v < .8) { const w = (v - .6) / .2; return { q: mixQ(aboveQ(tiles[last], 1), atQ(tiles[last], w < .7 ? 1 : 0), ease(Math.min(1, w / .7)), tmpQ), held: w < .7 ? last : -1, ex: 0 }; }
    return { q: mixQ(atQ(tiles[last], 0), homeQ, ease((v - .8) / .2), tmpQ), held: -1 };
  }
  const prev = i - 1, t = tiles[i], tp = tiles[prev];
  let q, h = -1, ex = 0;
  if (u < .08) { q = prev >= 0 ? presentQ(1, prev) : homeQ; h = prev; }
  else if (u < .30 && prev >= 0) { q = mixQ(presentQ(1, prev), aboveQ(tp, 1), ease(seg(u, .08, .30)), tmpQ); h = prev; ex = Math.sin(seg(u, .08, .30) * Math.PI) * .35; }
  else if (u < .36 && prev >= 0) { q = mixQ(aboveQ(tp, 1), atQ(tp, 1), ease(seg(u, .30, .36)), tmpQ); h = prev; }
  else if (u < .40 && prev >= 0) { q = atQ(tp, 1 - smooth(seg(u, .36, .40))); h = u < .38 ? prev : -1; }
  else if (u < .46 && prev >= 0) { q = mixQ(atQ(tp, 0), aboveQ(tp, 0), ease(seg(u, .40, .46)), tmpQ); }
  else if (u < .60) { const from = prev >= 0 ? aboveQ(tp, 0) : homeQ; q = mixQ(from, aboveQ(t, 0), ease(seg(u, prev >= 0 ? .46 : .08, .60)), tmpQ); }
  else if (u < .66) { q = mixQ(aboveQ(t, 0), atQ(t, 0), ease(seg(u, .60, .66)), tmpQ); }
  else if (u < .70) { q = atQ(t, smooth(seg(u, .66, .70))); h = u >= .68 ? i : -1; }
  else if (u < .76) { q = mixQ(atQ(t, 1), aboveQ(t, 1), ease(seg(u, .70, .76)), tmpQ); h = i; }
  else if (u < .92) { const w = seg(u, .76, .92); q = mixQ(aboveQ(t, 1), presentQ(1, i), ease(w), tmpQ); h = i; ex = smooth(seg(u, .76, .84)) * (1 - smooth(seg(u, .84, .93))); }
  else { q = presentQ(1, i); h = i; }
  return { q, held: h, ex };
}
// joint inertia: the commanded angles are already S-curves; on top, each heavy joint lags its own acceleration a touch
// and settles back through a lightly damped spring, so a stop reads as mass coming to rest, not a keyframe ending
const sag = { j: ['a2', 'a3', 'a4'], k: [.0007, .0009, .0012], o: [0, 0, 0], v: [0, 0, 0], last: [0, 0, 0], lv: [0, 0, 0], acc: [0, 0, 0], init: false };
function sagQ(q, dt, out) {
  Object.assign(out, q); if (RM || DBG || dt <= 0) return out;
  sag.j.forEach((n, k) => {
    const vel = sag.init ? (q[n] - sag.last[k]) / dt : 0, acc = sag.init ? (vel - sag.lv[k]) / dt : 0; sag.last[k] = q[n]; sag.lv[k] = vel;
    sag.acc[k] += (acc - sag.acc[k]) * (1 - Math.exp(-dt * 18));
    const tgt = clamp(-sag.acc[k] * sag.k[k], -.018, .018), w = 12, z = .55;
    sag.v[k] += (w * w * (tgt - sag.o[k]) - 2 * z * w * sag.v[k]) * dt; sag.o[k] += sag.v[k] * dt;
    out[n] = q[n] + sag.o[k];
  });
  sag.init = true; return out;
}

// ---------------------------------------------------------------- camera: editorial set-ups per chapter, joined by critically damped springs
// each chapter has a working view (the arm crossing to the rack) and a resting view (the tile held up to the lens);
// they turn through three set-ups so no two neighbouring chapters are shot the same way. Composition is done by aiming:
// compose() moves the subject off centre (right of the copy on wide screens, into the upper half on phones).
const UP = new THREE.Vector3(0, 1, 0), DEG = Math.PI / 180;
const camPos = new THREE.Vector3(), camTgt = new THREE.Vector3(), camPosS = new THREE.Vector3(0, 1.6, 4), camTgtS = new THREE.Vector3(0, 1, -1);
const camVel = new THREE.Vector3(), tgtVel = new THREE.Vector3();
let camFov = 1, camFovS = 1, fovBase = MOB ? 46 : 34;
let px = 0, py = 0, spx = 0, spy = 0, spvx = 0, spvy = 0;
const drift = { a: 0, idle: 0 };
const shot = () => ({ p: new THREE.Vector3(), t: new THREE.Vector3(), f: 1 });
const SA = shot(), SB = shot(), SC = shot();
const _cf = new THREE.Vector3(), _cr = new THREE.Vector3(), _cu = new THREE.Vector3();
function compose(s, kx, ky, kyPhone = ky) {
  if (MOB) s.p.sub(s.t).multiplyScalar(1.32).add(s.t);
  const wide = wideView(); if (!wide) { kx = 0; ky = kyPhone; }
  _cf.subVectors(s.t, s.p); const d = _cf.length(); _cf.divideScalar(d);
  _cr.crossVectors(_cf, UP).normalize(); _cu.crossVectors(_cr, _cf);
  const h = 2 * d * Math.tan(fovBase * s.f * DEG / 2), w = h * camera.aspect;
  s.t.addScaledVector(_cr, -kx * w).addScaledVector(_cu, -ky * h); return s;
}
function mixShot(a, b, k, out) { out.p.lerpVectors(a.p, b.p, k); out.t.lerpVectors(a.t, b.t, k); out.f = lerp(a.f, b.f, k); return out; }
function introShot(s, p) { // the exploded assembly, shot like a technical product photograph: three-quarter, slightly above, filling the right of the frame
  const e = ease(p);
  s.p.set(BASE.x + lerp(2.05, 1.9, e), lerp(1.62, 1.55, e), BASE.z + lerp(3.3, 3.4, e)); s.t.set(BASE.x - .02, lerp(1.08, .98, e), BASE.z - .1); s.f = .92;
  return compose(s, .2, .02, .12);
}
function presentShot(k, s) { // the tile face-on, the arm in three-quarter behind it
  const c = presCfg(k), yaw = Math.atan2(c.n.x, c.n.z) + c.a;
  s.p.set(c.C.x + Math.sin(yaw) * c.d, c.C.y + c.h, c.C.z + Math.cos(yaw) * c.d); s.t.copy(c.C); s.f = 1;
  return compose(s, c.kx, c.ky, .2);
}
function wideShot(i, s, gw) {
  const ty = ((i % 3) + 3) % 3, t = tiles[i];
  if (ty === 0) { s.p.set(BASE.x - 1.7, 2.3, BASE.z + 3.0); s.t.set(BASE.x + .05, .62, BASE.z - .45); s.f = .94; }        // high three-quarter from the left, looking down into the rack
  else if (ty === 1) { s.p.set(BASE.x + 1.75, .42, BASE.z + 2.9); s.t.set(BASE.x - .1, .9, BASE.z - .55); s.f = .96; }    // low from the right, the floor in front
  else { const a = t.ang + Math.PI + (i % 2 ? .6 : -.6); s.p.set(BASE.x + Math.sin(a) * 2.8, 1.78, BASE.z + Math.cos(a) * 2.8);  // over the arm, toward the tile it is after
    s.t.set(BASE.x + Math.sin(t.ang) * .5, .8, BASE.z + Math.cos(t.ang) * .5); s.f = .92; }
  s.t.lerp(gw, .12); return compose(s, .11, 0, .1);
}
function macroShot(i, s) { // extreme close-up beside the gripper as it closes on the tile in the rack
  const t = tiles[i], dx = -Math.sin(t.ang), dz = -Math.cos(t.ang), sx = -dz * (i % 2 ? 1 : -1), sz = dx * (i % 2 ? 1 : -1);
  s.p.set(t.grip.x + dx * .36 + sx * .74, t.grip.y + .25, t.grip.z + dz * .36 + sz * .74); s.t.set(t.grip.x, t.grip.y - .04, t.grip.z); s.f = .74;
  return compose(s, .09, .02, .12);
}
function endShot(s) { // low, from the left: the arm parked on the right, the rack running out of frame
  // the overview: high and in front, looking down over the parked arm so the whole curved rack reads as one row of tiles
  if (camera.aspect < .8) { s.p.set(BASE.x, 3.0, BASE.z + 3.9); s.t.set(BASE.x, .55, BASE.z - .7); }
  else { s.p.set(BASE.x + .25, 2.75, BASE.z + 2.7); s.t.set(BASE.x, .42, BASE.z - .5); }
  s.f = 1; if (MOB) s.p.sub(s.t).divideScalar(1.32).add(s.t);   // compose() widens phone shots; this one is already sized
  return compose(s, .14, -.02, .1);
}
function cameraFor(p, gripWorld) {
  let out;
  if (!N || p < 1) { introShot(SA, clamp(p)); if (N && p > 0) { wideShot(0, SB, gripWorld); mixShot(SA, SB, smooth(seg(p, .15, 1)), SC); out = SC; } else out = SA; }
  else if (p >= N + 1) { const v = seg(p - (N + 1), 0, .5); presentShot(N - 1, SA); endShot(SB); out = mixShot(SA, SB, smooth(seg(v, .05, .85)), SC); }
  else {
    const i = Math.min(N - 1, Math.floor(p - 1)), u = p - 1 - i, ty = i % 3;
    wideShot(i, SB, gripWorld);
    if (ty === 1) { macroShot(i, SC); mixShot(SB, SC, smooth(seg(u, .5, .62)), SB); }
    if (u < .5) { if (i > 0) { presentShot(i - 1, SA); out = mixShot(SA, SB, smooth(seg(u, .04, .24)), SC); } else out = SB; }
    else { presentShot(i, SA); out = mixShot(SB, SA, smooth(seg(u, .74, .94)), SC); }
  }
  camPos.copy(out.p); camTgt.copy(out.t); camFov = out.f;
}
// exact critically damped spring step for a vector (no overshoot, frame-rate independent)
function spring3(x, v, target, w, dt) {
  const k = Math.exp(-w * dt);
  for (const c of ['x', 'y', 'z']) { const d = x[c] - target[c], tmp = (v[c] + w * d) * dt; v[c] = (v[c] - w * tmp) * k; x[c] = target[c] + (d + tmp) * k; }
}

// ---------------------------------------------------------------- 4K stills: when you stop on a tile, a path-traced render of that exact view fades in
// The stills match the resting camera of each chapter (vertical FOV 34 deg at aspect 2, as exportGLB's StillCam). The
// resting views changed with the editorial set-ups (rev 2), so stills rendered for the old views are ignored until
// they are rendered again and the manifest says "rev": 2.
const STILL_FOV = 34, STILL_ASPECT = 2, STILL_REV = 2;
const stillImg = $('still'); let stills = null, stillOn = -1, still = { idle: 0, want: -1 };
fetch('stills/manifest.json').then(r => r.ok ? r.json() : null).then(m => { stills = m; }).catch(() => {});
const wideView = () => !MOB && innerWidth / innerHeight > 1.2;
function stillFor(i) { return stills && stills.rev === STILL_REV && stills.n === N && stills.files && stills.files[i] ? stills.files[i] : null; }
function updateStill(dt, cur) {
  const u = (P - 1) % 1, i = Math.floor(P - 1);
  const resting = !RM && wideView() && P >= 1 && P < N + 1 && u > .93 && Math.abs(PT - P) < .002;
  const now = performance.now() / 1000; still.since = resting ? (still.since || now) : 0; still.idle = resting ? now - still.since : 0;
  const f = resting ? stillFor(i) : null;
  const aligned = Math.abs(spx) < .003 && Math.abs(spy) < .003 && drift.a < .01 && camPosS.distanceTo(camPos) < .002;
  if (f && still.idle > .45 && aligned) {
    if (stillImg.dataset.src !== f) { stillImg.classList.remove('on'); stillImg.dataset.src = f; stillImg.onload = () => { if (stillImg.dataset.src === f) stillImg.classList.add('on'); }; stillImg.src = f; }
    else if (stillImg.complete && stillImg.naturalWidth) stillImg.classList.add('on');
  } else stillImg.classList.remove('on');
  return resting && f;   // while resting on a still, hold the camera dead still so the two line up
}

// ---------------------------------------------------------------- numbered callouts on the exploded view, drawn like an assembly drawing
// a dot on the part, a leader to a balloon with the item number, the part name on a shoulder line and its part number under it
const calloutSvg = $('callouts'), SVGNS = 'http://www.w3.org/2000/svg';
const baseAnchor = new THREE.Object3D(); baseAnchor.position.set(0, .2, 0); robot.add(baseAnchor);
const firstMesh = (grp, test = () => true) => { let f = null; grp.traverse(o => { if (!f && o.isMesh && o.userData.home && test(o)) f = o; }); return f; };
const drumOf = (j) => firstMesh(j.children.find(c => c.isGroup && c.children.some(m => m.isMesh)) || j);
const CALL = [['Gripper', 'LA-150', firstMesh(j5, o => o.material === M.black) || gripTip], ['Wrist drive', 'LA-140', drumOf(j4) || j4], ['Elbow servo', 'LA-130', drumOf(j3) || j3], ['Shoulder gear', 'LA-120', drumOf(j2) || j2], ['Base and slew ring', 'LA-110', firstMesh(robot, o => o.geometry && o.geometry.type === 'LatheGeometry') || baseAnchor]];
const _cv = new THREE.Vector3();
CALL.forEach(([name, pn], k) => {
  const g = document.createElementNS(SVGNS, 'g');
  g.innerHTML = '<circle r="2.2" class="dot"/><circle r="6" class="halo"/><polyline class="ln"/><circle r="10.5" class="nb"/><text class="nt" text-anchor="middle" dy="3.4">' + String(k + 1).padStart(2, '0') + '</text><line class="sh"/><text class="lb"></text><text class="pn"></text>';
  g.querySelector('.lb').textContent = name.toUpperCase(); g.querySelector('.pn').textContent = pn + ' \u00b7 QTY 1'; calloutSvg.appendChild(g);
});
const set = (el, o) => { for (const k in o) el.setAttribute(k, typeof o[k] === 'number' ? o[k].toFixed(1) : o[k]); };
function updateCallouts(e) {
  const o = smooth(clamp((e - .15) / .5));
  calloutSvg.style.opacity = o.toFixed(3); if (o <= 0) return;
  const W = innerWidth, H = innerHeight, small = W < 700;
  CALL.forEach(([, , obj], k) => {
    obj.getWorldPosition(_cv); _cv.project(camera);
    const x = (_cv.x * .5 + .5) * W, y = (-_cv.y * .5 + .5) * H, g = calloutSvg.children[k];
    const right = x < W * (small ? .5 : .74), dir = right ? 1 : -1, ly = y - 30 - (k % 2) * 18, bx = x + dir * (small ? 40 : 64);
    const lw = small ? 92 : 150, sx = bx + dir * 10.5, ex = sx + dir * lw;
    set(g.querySelector('.dot'), { cx: x, cy: y }); set(g.querySelector('.halo'), { cx: x, cy: y });
    g.querySelector('.ln').setAttribute('points', `${x.toFixed(1)},${y.toFixed(1)} ${(bx - dir * 10.5 * .7).toFixed(1)},${(ly + 10.5 * .7).toFixed(1)}`);
    set(g.querySelector('.nb'), { cx: bx, cy: ly }); set(g.querySelector('.nt'), { x: bx, y: ly });
    set(g.querySelector('.sh'), { x1: sx, y1: ly, x2: ex, y2: ly });
    const tx = right ? sx + 6 : ex + 6;
    set(g.querySelector('.lb'), { x: tx, y: ly - 5 }); set(g.querySelector('.pn'), { x: tx, y: ly + 12 });
    g.style.display = small && (k % 2 || k === 4) ? 'none' : '';
  });
}
// dimension lines on the tile while it is held up: overall width under it and height beside it, in millimetres,
// with extension lines and arrowheads, like a sheet in a drawing set
const dimSvg = $('dims');
dimSvg.innerHTML = '<g class="dw"><line class="ex1"/><line class="ex2"/><line class="dl"/><path class="ah"/><text class="dt" text-anchor="middle"></text></g><g class="dh"><line class="ex1"/><line class="ex2"/><line class="dl"/><path class="ah"/><text class="dt" text-anchor="middle"></text></g><text class="dn"></text>';
dimSvg.querySelector('.dw .dt').textContent = Math.round(TW * 1000) + ' MM'; dimSvg.querySelector('.dh .dt').textContent = String(Math.round(TH * 1000));
const _d = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
function dimLine(g, a, b, side, off) { // a, b: screen points of an edge; the dimension sits `off` px away on `side` (+1/-1) of it
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, nx = -uy * side, ny = ux * side;
  const A = [a[0] + nx * off, a[1] + ny * off], B = [b[0] + nx * off, b[1] + ny * off];
  set(g.querySelector('.ex1'), { x1: a[0] + nx * 4, y1: a[1] + ny * 4, x2: A[0] + nx * 5, y2: A[1] + ny * 5 });
  set(g.querySelector('.ex2'), { x1: b[0] + nx * 4, y1: b[1] + ny * 4, x2: B[0] + nx * 5, y2: B[1] + ny * 5 });
  set(g.querySelector('.dl'), { x1: A[0], y1: A[1], x2: B[0], y2: B[1] });
  const h = 6, w = 2.1, ar = (P, s) => `M${(P[0]).toFixed(1)},${(P[1]).toFixed(1)}L${(P[0] + ux * h * s + nx * w).toFixed(1)},${(P[1] + uy * h * s + ny * w).toFixed(1)}L${(P[0] + ux * h * s - nx * w).toFixed(1)},${(P[1] + uy * h * s - ny * w).toFixed(1)}Z`;
  g.querySelector('.ah').setAttribute('d', ar(A, 1) + ar(B, -1));
  const t = g.querySelector('.dt'), mx = (A[0] + B[0]) / 2 + nx * 9, my = (A[1] + B[1]) / 2 + ny * 9, ang = Math.atan2(uy, ux) * 180 / Math.PI;
  const up = ang > 90 || ang < -90 ? ang + 180 : ang;
  set(t, { x: 0, y: 0, transform: `translate(${mx.toFixed(1)} ${my.toFixed(1)}) rotate(${up.toFixed(2)})`, dy: side * ny > 0 ? 7 : 0 });
}
function updateDims(tt, k) {
  dimSvg.style.opacity = k.toFixed(3); if (k <= .01 || !tt) return;
  const W = innerWidth, H = innerHeight, small = W < 700;
  tt.group.updateMatrixWorld(true);
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy], n) => { _d[n].set(sx * TW / 2, sy * TH / 2, TT / 2).applyMatrix4(tt.group.matrixWorld).project(camera); });
  const S = _d.map(v => [(v.x * .5 + .5) * W, (-v.y * .5 + .5) * H]);
  dimLine(dimSvg.querySelector('.dw'), S[0], S[1], 1, small ? 16 : 22);   // under the bottom edge
  const dh = dimSvg.querySelector('.dh'); dh.style.display = small ? 'none' : '';
  if (!small && Math.max(S[1][0], S[2][0]) > W - 290) dh.style.display = 'none';   // keep clear of the tile index
  else if (!small) dimLine(dh, S[1], S[2], 1, 24);                             // beside the right edge
  const dn = dimSvg.querySelector('.dn'), lbl = 'T-' + String(tt.a.__i + 1).padStart(2, '0') + ' \u00b7 GLASS \u00b7 T ' + Math.round(TT * 1000); if (dn.textContent !== lbl) dn.textContent = lbl; set(dn, { x: S[1][0] + (small ? -2 : 34), y: S[1][1] + (small ? 40 : 46), 'text-anchor': small ? 'end' : 'start' });
}

// ---------------------------------------------------------------- frame loop
const clock = new THREE.Clock(); let lastQ = Q(), first = true, prevH = -1, prevStage = '';
const gw = new THREE.Vector3(), _fl = new THREE.Vector3(), _fl2 = new THREE.Vector3();
// the exploded parts hang in the air on soft springs: they drift a few millimetres while apart, lag a little behind the
// scroll (heavier sub-assemblies more), and settle home with almost no overshoot as the arm assembles
function floatParts(ex, dt, t) {
  const snap = RM || DBG;
  parts.forEach((m, i) => {
    const u = m.userData;
    if (!u.off) { u.off = new THREE.Vector3(); u.vel = new THREE.Vector3(); u.ph = i * 2.399; u.w = 3.4 + ((i * .618) % 1) * 2.2 - (m.isGroup ? .8 : 0); }
    _fl.copy(u.ex).multiplyScalar(ex * .42);
    if (!RM && ex > 0) _fl.add(_fl2.set(Math.sin(t * .37 + u.ph), Math.sin(t * .29 + u.ph * 1.7), Math.sin(t * .33 + u.ph * .6)).multiplyScalar(.013 * ex));
    if (snap) { u.off.copy(_fl); u.vel.set(0, 0, 0); }
    else {
      const w = u.w, z = .86; for (const c of ['x', 'y', 'z']) { u.vel[c] += (w * w * (_fl[c] - u.off[c]) - 2 * z * w * u.vel[c]) * dt; u.off[c] += u.vel[c] * dt; }
      if (ex === 0 && u.off.lengthSq() < 1e-10 && u.vel.lengthSq() < 1e-8) { u.off.set(0, 0, 0); u.vel.set(0, 0, 0); }
    }
    m.position.copy(u.home).add(u.off);
    m.rotation.z = u.spin * ex * .6 + (RM ? 0 : Math.sin(t * .21 + u.ph) * .025 * ex);
  });
}
function frame() { frame.n = (frame.n || 0) + 1;
  const dt = Math.min(.05, clock.getDelta()), t = frame.t = window.Designs && Designs.motion ? Designs.motion.time(performance.now()) / 1000 : clock.elapsedTime; // t stands still while motion is paused; scrolling still drives the arm
  if (RM || DBG) { P = PT; vP = 0; } else { const w = 9, kk = Math.exp(-w * dt), d = P - PT, tmp = (vP + w * d) * dt; vP = (vP - w * tmp) * kk; P = PT + (d + tmp) * kk; }
  const pose = poseAt(P);
  // exploded view: everything flies apart in the intro and fits together as you scroll in
  const ex = 1 - ease(clamp(P / .85));
  floatParts(ex, dt, t);
  applyQ(sagQ(pose.q, dt, qa)); robot.updateMatrixWorld(true);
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
  moveCamera(dt, t, hold);
  // dynamic light: the gripper glows while it moves, and its glow lands on the floor
  const k = clamp(v / 2.5); toolLight.position.copy(gw); toolLight.intensity = lerp(toolLight.intensity, .05 + k * .45, .15);
  { const L = 4 + k * 4; ledRing.material.color.setRGB(L, .48 * L, .16 * L); }
  gridU.uTime.value = t; gridU.uGlow.value.set(gw.x, gw.z, .4 + k * 1.6); dustU.uTime.value = t;
  dustU.uPtr.value.set(spx * 2.2, 1.3 - spy * 1.4, BASE.z + .6);
  // depth of field holds focus on the gripper and what it carries
  if (bokeh.enabled) bokeh.uniforms.focus.value = camera.position.distanceTo(gw.clone().add(new THREE.Vector3(0, -.12, 0)));
  updateCallouts(ex);
  updateDims(pose.held >= 0 ? tiles[pose.held] : null, P >= 1 && P < N + 1 ? smooth(seg((P - 1) % 1, .885, .94)) : 0);
  composer.render(dt);
  first = false;
  perf(dt);
}
// the camera rides critically damped springs toward the set-up of the moment; pointer parallax is a softer spring;
// after a moment without scrolling it starts a slow turntable drift around its subject (none while a still is lined up)
function moveCamera(dt, t, hold) {
  const off = hold || DBG || RM, tx = off ? 0 : px, ty = off ? 0 : py, ws = hold ? 7 : 2.4, kk = Math.exp(-ws * dt);
  let d = spx - tx, tmp = (spvx + ws * d) * dt; spvx = (spvx - ws * tmp) * kk; spx = tx + (d + tmp) * kk;
  d = spy - ty; tmp = (spvy + ws * d) * dt; spvy = (spvy - ws * tmp) * kk; spy = ty + (d + tmp) * kk;
  if (DBG || RM) spx = spy = spvx = spvy = 0;
  drift.idle = Math.abs(PT - P) < .0015 && Math.abs(vP) < .01 ? drift.idle + dt : 0;
  drift.a += ((drift.idle > 1.4 && !off ? 1 : 0) - drift.a) * (1 - Math.exp(-dt * (hold ? 4 : .7)));
  if (RM || DBG || first) { camPosS.copy(camPos); camTgtS.copy(camTgt); camVel.set(0, 0, 0); tgtVel.set(0, 0, 0); camFovS = camFov; }
  else { spring3(camPosS, camVel, camPos, 3.4, dt); spring3(camTgtS, tgtVel, camTgt, 4, dt); camFovS += (camFov - camFovS) * (1 - Math.exp(-dt * 3.4)); }
  camera.position.copy(camPosS);
  if (drift.a > 1e-4) { const A = (P < 1 ? .1 : .045) * drift.a; _cf.subVectors(camera.position, camTgtS).applyAxisAngle(UP, Math.sin(t * .11) * A); _cf.y += Math.sin(t * .083 + 1) * A * .3 * _cf.length(); camera.position.copy(camTgtS).add(_cf); }
  _cf.subVectors(camTgtS, camera.position).normalize(); _cr.crossVectors(_cf, UP).normalize(); _cu.crossVectors(_cr, _cf);
  camera.position.addScaledVector(_cr, spx * .12).addScaledVector(_cu, -spy * .07);
  camera.lookAt(camTgtS);
  const f = fovBase * camFovS; if (Math.abs(camera.fov - f) > 1e-4) { camera.fov = f; camera.updateProjectionMatrix(); }
}
function ripple(pos, s) { ripples[ripIdx].set(pos.x, pos.z, frame.t || 0, s); ripIdx = (ripIdx + 1) % 4; }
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
  const nn = String(i + 1).padStart(2, '0');
  setWord((a.name || '').toUpperCase(), 'FIG. ' + nn + '   LAB-' + nn + ' / REV C   ' + Math.round(TW * 1000) + ' \u00d7 ' + Math.round(TH * 1000) + ' \u00d7 ' + Math.round(TT * 1000) + ' MM');
  setCode(i + 1);
  $('cno').innerHTML = '<b>' + String(i + 1).padStart(2, '0') + '</b> <em>/ ' + String(N).padStart(2, '0') + '</em>';
  const place = m ? m.town : (a.tag || ''); $('cplace').textContent = place;
  const h = $('cname'); h.textContent = '';
  const ws = (a.name || '').split(/\s+/).filter(Boolean);   // editorial pairing: light words, the last one set heavy
  ws.forEach((w, k) => { if (k) h.appendChild(document.createTextNode(' ')); const sp = document.createElement('span'); sp.className = k === ws.length - 1 ? 'wm hv' : 'wm'; const b = document.createElement('b'); b.textContent = w; sp.appendChild(b); h.appendChild(sp); });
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
// the drawing code in the top label: which sheet of the set you are on
function setCode(k) {
  const el = $('code'); if (!el) return; const tot = String(N + 2).padStart(2, '0');
  el.textContent = 'DWG LAB-' + String(k).padStart(2, '0') + ' \u00b7 REV C \u00b7 SHEET ' + String(k + 1).padStart(2, '0') + ' / ' + tot + (k === 0 ? ' \u00b7 GENERAL ASSEMBLY' : k > N ? ' \u00b7 ARM PARKED' : '');
}
// a fine scale along the top edge: a major tick at each tile's resting point, the orange caret is where you are
function buildRule() {
  const r = $('ticks'); if (!r) return; r.textContent = '';
  const total = Math.max(1, story.offsetHeight - vh);
  for (let k = 0; k < N; k++) { const t = document.createElement('i'); t.style.left = (scrollFor(1 + k + .95) / total * 100).toFixed(3) + '%'; t.dataset.n = String(k + 1).padStart(2, '0'); r.appendChild(t); }
}
function showStage(s) {
  const prev = document.body.dataset.stage;
  document.body.dataset.stage = s;
  if (copyTl) { copyTl.kill(); copyTl = null; }        // a new chapter mid-transition: drop the old one, start from where things are
  if (stageAnim && s !== prev) { stageAnim.kill(); stageAnim = null; }   // (same stage again, e.g. the first frame: let the hero entrance run)
  if (s === 'intro') {
    setWord('THE LAB', 'FIG. 00   LAB-00 / REV C   GENERAL ASSEMBLY, EXPLODED   5 AXES   REACH ' + Math.round((L1 + L2 + L3) * 1000) + ' MM'); setCode(0);
    if (prev && prev !== 'intro') stageAnim = RM ? null : gsap.timeline()   // coming back to the start: the title rises again
      .fromTo('.hero .big b', { yPercent: 112 }, { yPercent: 0, duration: 1.2, ease: 'expo.out', stagger: .1 }, .15)
      .fromTo('.hero .sub, .hero .cta', { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: .9, ease: 'power3.out', stagger: .08 }, .4);
  }
  else if (s === 'end') {
    setWord('ALL TILES', 'FIG. ' + String(N + 1).padStart(2, '0') + '   ' + String(N).padStart(2, '0') + ' TILES RETURNED   ARM PARKED'); setCode(N + 1);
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
function layout() { vh = innerHeight; story.style.height = (CH() * (N + 1.5) + vh) + 'px'; buildRule(); }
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
  camera.aspect = w / h; fovBase = (w / h < .8 ? 52 : MOB ? 46 : (w / h > STILL_ASPECT ? THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(STILL_FOV / 2)) * STILL_ASPECT / (w / h))) : STILL_FOV)); camera.fov = fovBase * camFovS; camera.updateProjectionMatrix(); bloom.resolution.set(w / 2, h / 2); dustU.uPx.value = DPR; layout();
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
  N = list.length; buildTiles(list); solvePresent(); buildIndex(); layout(); prevStage = ''; prevH = -1;
  if (lenis) lenis.resize(); ScrollTrigger.refresh();
}
const hdr = envReady;   // the studio environment (built in "renderer, scene, camera")
Promise.all([Designs.data(), hdr]).then(([d]) => {
  state = d; Designs.lock($('lock'), state, rebuild); rebuild(); resize();
  gsap.registerPlugin(ScrollTrigger);
  if (!RM) { lenis = new Lenis({ lerp: .085, wheelMultiplier: .9, smoothWheel: true, syncTouch: false }); lenis.on('scroll', ScrollTrigger.update); gsap.ticker.add((tm) => lenis.raf(tm * 1000)); gsap.ticker.lagSmoothing(0); }
  ScrollTrigger.create({ trigger: story, start: 'top top', end: 'bottom bottom', onUpdate: (st) => { if (!DBG) PT = (st.scroll() / CH()); $('bar').style.transform = 'scaleX(' + st.progress.toFixed(4) + ')'; $('caret').style.transform = 'translateX(' + (st.progress * $('ticks').offsetWidth).toFixed(1) + 'px)'; } });
  // settle on the nearest "shown" moment when scrolling stops
  let idle = null; const settle = () => { if (!lenis || P < .2) return; const c = PT - 1; if (c < 0 || PT > N + 1) return; const i = Math.round(c - .95); const tgt = 1 + Math.max(0, Math.min(N - 1, i)) + .95; if (Math.abs(tgt - PT) > .02 && Math.abs(tgt - PT) < .45) lenis.scrollTo(scrollFor(tgt), { duration: 1.1 }); };
  addEventListener('scroll', () => { clearTimeout(idle); idle = setTimeout(settle, 220); }, { passive: true });
  if (DBG) { PT = P = parseFloat(location.hash.split('p=')[1]); }
  renderer.compile(scene, camera);
  gsap.ticker.add(frame);
  gsap.to('#veil', { opacity: 0, duration: 1.4, ease: 'power2.inOut', delay: .2, onComplete: () => $('veil').remove() });
  // hero entrance: the title rises out of its mask as the veil lifts, the lead clears from a soft blur, then the action and top label
  if (RM) gsap.from('.hero .spec, .hero .big, .hero .dim, .hero .sub, .hero .cta, .top', { opacity: 0, duration: .6, ease: 'none', delay: .4 });
  else {
    stageAnim = gsap.timeline({ delay: .55 })
      .fromTo('.hero .big b', { yPercent: 112 }, { yPercent: 0, duration: 1.5, ease: 'expo.out', stagger: .12 }, 0)
      .fromTo('.hero .spec', { opacity: 0, x: -10 }, { opacity: 1, x: 0, duration: 1, ease: 'power3.out' }, .2)
      .fromTo('.hero .dim', { opacity: 0, scaleX: 0 }, { opacity: 1, scaleX: 1, transformOrigin: '0 50%', duration: 1.4, ease: 'expo.out' }, .35)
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
