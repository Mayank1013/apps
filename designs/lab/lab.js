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
  s.p.set(BASE.x - 1.35, .5, BASE.z + 3.2); s.t.set(BASE.x + .15, .8, BASE.z - .55); s.f = .96;
  return compose(s, .15, -.02, .12);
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
  const dt = Math.min(.05, clock.getDelta()), t = clock.elapsedTime;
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
const pmrem = new THREE.PMREMGenerator(renderer);
const hdr = new HDRLoader().loadAsync('assets/studio.hdr').then((tx) => { const env = pmrem.fromEquirectangular(tx).texture; scene.environment = env; scene.environmentIntensity = .58; tx.dispose(); }).catch(() => {});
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
