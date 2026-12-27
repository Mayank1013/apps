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
const TL = new THREE.TextureLoader();
function tex(p, rep, srgb) { const t = TL.load(p); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }
const plasticN = tex('assets/plastic_n.webp', [3, 3]), plasticR = tex('assets/plastic_r.webp', [2, 2]);
const steelN = tex('assets/steel_n.webp', [1, 2]), steelR = tex('assets/steel_r.webp', [1, 2]);
const smudgeR = tex('assets/smudge_r.webp', [1.5, 1.5]), glassR = tex('assets/glass_r.webp', [1, 1]);
const M = {
  white: new THREE.MeshPhysicalMaterial({ color: '#f3f3f1', roughness: 1, roughnessMap: smudgeR, clearcoatRoughnessMap: smudgeR, normalMap: plasticN, normalScale: new THREE.Vector2(.25, .25), clearcoat: .55, clearcoatRoughness: .22, sheen: .2, sheenColor: new THREE.Color('#ffffff') }),
  black: new THREE.MeshPhysicalMaterial({ color: '#141517', roughness: .55, normalMap: plasticN, normalScale: new THREE.Vector2(.3, .3) }),
  gloss: new THREE.MeshPhysicalMaterial({ color: '#0b0b0c', roughness: .16, clearcoat: 1, clearcoatRoughness: .08 }),
  steel: new THREE.MeshPhysicalMaterial({ color: '#d4d6d8', metalness: 1, roughness: .26, roughnessMap: steelR, normalMap: steelN, normalScale: new THREE.Vector2(.5, .5), anisotropy: .7 }),
  orange: new THREE.MeshPhysicalMaterial({ color: '#ff5f17', roughness: .35, emissive: '#ff5a12', emissiveIntensity: .25, clearcoat: .4 }),
  led: new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff7a2a').multiplyScalar(9), toneMapped: false }),
  rubber: new THREE.MeshPhysicalMaterial({ color: '#202124', roughness: .9 }),
  cable: new THREE.MeshPhysicalMaterial({ color: '#ff6a1f', roughness: .45, clearcoat: .3 }),
  seam: new THREE.MeshPhysicalMaterial({ color: '#a7aaad', roughness: .6 }),
  // the arm's clear acrylic shell (after your X-ray reference): real transmission on desktop, a light see-through layer on phones
  shell: new THREE.MeshPhysicalMaterial(MOB
    ? { color: '#f4f4f2', transparent: true, opacity: .35, depthWrite: false, transmission: 0, roughness: .12, clearcoat: 1, clearcoatRoughness: .05, specularIntensity: 1 }
    : { color: '#ffffff', transmission: .97, roughness: .05, thickness: .025, ior: 1.49, clearcoat: .4, clearcoatRoughness: .03, attenuationColor: new THREE.Color('#ebe8e3'), attenuationDistance: .45, specularIntensity: .55 }),
  shellFrost: new THREE.MeshPhysicalMaterial(MOB
    ? { color: '#f2f2f0', transparent: true, opacity: .55, depthWrite: false, transmission: 0, roughness: .35, clearcoat: .6, clearcoatRoughness: .2 }
    : { color: '#ffffff', transmission: .9, roughness: .35, thickness: .03, ior: 1.49, clearcoat: 1, clearcoatRoughness: .1, attenuationColor: new THREE.Color('#ebe8e3'), attenuationDistance: .45, specularIntensity: 1 }),
  motor: new THREE.MeshPhysicalMaterial({ color: '#08090a', metalness: .45, roughness: .4, clearcoat: .3, clearcoatRoughness: .25 }),
  chrome: new THREE.MeshPhysicalMaterial({ color: '#e4e6e8', metalness: 1, roughness: .16 }),
  pcb: new THREE.MeshPhysicalMaterial({ map: pcbTex(), roughness: .5, clearcoat: .5, clearcoatRoughness: .2 }),
};
// a dark circuit board: green-black laminate, faint traces and silver pads, drawn once on a canvas
function pcbTex() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 192; const x = c.getContext('2d');
  x.fillStyle = '#0e1411'; x.fillRect(0, 0, 1024, 192);
  x.strokeStyle = '#2c4636'; x.lineWidth = 3; x.lineCap = 'round';
  for (let k = 0; k < 22; k++) { // traces: long runs with a 45 degree jog
    const y0 = 14 + Math.random() * 164, x0 = Math.random() * 300, x1 = x0 + 160 + Math.random() * 520, dy = (Math.random() - .5) * 60;
    x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1 - Math.abs(dy), y0); x.lineTo(x1, y0 + dy); x.lineTo(x1 + 120, y0 + dy); x.stroke();
    x.fillStyle = '#aab1ad'; x.beginPath(); x.arc(x0, y0, 4, 0, 7); x.arc(x1 + 120, y0 + dy, 4, 0, 7); x.fill();
  }
  x.fillStyle = '#9ba19e'; for (let k = 0; k < 40; k++) x.fillRect(20 + k * 25, 176, 12, 8);   // edge connector pads
  x.strokeStyle = '#3b4a41'; x.lineWidth = 2; x.strokeRect(4, 4, 1016, 184);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// ---------------------------------------------------------------- small geometry helpers
const parts = []; // every part that can fly apart in the exploded view
function mesh(geo, mat, parent, pos = [0, 0, 0], rot = [0, 0, 0], explode = null) {
  const m = new THREE.Mesh(geo, mat); m.position.set(...pos); m.rotation.set(...rot); m.castShadow = true; m.receiveShadow = true; parent.add(m);
  if (explode) { m.userData.home = m.position.clone(); m.userData.ex = new THREE.Vector3(...explode); m.userData.spin = (Math.random() - .5) * 1.2; parts.push(m); }
  return m;
}
const g = new THREE.Group;
const cylX = (r, len, seg = 48) => new THREE.CylinderGeometry(r, r, len, seg).rotateZ(Math.PI / 2);
const cylZ = (r, len, seg = 48) => new THREE.CylinderGeometry(r, r, len, seg).rotateX(Math.PI / 2);
const ringX = (r, tube) => new THREE.TorusGeometry(r, tube, 12, 72).rotateY(Math.PI / 2);
const ringZ = (r, tube) => new THREE.TorusGeometry(r, tube, 12, 72);
const ringY = (r, tube) => new THREE.TorusGeometry(r, tube, 12, 72).rotateX(Math.PI / 2);
const toAxis = (geo, ax) => ax === 'x' ? geo.rotateZ(-Math.PI / 2) : ax === 'z' ? geo.rotateX(Math.PI / 2) : geo;   // from a Y-axis build
// glass parts let light through, so they neither cast a hard shadow nor catch the internals' shadows
function glassy(m) { m.castShadow = false; m.receiveShadow = false; return m; }
// an internal sub-assembly that flies apart as one piece in the exploded view
function assy(parent, pos, ex) {
  const a = new THREE.Group; a.position.set(...pos); parent.add(a);
  a.userData.home = a.position.clone(); a.userData.ex = new THREE.Vector3(...ex); a.userData.spin = (Math.random() - .5) * .6; parts.push(a); return a;
}
// a spur gear with lightening holes, its axle along `ax`
function gearGeo(r, teeth, depth, ax) {
  const s = new THREE.Shape(), rr = r * .9, st = Math.PI * 2 / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = i * st; const P = [[rr, a], [r, a + st * .22], [r, a + st * .5], [rr, a + st * .72]];
    P.forEach(([R, A], k) => s[i || k ? 'lineTo' : 'moveTo'](Math.cos(A) * R, Math.sin(A) * R));
  }
  const hole = (cx, cy, hr) => { const h = new THREE.Path; h.absarc(cx, cy, hr, 0, Math.PI * 2, true); s.holes.push(h); };
  hole(0, 0, r * .16);
  for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; hole(Math.cos(a) * r * .55, Math.sin(a) * r * .55, r * .17); }
  const geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: depth * .15, bevelSize: r * .01, bevelSegments: 1, curveSegments: 10 }).translate(0, 0, -depth / 2);
  return ax === 'x' ? geo.rotateY(Math.PI / 2) : ax === 'y' ? geo.rotateX(Math.PI / 2) : geo;
}
// a black anodized servo motor: flange, finned can and end cap, turned on a lathe
function motorGeo(r, len, ax) {
  const P = [[0, -.5], [.55, -.5], [.55, -.47], [.96, -.45], [1, -.42], [1, -.36], [.93, -.35]];
  for (let k = 0; k < 6; k++) { const y = -.3 + k * .1; P.push([.93, y], [.99, y + .015], [.99, y + .05], [.93, y + .065]); }
  P.push([.93, .34], [1, .36], [1, .42], [.8, .45], [.8, .5], [0, .5]);
  return toAxis(new THREE.LatheGeometry(P.map(([a, b]) => new THREE.Vector2(a * r, b * len)), 48), ax);
}
// motor + chrome bearings + shaft + gear, all along one axle
function drive(parent, r, len, ax, gearR) {
  const v = (d) => ax === 'x' ? [d, 0, 0] : ax === 'y' ? [0, d, 0] : [0, 0, d];
  const ring = ax === 'x' ? ringX : ax === 'y' ? ringY : ringZ;
  const cyl = (rad, l) => toAxis(new THREE.CylinderGeometry(rad, rad, l, 32), ax);
  mesh(motorGeo(r, len, ax), M.motor, parent, v(-len * .12));
  mesh(cyl(r * .16, len * 1.25), M.chrome, parent, v(len * .05));                                   // shaft
  for (const s of [-1, 1]) mesh(ring(r * .42, r * .1), M.chrome, parent, v(s * len * .6 - len * .12)); // bearings
  mesh(gearGeo(gearR, Math.round(gearR * 360), len * .09, ax), M.chrome, parent, v(len * .55));
  mesh(cyl(gearR * .3, len * .14), M.motor, parent, v(len * .55));                                   // gear hub
}
// a dark board with a few chips on its face (+x when ax 'x', face looks toward -x)
function board(parent, _w, h, len, chips) {
  mesh(new THREE.BoxGeometry(.003, h, len), M.pcb, parent);
  for (const [y, z, cw, ch, cd, mat] of chips) mesh(new THREE.BoxGeometry(cd, ch, cw), mat || M.gloss, parent, [-.0015 - cd / 2, y, z]);
}
const tube = (pts, r, seg = 48) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), seg, r, 8);

// a joint drum along X: white body, black gloss caps with an orange ring and a steel boss
function drum(parent, r, len, pos, ex) {
  const d = new THREE.Group; d.position.set(...pos); parent.add(d);
  glassy(mesh(cylX(r, len, 64), M.shell, d, [0, 0, 0], [0, 0, 0], ex));
  // inside the glass: the joint's servo, bearings and output gear (flies out a little further when exploded)
  drive(assy(d, [0, 0, 0], [ex[0], ex[1] + .28, ex[2] - .32]), r * .6, len * .62, 'x', r * .8);
  for (const s of [-1, 1]) {
    mesh(cylX(r * .82, .014), M.gloss, d, [s * (len / 2 + .006), 0, 0], [0, 0, 0], [ex[0] + s * .5, ex[1], ex[2]]);
    mesh(ringX(r * .84, .0045), M.orange, d, [s * (len / 2 + .012), 0, 0], [0, 0, 0], [ex[0] + s * .6, ex[1], ex[2]]);
    mesh(cylX(r * .26, .01), M.steel, d, [s * (len / 2 + .016), 0, 0], [0, 0, 0], [ex[0] + s * .75, ex[1], ex[2]]);
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + .3; mesh(cylX(r * .045, .006, 12), M.steel, d, [s * (len / 2 + .014), Math.cos(a) * r * .6, Math.sin(a) * r * .6], [0, 0, 0], [ex[0] + s * .7, ex[1], ex[2]]); }
    mesh(ringX(r * 1.002, .0011), M.seam, d, [s * (len / 2 - .022), 0, 0], [0, 0, 0], [ex[0] + s * .3, ex[1], ex[2]]);
  }
  mesh(ringX(r * 1.002, .0007), M.seam, d, [0, 0, 0], [0, 0, 0], ex);   // mould parting line
  return d;
}

// ---------------------------------------------------------------- the robot arm (procedural, after the white cobots you sent)
const L1 = .80, L2 = .72, L3 = .27, HS = .64;     // upper arm, forearm, wrist-to-grip, shoulder height
const BASE = new THREE.Vector3(0, 0, -.72);
const robot = new THREE.Group; robot.position.copy(BASE); scene.add(robot);
{ // base: black foot, orange light line, flared white body, steel collar
  const pts = [[0, 0], [.27, 0], [.27, .035], [.225, .045], [.215, .09], [.18, .24], [.155, .31], [0, .31]].map(p => new THREE.Vector2(p[0], p[1]));
  mesh(new THREE.CylinderGeometry(.285, .29, .035, 72), M.black, robot, [0, .0175, 0], [0, 0, 0], [0, -.4, 0]);
  mesh(ringY(.284, .004), M.led, robot, [0, .036, 0], [0, 0, 0], [0, -.3, 0]);
  mesh(new THREE.LatheGeometry(pts.slice(2), 72), M.white, robot, [0, 0, 0], [0, 0, 0], [0, -.15, 0]);
  mesh(new THREE.CylinderGeometry(.158, .158, .03, 72), M.steel, robot, [0, .325, 0], [0, 0, 0], [0, .05, 0]);
  mesh(new RoundedBoxGeometry(.07, .03, .01, 3, .004), M.gloss, robot, [0, .17, .205], [-.18, 0, 0], [0, 0, .4]);
  mesh(new THREE.SphereGeometry(.006, 16, 12), M.led, robot, [.025, .17, .211], [0, 0, 0], [0, 0, .45]);
  mesh(ringY(.2005, .0009), M.seam, robot, [0, .11, 0], [0, 0, 0], [0, -.1, 0]);
  for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; mesh(new THREE.CylinderGeometry(.007, .007, .006, 12), M.steel, robot, [Math.sin(a) * .25, .037, Math.cos(a) * .25], [0, 0, 0], [0, -.35, 0]); }
}
const j1 = new THREE.Group; j1.position.y = .34; robot.add(j1);                      // yaw
glassy(mesh(new THREE.CylinderGeometry(.145, .15, .14, 64), M.shellFrost, j1, [0, .07, 0], [0, 0, 0], [0, .25, 0]));
mesh(ringY(.147, .004), M.orange, j1, [0, .005, 0], [0, 0, 0], [0, .2, 0]);
{ // turret internals: an upright yaw servo under a large ring gear
  const a = assy(j1, [0, .062, 0], [0, .12, .38]);
  drive(a, .062, .085, 'y', .118);
}
const j2 = new THREE.Group; j2.position.y = HS - .34; j1.add(j2);                    // shoulder pitch
drum(j2, .13, .3, [0, 0, 0], [0, .5, 0]);
{ // upper arm: a long rounded box with a black inset stripe and a printed name
  glassy(mesh(new RoundedBoxGeometry(.17, .15, L1 - .12, 6, .06), M.shell, j2, [0, 0, L1 / 2], [0, 0, 0], [0, .75, .2]));
  mesh(new RoundedBoxGeometry(.012, .04, L1 * .55, 3, .005), M.gloss, j2, [.088, 0, L1 / 2], [0, 0, 0], [.4, .75, .2]);
  { // panel joints: thin black gasket frames around the glass, not solid plates
    const rr = (w, h, r) => { const s = new THREE.Shape; s.moveTo(-w / 2 + r, -h / 2); s.lineTo(w / 2 - r, -h / 2); s.absarc(w / 2 - r, -h / 2 + r, r, -Math.PI / 2, 0); s.lineTo(w / 2, h / 2 - r); s.absarc(w / 2 - r, h / 2 - r, r, 0, Math.PI / 2); s.lineTo(-w / 2 + r, h / 2); s.absarc(-w / 2 + r, h / 2 - r, r, Math.PI / 2, Math.PI); s.lineTo(-w / 2, -h / 2 + r); s.absarc(-w / 2 + r, -h / 2 + r, r, Math.PI, Math.PI * 1.5); return s; };
    const fr = rr(.174, .154, .061); const hole = rr(.164, .144, .056); fr.holes.push(new THREE.Path(hole.getPoints(12)));
    const fg = new THREE.ExtrudeGeometry(fr, { depth: .005, bevelEnabled: false, curveSegments: 12 }).translate(0, 0, -.0025);
    for (const z of [.17, L1 - .17]) mesh(fg, M.gloss, j2, [0, 0, z], [0, 0, 0], [0, .75, .2]);
  }
  { // inside the upper arm: a long control board with chips, a black wire loom and the orange power cable
    const b = assy(j2, [.042, .004, L1 / 2 + .03], [.45, .95, .3]);
    board(b, 0, .092, .42, [[.016, -.13, .05, .03, .006], [-.02, -.06, .024, .024, .005], [.018, .0, .032, .018, .004], [-.014, .09, .07, .024, .01, M.chrome], [.026, .17, .016, .016, .004], [-.036, .17, .03, .012, .007, M.orange]]);   // the orange one is a connector
    const w = assy(j2, [0, 0, 0], [-.1, 1.0, .25]);
    for (let k = 0; k < 3; k++) mesh(tube([[.01 + k * .007, -.045, .12], [.02 + k * .006, -.05 + k * .003, .3], [.0 + k * .007, -.042, .5], [.015 + k * .006, -.048, L1 - .1]], .0026), M.rubber, w);
  }
  for (const z of [.2, L1 - .2]) for (const y of [-.05, .05]) mesh(cylX(.005, .006, 12), M.steel, j2, [.0865, y, z], [0, 0, 0], [.4, .75, .2]);
  const c = document.createElement('canvas'); c.width = 512; c.height = 96; const x = c.getContext('2d');
  x.fillStyle = '#1a1b1d'; x.font = '600 54px Geist,-apple-system,Helvetica,Arial,sans-serif'; x.fillText('LAB  MK·1', 8, 62);
  x.fillStyle = '#8a8d90'; x.font = '500 20px Geist,-apple-system,Helvetica,Arial,sans-serif'; x.fillText('PROJECT HANDLING ARM', 300, 60);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  mesh(new THREE.PlaneGeometry(.42, .079), new THREE.MeshPhysicalMaterial({ map: t, transparent: true, roughness: .4 }), j2, [-.0862, 0, L1 / 2 + .02], [0, -Math.PI / 2, 0], [-.45, .75, .2]);
  // the orange power cable, now running inside the glass along the top of the arm
  mesh(tube([[-.03, .03, .1], [-.045, .046, .26], [-.03, .05, L1 * .5], [-.045, .044, .58], [-.03, .028, L1 - .08]], .0085, 64), M.cable, j2, [0, 0, 0], [0, 0, 0], [-.3, .9, .2]);
}
const j3 = new THREE.Group; j3.position.z = L1; j2.add(j3);                           // elbow pitch
drum(j3, .105, .24, [0, 0, 0], [0, .9, .5]);
glassy(mesh(cylZ(.074, L2 - .14, 64), M.shell, j3, [0, 0, L2 / 2], [0, 0, 0], [0, 1.05, .7]));
{ // inside the forearm: a small servo with its gear, a short board, the orange cable and a black wire pair
  drive(assy(j3, [0, 0, .33], [.35, 1.18, .85]), .045, .09, 'z', .054);
  const b = assy(j3, [.03, 0, .53], [-.35, 1.22, .95]);
  board(b, 0, .05, .15, [[.008, -.035, .03, .018, .005], [-.01, .02, .02, .016, .004, M.chrome], [.012, .05, .012, .012, .003]]);
  const w = assy(j3, [0, 0, 0], [0, 1.12, .8]);
  const helix = (r, a0, a1, z0, z1) => Array.from({ length: 7 }, (_, k) => { const t = k / 6, a = a0 + (a1 - a0) * t; return [Math.cos(a) * r, Math.sin(a) * r, z0 + (z1 - z0) * t]; });
  mesh(tube(helix(.063, 1.9, 4.2, .085, .63), .0062, 64), M.cable, w);   // the cable spirals once around the servo
  for (let k = 0; k < 2; k++) mesh(tube(helix(.064, 3.6 + k * .14, 5.6 + k * .14, .09, .64), .0023), M.rubber, w);
}
mesh(cylZ(.077, .035), M.steel, j3, [0, 0, .125], [0, 0, 0], [0, 1.0, .6]);   // a slim steel band, so the glass forearm shows through
mesh(ringZ(.077, .005), M.orange, j3, [0, 0, L2 - .1], [0, 0, 0], [0, 1.05, .85]);
mesh(ringZ(.0775, .004), M.gloss, j3, [0, 0, .24], [0, 0, 0], [0, 1.0, .65]);
mesh(ringZ(.0742, .0007), M.seam, j3, [0, 0, L2 * .55], [0, 0, 0], [0, 1.05, .75]);
const j4 = new THREE.Group; j4.position.z = L2; j3.add(j4);                           // wrist pitch
drum(j4, .07, .17, [0, 0, 0], [0, 1.2, 1.0]);
const j5 = new THREE.Group; j5.position.z = .07; j4.add(j5);                          // wrist roll
mesh(cylZ(.056, .04), M.steel, j5, [0, 0, .01], [0, 0, 0], [0, 1.2, 1.2]);
const ledRing = mesh(ringZ(.057, .003), M.led, j5, [0, 0, .032], [0, 0, 0], [0, 1.2, 1.25]);
mesh(new RoundedBoxGeometry(.085, .125, .1, 4, .018), M.black, j5, [0, 0, .085], [0, 0, 0], [0, 1.25, 1.4]);
for (const sx of [-1, 1]) for (const sy of [-1, 1]) mesh(cylZ(.006, .006, 16), M.steel, j5, [sx * .028, sy * .045, .136], [0, 0, 0], [0, 1.25, 1.45]);
const fingers = [];
for (const s of [-1, 1]) { // parallel gripper: fingers slide apart along local y
  const f = new THREE.Group; j5.add(f); fingers.push(f);
  mesh(new RoundedBoxGeometry(.06, .022, .115, 3, .006), M.black, f, [0, 0, .19], [0, 0, 0], [0, 1.3 + s * .2, 1.6]);
  mesh(new RoundedBoxGeometry(.05, .006, .06, 2, .002), M.rubber, f, [0, -s * .013, .215], [0, 0, 0], [0, 1.3 + s * .25, 1.65]);
  f.userData.s = s;
}
{ // a short orange cable from the wrist to the gripper body
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(.07, .05, -.02), new THREE.Vector3(.1, .03, .05), new THREE.Vector3(.05, .02, .12)]);
  mesh(new THREE.TubeGeometry(curve, 24, .008, 8), M.cable, j4, [0, 0, 0], [0, 0, 0], [.4, 1.2, 1.1]);
}
const gripTip = new THREE.Object3D; gripTip.position.z = L3 - .045; j5.add(gripTip);   // the point between the fingers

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
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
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
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { samples: MOB ? 0 : 4, type: THREE.HalfFloatType }));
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
{ const r = grade.render.bind(grade); grade.render = (...a) => { grade.uniforms.uTime.value = performance.now() / 1000; r(...a); }; }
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
const hdr = envReady;   // the studio environment (built in "renderer, scene, camera")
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
