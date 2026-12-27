// The Lab arm: a precision research manipulator built in code.
// Clear polycarbonate exoskeleton over machined internals: harmonic-drive actuators (copper stator, flexspline,
// circular spline, bearing, encoder, driver board), carbon-fibre links, titanium collars and copper looms.
// Every mesh that flies apart in the exploded intro is registered in `parts` (userData.home / ex / spin).
export function buildRobot(THREE, opt) {
  const { MOB, TL, RoundedBoxGeometry, L1, L2, L3, HS, BASE } = opt;
  const PI = Math.PI, TAU = PI * 2;
  const QL = MOB ? .55 : 1, S = (n) => Math.max(6, Math.round(n * QL));   // segment budget (phones get fewer)
  const V2 = (x, y) => new THREE.Vector2(x, y);

  // ------------------------------------------------ textures (repo maps + small procedural canvases)
  function tex(p, rep, srgb) { const t = TL.load(p); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }
  const steelN = tex('assets/steel_n.webp', [1, 2]), steelR = tex('assets/steel_r.webp', [1, 2]);
  const plasticN = tex('assets/plastic_n.webp', [3, 3]), smudgeR = tex('assets/smudge_r.webp', [1.5, 1.5]);
  const canvasTex = (w, h, draw, srgb = true, rep) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } return t;
  };
  // 2x2 twill carbon weave: each tow is a soft cylinder of light, alternating direction on a diagonal
  const twill = (x, w, h, rough) => {
    const n = 8, s = w / n; x.fillStyle = rough ? '#8a8a8a' : '#0b0c0d'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const horiz = ((i + j * 1) >> 1) % 2 === (j % 2 ? 1 : 0) ? ((i + j) % 4 < 2) : ((i + j) % 4 >= 2);
      const X = i * s, Y = j * s, g = horiz ? x.createLinearGradient(X, Y, X, Y + s) : x.createLinearGradient(X, Y, X + s, Y);
      if (rough) { g.addColorStop(0, '#9a9a9a'); g.addColorStop(.5, '#5c5c5c'); g.addColorStop(1, '#9a9a9a'); }
      else { g.addColorStop(0, '#0a0b0c'); g.addColorStop(.45, '#2a2d31'); g.addColorStop(.55, '#30343a'); g.addColorStop(1, '#0a0b0c'); }
      x.fillStyle = g; x.fillRect(X + .6, Y + .6, s - 1.2, s - 1.2);
    }
  };
  const carbonMap = canvasTex(256, 256, (x, w, h) => twill(x, w, h, false), true, [3, 14]);
  const carbonR = canvasTex(256, 256, (x, w, h) => twill(x, w, h, true), false, [3, 14]);
  // optical encoder code wheel: chrome disc, fine radial graduations, an index track
  const encMap = canvasTex(512, 512, (x, w) => {
    const c = w / 2; x.fillStyle = '#d8dadc'; x.fillRect(0, 0, w, w);
    x.strokeStyle = '#17191b'; x.lineWidth = 1.4;
    for (let k = 0; k < 360; k++) { const a = k / 360 * TAU; x.beginPath(); x.moveTo(c + Math.cos(a) * 196, c + Math.sin(a) * 196); x.lineTo(c + Math.cos(a) * 236, c + Math.sin(a) * 236); x.stroke(); }
    x.lineWidth = 5; for (let k = 0; k < 32; k++) { const a = k / 32 * TAU; x.beginPath(); x.moveTo(c + Math.cos(a) * 160, c + Math.sin(a) * 160); x.lineTo(c + Math.cos(a) * 184, c + Math.sin(a) * 184); x.stroke(); }
    x.lineWidth = 1; x.beginPath(); x.arc(c, c, 190, 0, TAU); x.arc(c, c, 154, 0, TAU); x.stroke();
    x.fillStyle = '#17191b'; x.font = '500 13px "Geist Mono",ui-monospace,Menlo,monospace'; x.textAlign = 'center';
    x.fillText('ABS 19-BIT  ·  SN 04-117', c, c - 118);
  });
  // matte black solder mask with fine traces and silver pads (square, for annular boards)
  const pcbMap = canvasTex(512, 512, (x, w) => {
    x.fillStyle = '#121416'; x.fillRect(0, 0, w, w);
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    x.strokeStyle = '#2a3036'; x.lineWidth = 2; x.lineCap = 'round';
    for (let k = 0; k < 60; k++) { const y0 = rnd() * w, x0 = rnd() * w, L = 40 + rnd() * 160, d = (rnd() - .5) * 50;
      x.beginPath(); x.moveTo(x0, y0); x.lineTo(x0 + L, y0); x.lineTo(x0 + L + Math.abs(d), y0 + d); x.stroke();
      x.fillStyle = '#9aa0a4'; x.beginPath(); x.arc(x0, y0, 2.6, 0, TAU); x.fill(); }
    x.fillStyle = '#5b6166'; for (let k = 0; k < 90; k++) x.fillRect(rnd() * w, rnd() * w, 3, 2);
  });

  // ------------------------------------------------ materials (physically based; the studio HDRI does the reflections)
  const P = (o) => new THREE.MeshPhysicalMaterial(o);
  const M = {
    // optical-grade polycarbonate (n = 1.585): real transmission + refraction on desktop, a reflective clear layer on phones
    pc: P(MOB ? { color: '#eef2f4', transparent: true, opacity: .16, depthWrite: false, roughness: .05, specularIntensity: 1, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 1.6 }
      : { color: '#ffffff', transmission: 1, roughness: .07, ior: 1.585, thickness: .05, attenuationColor: new THREE.Color('#cddfe9'), attenuationDistance: .14, specularIntensity: .7, dispersion: .2 }),
    smoke: P(MOB ? { color: '#2c3034', transparent: true, opacity: .62, depthWrite: false, roughness: .1, specularIntensity: 1, clearcoat: 1, clearcoatRoughness: .04 }
      : { color: '#ffffff', transmission: 1, roughness: .1, ior: 1.52, thickness: .02, attenuationColor: new THREE.Color('#4a5157'), attenuationDistance: .05, specularIntensity: .7 }),
    frost: P(MOB ? { color: '#e9edef', transparent: true, opacity: .55, depthWrite: false, roughness: .5, specularIntensity: .8 }
      : { color: '#f6f8f9', transmission: 1, roughness: .42, ior: 1.5, thickness: .03, attenuationColor: new THREE.Color('#e4ecf0'), attenuationDistance: .3, specularIntensity: .9 }),
    chrome: P({ color: '#eceef0', metalness: 1, roughness: .15 }),
    satin: P({ color: '#a9adb0', metalness: 1, roughness: .3 }),                       // ground steel: flexsplines, races
    ti: P({ color: '#a3a19d', metalness: 1, roughness: .34, roughnessMap: steelR, normalMap: steelN, normalScale: V2(.22, .22) }),
    alu: P({ color: '#dadde0', metalness: 1, roughness: .26, roughnessMap: steelR, normalMap: steelN, normalScale: V2(.2, .2) }),
    carbon: P({ color: '#ffffff', map: carbonMap, roughness: .55, roughnessMap: carbonR, metalness: .15, clearcoat: 1, clearcoatRoughness: .05 }),
    graphite: P({ color: '#1e2023', metalness: .55, roughness: .42 }),
    black: P({ color: '#151618', metalness: .5, roughness: .36, normalMap: plasticN, normalScale: V2(.08, .08) }),   // black anodised aluminium
    bead: P({ color: '#cfd2d5', metalness: 1, roughness: .38 }),                                        // bead-blasted machined aluminium
    copper: P({ color: '#b87333', metalness: 1, roughness: .3 }),
    enamel: P({ color: '#a2552a', metalness: .9, roughness: .2, clearcoat: .7, clearcoatRoughness: .1 }),      // lacquered stator windings
    orange: P({ color: '#ff5a14', roughness: .42, clearcoat: .25, clearcoatRoughness: .3, emissive: '#ff4a00', emissiveIntensity: .04 }),
    cable: P({ color: '#ff6420', roughness: .62, sheen: .6, sheenColor: new THREE.Color('#ffb48a'), sheenRoughness: .5 }),   // braided sleeve
    wire: P({ color: '#25272a', roughness: .5, clearcoat: .3 }),
    screw: P({ color: '#b9bcbf', metalness: 1, roughness: .3 }),
    pcb: P({ map: pcbMap, roughness: .5, clearcoat: .4, clearcoatRoughness: .25 }),
    chip: P({ color: '#0d0e0f', roughness: .3, clearcoat: .6, clearcoatRoughness: .1 }),
    encoder: P({ map: encMap, color: '#8e9296', metalness: .85, roughness: .32 }),
    rubber: P({ color: '#1b1c1e', roughness: .85 }),
    led: new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff7a2a').multiplyScalar(6), toneMapped: false }),
    // the wrist status ring: a lit line, blended down so it reads as an LED, not a glow
    status: new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff7a2a').multiplyScalar(4), toneMapped: false, transparent: true, opacity: .3 }),
    // kept for the rest of the scene (rack, tiles)
    steel: P({ color: '#d4d6d8', metalness: 1, roughness: .26, roughnessMap: steelR, normalMap: steelN, normalScale: V2(.5, .5), anisotropy: .7 }),
    seam: P({ color: '#a7aaad', roughness: .6 }),
  };
  Object.assign(M, { shell: M.pc, shellFrost: M.frost, gloss: M.chip, motor: M.graphite, white: M.alu });

  // ------------------------------------------------ geometry helpers
  const parts = [];
  function mesh(geo, mat, parent, pos = [0, 0, 0], rot = [0, 0, 0], ex = null, spin = .4) {
    const m = new THREE.Mesh(geo, mat); m.position.set(...pos); m.rotation.set(...rot); m.castShadow = true; m.receiveShadow = true; parent.add(m);
    if (ex) { m.userData.home = m.position.clone(); m.userData.ex = new THREE.Vector3(...ex); m.userData.spin = (Math.random() - .5) * spin; parts.push(m); }
    return m;
  }
  const glassy = (m) => { m.castShadow = false; m.receiveShadow = false; return m; };
  function assy(parent, pos, ex, spin = .3) {
    const a = new THREE.Group; a.position.set(...pos); parent.add(a);
    a.userData.home = a.position.clone(); a.userData.ex = new THREE.Vector3(...ex); a.userData.spin = (Math.random() - .5) * spin; parts.push(a); return a;
  }
  // build along Y, then turn onto the axis the part works on
  const ax = (geo, a) => a === 'x' ? geo.rotateZ(-PI / 2) : a === 'z' ? geo.rotateX(PI / 2) : geo;
  const lathe = (pts, seg, a = 'y') => ax(new THREE.LatheGeometry(pts.map(([r, y]) => V2(r, y)), seg), a);
  const cylZ = (r, len, seg = 48) => new THREE.CylinderGeometry(r, r, len, seg).rotateX(PI / 2);
  const cyl = (r, len, seg, a) => ax(new THREE.CylinderGeometry(r, r, len, seg), a);
  const ring = (R, t, a, seg = 72) => ax(new THREE.TorusGeometry(R, t, 6, seg).rotateX(PI / 2), a);
  // a hollow turned part: a closed profile (outer face up, inner face back down) so the walls have real thickness
  function tubeLathe(outer, t, seg, a = 'y') {
    const inner = outer.map(([r, y]) => [Math.max(.0005, r - t), y]).reverse();
    return lathe([...outer, ...inner, outer[0]], seg, a);
  }
  // merge many small static pieces that share a material into one mesh (keeps draw calls low)
  function merge(geos) {
    const list = geos.some(g => !g.index) ? geos.map(g => g.index ? g.toNonIndexed() : g) : geos;
    const idx = !!list[0].index; let nv = 0, ni = 0;
    list.forEach(g => { nv += g.attributes.position.count; if (idx) ni += g.index.count; });
    const Pz = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), I = idx ? new Uint32Array(ni) : null;
    let ov = 0, oi = 0;
    list.forEach(g => {
      const c = g.attributes.position.count; Pz.set(g.attributes.position.array, ov * 3); N.set(g.attributes.normal.array, ov * 3);
      if (g.attributes.uv) U.set(g.attributes.uv.array, ov * 2);
      if (idx) { const a = g.index.array; for (let k = 0; k < a.length; k++) I[oi + k] = a[k] + ov; oi += a.length; }
      ov += c;
    });
    const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(Pz, 3)); out.setAttribute('normal', new THREE.BufferAttribute(N, 3)); out.setAttribute('uv', new THREE.BufferAttribute(U, 2));
    if (I) out.setIndex(new THREE.BufferAttribute(I, 1)); out.computeBoundingSphere(); return out;
  }
  const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
  class Batch {
    constructor() { this.g = []; }
    add(geo, pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1]) { _m4.compose(_v.set(...pos), _q.setFromEuler(_e.set(...rot)), _s.set(...scl)); this.g.push(geo.clone().applyMatrix4(_m4)); return this; }
    mesh(mat, parent, pos, ex, spin) { if (!this.g.length) return null; const m = mesh(merge(this.g), mat, parent, pos, [0, 0, 0], ex, spin); this.g.forEach(g => g.dispose()); this.g = []; return m; }
  }
  // socket-head cap screw, head along +Y: chamfered head with a recessed socket
  const SHCS = (rs) => new THREE.LatheGeometry([[rs * .5, rs * .4], [rs * .5, rs * 1.0], [rs * .86, rs * 1.0], [rs, rs * .86], [rs, 0]].map(([a, b]) => V2(a, b)).reverse(), MOB ? 8 : 12);
  // n screws on a bolt circle of radius R in the plane normal to axis `a`, heads facing direction s (+1/-1), at offset `at` along the axis
  function boltCircle(b, n, R, rs, a, at, s = 1, phase = 0) {
    const g = SHCS(rs); if (s < 0) g.rotateX(PI);
    const gg = ax(g, a);
    for (let k = 0; k < n; k++) {
      const t = phase + k / n * TAU, c = Math.cos(t) * R, d = Math.sin(t) * R;
      b.add(gg, a === 'x' ? [at, c, d] : a === 'y' ? [c, at, d] : [c, d, at]);
    }
    g.dispose(); return b;
  }
  // a gear ring: teeth on the outside (spur) or inside (circular spline), with a plain bore or rim
  function gearRing(rIn, rOut, teeth, depth, internal = false, a = 'y') {
    const s = new THREE.Shape(), st = TAU / teeth, tooth = (rIn + rOut) * .5 * st * .32;
    const toothed = (R, inward) => { const p = []; for (let i = 0; i < teeth; i++) { const a0 = i * st, h = Math.min(tooth, R * .06) * (inward ? -1 : 1);
      p.push([R, a0], [R + h, a0 + st * .2], [R + h, a0 + st * .5], [R, a0 + st * .7]); } return p.map(([r, t]) => V2(Math.cos(t) * r, Math.sin(t) * r)); };
    const circle = (R, n) => Array.from({ length: n }, (_, k) => V2(Math.cos(k / n * TAU) * R, Math.sin(k / n * TAU) * R));
    const outerPts = internal ? circle(rOut, S(64)) : toothed(rOut, false);
    const innerPts = internal ? toothed(rIn, true) : circle(rIn, S(48));
    s.setFromPoints(outerPts); s.holes.push(new THREE.Path(innerPts.reverse()));
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 1 }).translate(0, 0, -depth / 2).rotateX(-PI / 2);
    return ax(g, a);
  }
  // a lofted shell: superellipse sections (half-width w(t), half-height h(t)) swept along +z from z0 to z1
  // thick: inner wall offset by `th` and end lips, so edges catch light like a real moulded part
  function loft({ z0, z1, w, h, e = 2.7, n = 36, m = 64, th = 0, a0 = 0, a1 = TAU, off = 0, flipV = false }) {
    const wrap = a1 - a0 >= TAU - 1e-6, cols = wrap ? m : m + 1;
    const se = (a, W, H) => { const c = Math.cos(a), s = Math.sin(a); return [W * Math.sign(c) * Math.pow(Math.abs(c), 2 / e), H * Math.sign(s) * Math.pow(Math.abs(s), 2 / e)]; };
    const surf = (rows, flip) => { // rows: array of arrays of [x,y,z]
      const pos = [], uv = [], ind = []; const R = rows.length;
      rows.forEach((row, i) => row.forEach((p, j) => { pos.push(...p); uv.push(i / (R - 1), flipV ? 1 - j / (cols - (wrap ? 0 : 1)) : j / (cols - (wrap ? 0 : 1))); }));
      for (let i = 0; i < R - 1; i++) for (let j = 0; j < (wrap ? cols : cols - 1); j++) {
        const A = i * cols + j, B = (i + 1) * cols + j, C = i * cols + (j + 1) % cols, D = (i + 1) * cols + (j + 1) % cols;
        if (flip) ind.push(A, B, C, C, B, D); else ind.push(A, C, B, C, D, B);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ind); g.computeVertexNormals(); return g;
    };
    const rowAt = (t, inset) => { const z = z0 + (z1 - z0) * t, W = w(t) + off - inset, H = h(t) + off - inset; return Array.from({ length: cols }, (_, j) => { const a = a0 + (a1 - a0) * j / (wrap ? m : m); const [x, y] = se(a, W, H); return [x, y, z]; }); };
    const outer = Array.from({ length: n + 1 }, (_, i) => rowAt(i / n, 0));
    const geos = [surf(outer, false)];
    if (th > 0) {
      geos.push(surf(Array.from({ length: n + 1 }, (_, i) => rowAt(i / n, th)), true));
      geos.push(surf([rowAt(0, 0), rowAt(0, th)], false), surf([rowAt(1, 0), rowAt(1, th)], true));
    }
    return geos.length > 1 ? merge(geos) : geos[0];
  }
  const tube = (pts, r, seg = 48, rs = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), seg, r, rs);
  const helix = (r, a0, a1, z0, z1, n = 24, cx = 0, cy = 0) => Array.from({ length: n }, (_, k) => { const t = k / (n - 1), a = a0 + (a1 - a0) * t; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r, z0 + (z1 - z0) * t]; });

  // ------------------------------------------------ the actuator module (one design, scaled per joint), axis along X
  // stack from -x to +x: smoked window, encoder wheel, driver board, frameless motor (copper stator), harmonic drive, bearing, output flange
  function actuator(parent, r, len, ex, o = {}) {
    const d = new THREE.Group; parent.add(d);
    const h = len / 2, capT = Math.max(.012, len * .075), bar = h - capT, E = (x, y = 0, z = 0) => [ex[0] + x, ex[1] + y, ex[2] + z];
    const sp = o.spread || 1;   // how far the stack separates along the axis in the exploded view
    // 1 the clear barrel (first exploding mesh: the numbered callouts anchor to it)
    const prof = []; for (let k = 0; k <= 6; k++) { const y = -bar + 2 * bar * k / 6, q = y / bar; prof.push([r * (1.0 - .025 * q * q), y]); }
    prof.unshift([r * .965, -bar - .001]); prof.push([r * .965, bar + .001]);
    glassy(mesh(tubeLathe(prof, Math.max(.0035, r * .05), S(64), 'x'), M.pc, d, [0, 0, 0], [0, 0, 0], ex, .1));
    // 2 machined titanium end caps with bolt circles, a smoked window and the orange witness ring on one side
    const capProf = [[r * .62, 0], [r * .995, 0], [r * 1.008, capT * .22], [r * 1.008, capT * .62], [r * .965, capT], [r * .74, capT], [r * .7, capT * .72], [r * .62, capT * .72], [r * .62, 0]];
    for (const s of [-1, 1]) {
      const cg = lathe(capProf, S(80), 'x'); if (s < 0) cg.rotateY(PI);
      mesh(cg, M.ti, d, [s * bar, 0, 0], [0, 0, 0], E(s * .42 * sp, 0, 0), .15);
      const sb = boltCircle(new Batch(), o.bolts || 10, r * .855, Math.max(.0035, r * .042), 'x', 0, s, PI / 10);
      sb.mesh(M.screw, d, [s * (bar + capT), 0, 0], E(s * .46 * sp, 0, 0), .15);
      const wg = new THREE.CircleGeometry(r * .7, S(64)).rotateY(s * PI / 2);
      glassy(mesh(wg, M.smoke, d, [s * (bar + capT * .7), 0, 0], [0, 0, 0], E(s * .5 * sp, 0, 0), .1));
    }
    mesh(ring(r * 1.004, Math.max(.0018, r * .018), 'x', S(64)), M.orange, d, [-(bar + capT * .45), 0, 0], [0, 0, 0], E(-.4 * sp, 0, 0), .1);
    // 3 hollow output shaft (cables run through it) and its hub nuts
    mesh(tubeLathe([[r * .16, -h + .002], [r * .16, h - .002]], r * .05, S(32), 'x'), M.chrome, d, [0, 0, 0], [0, 0, 0], E(0, .0, 0), .1);
    { const b = new Batch(); for (const s of [-1, 1]) b.add(lathe([[r * .16, 0], [r * .27, 0], [r * .27, capT * .5], [r * .22, capT * .8], [r * .16, capT * .8]], S(6 * 4), 'x').rotateY(s < 0 ? PI : 0), [s * (bar + capT * .2), 0, 0]);
      b.mesh(M.ti, d, [0, 0, 0], E(0, 0, 0), .1); }
    const inner = assy(d, [0, 0, 0], E(0, .05, 0), .2);   // the whole internal stack lifts out a little
    const at = (u) => u * bar;   // position along the axis as a fraction of the barrel
    // 4 encoder code wheel + read head (behind the -x window)
    mesh(new THREE.RingGeometry(r * .2, r * .52, S(72)).rotateY(-PI / 2), M.encoder, inner, [at(-.84), 0, 0], [0, 0, 0], [-.34 * sp, 0, 0], .1);
    mesh(new THREE.BoxGeometry(capT * .5, r * .12, r * .16), M.graphite, inner, [at(-.8), r * .5, 0], [0, 0, 0], [-.3 * sp, .02, 0], .1);
    // 5 annular driver board with components
    { const g = new THREE.RingGeometry(r * .22, r * .8, S(64), 1).rotateY(-PI / 2); mesh(g, M.pcb, inner, [at(-.66), 0, 0], [0, 0, 0], [-.26 * sp, 0, 0], .1);
      const b = new Batch(); [[.38, .1, .2, .14], [.62, 1.2, .12, .1], [.5, 2.3, .16, .1], [.66, 3.3, .1, .08], [.42, 4.2, .12, .12], [.6, 5.2, .14, .1]].forEach(([rr, a, w, hh]) =>
        b.add(new THREE.BoxGeometry(r * .05, r * hh, r * w), [-r * .026, Math.cos(a) * r * rr, Math.sin(a) * r * rr], [a, 0, 0]));
      for (let k = 0; k < 4; k++) { const a = .7 + k * 1.57; b.add(cyl(r * .045, r * .12, 12, 'x'), [-r * .06, Math.cos(a) * r * .7, Math.sin(a) * r * .7]); }
      b.mesh(M.chip, inner, [at(-.66), 0, 0], [-.27 * sp, 0, 0], .1); }
    // 6 frameless motor: laminated stator, lacquered copper windings, rotor
    const sw = bar * .36, su = -.28;
    mesh(tubeLathe([[r * .82, -sw / 2], [r * .82, sw / 2]], r * .12, S(64), 'x'), M.graphite, inner, [at(su), 0, 0], [0, 0, 0], [-.14 * sp, 0, 0], .15);
    { const b = new Batch(), nW = MOB ? 9 : 15; for (let k = 0; k < nW; k++) { const a = k / nW * TAU; b.add(new RoundedBoxGeometry(sw * 1.12, r * .13, r * .2, 1, r * .03), [0, Math.cos(a) * r * .62, Math.sin(a) * r * .62], [a, 0, 0]); }
      b.mesh(M.enamel, inner, [at(su), 0, 0], [-.18 * sp, 0, 0], .15); }
    mesh(tubeLathe([[r * .47, -sw * .55], [r * .47, sw * .55]], r * .2, S(48), 'x'), M.black, inner, [at(su), 0, 0], [0, 0, 0], [-.08 * sp, 0, 0], .15);
    // 7 harmonic drive: elliptical wave generator inside a thin flexspline cup, meshing with the circular spline
    const hu = .22;
    mesh(cyl(r * .43, bar * .1, S(48), 'x').scale(1, 1, .9), M.chrome, inner, [at(hu), 0, 0], [0, 0, 0], [.08 * sp, 0, 0], .15);
    mesh(tubeLathe([[r * .2, at(-.05)], [r * .2, at(-.02)], [r * .49, at(-.0)], [r * .5, at(.32)], [r * .5, at(.42)]], r * .02, S(64), 'x'), M.satin, inner, [at(.0), 0, 0], [0, 0, 0], [.12 * sp, 0, 0], .15);
    mesh(gearRing(r * .505, r * .54, MOB ? 40 : 72, bar * .09, false, 'x'), M.satin, inner, [at(hu), 0, 0], [0, 0, 0], [.12 * sp, 0, 0], .15);
    mesh(gearRing(r * .56, r * .7, MOB ? 40 : 72, bar * .12, true, 'x'), M.graphite, inner, [at(hu), 0, 0], [0, 0, 0], [.22 * sp, 0, 0], .15);
    // 8 output bearing: ground races and a visible ring of balls
    const bu = .58, bw = bar * .14;
    { const b = new Batch(); b.add(tubeLathe([[r * .8, -bw / 2], [r * .8, bw / 2]], r * .07, S(64), 'x')); b.add(tubeLathe([[r * .62, -bw / 2], [r * .62, bw / 2]], r * .07, S(64), 'x'));
      b.mesh(M.satin, inner, [at(bu), 0, 0], [.3 * sp, 0, 0], .15); }
    if (!MOB) { const b = new Batch(), nb = 18, sg = new THREE.SphereGeometry(r * .052, 8, 6); for (let k = 0; k < nb; k++) { const a = k / nb * TAU; b.add(sg, [0, Math.cos(a) * r * .66, Math.sin(a) * r * .66]); }
      b.mesh(M.chrome, inner, [at(bu), 0, 0], [.34 * sp, 0, 0], .15); }
    // 9 output flange (titanium) with its own bolt circle, behind the +x window
    mesh(tubeLathe([[r * .62, 0], [r * .62, capT * .6]], r * .4, S(64), 'x'), M.black, inner, [at(.8), 0, 0], [0, 0, 0], [.4 * sp, 0, 0], .15);
    boltCircle(new Batch(), 8, r * .42, Math.max(.003, r * .032), 'x', 0, 1).mesh(M.screw, inner, [at(.8) + capT * .6, 0, 0], [.42 * sp, 0, 0], .15);
    return d;
  }

  // ------------------------------------------------ a link: carbon spine, lofted clear shell, titanium collars, board and copper loom (along +z)
  function link(parent, o) {
    const { z0, z1, w0, w1, h0, h1, waist, cf, ex } = o, Lz = z1 - z0;
    const W = (t) => (w0 + (w1 - w0) * t) * (1 - waist * Math.pow(Math.sin(PI * t), 1.4));
    const H = (t) => (h0 + (h1 - h0) * t) * (1 - waist * .8 * Math.pow(Math.sin(PI * t), 1.4));
    const shell = glassy(mesh(loft({ z0, z1, w: W, h: H, th: .0045, n: S(26), m: S(56) }), M.pc, parent, [0, 0, 0], [0, 0, 0], ex, .1));
    // collars where the shell seats on the actuators
    for (const t of [0, 1]) {
      const zc = t ? z1 : z0, dz = t ? -1 : 1;
      mesh(loft({ z0: zc - dz * .004 - .006, z1: zc - dz * .004 + .006, w: () => W(t) + .0035, h: () => H(t) + .0035, th: .006, n: 2, m: S(72) }), M.ti, parent, [0, 0, 0], [0, 0, 0], [ex[0], ex[1], ex[2] + (t ? .1 : -.1)], .1);
    }
    // carbon-fibre spine tube with titanium end clamps
    const sp = assy(parent, [0, 0, 0], [ex[0] * .6, ex[1] * .82, ex[2]], .2);
    mesh(cylZ(cf, Lz + .05, S(32)), M.carbon, sp, [0, 0, (z0 + z1) / 2]);
    { const b = new Batch(); for (const t of [0, 1]) { const zc = t ? z1 + .005 : z0 - .005;
      b.add(lathe([[cf, -.022], [cf * 1.55, -.022], [cf * 1.62, -.016], [cf * 1.62, .016], [cf * 1.55, .022], [cf, .022]], S(40), 'z'), [0, 0, zc]);
      b.add(new RoundedBoxGeometry(cf * 2.6, cf * 1.2, .022, 2, .003), [0, 0, zc + (t ? .022 : -.022)]); }
      b.mesh(M.ti, sp, [0, 0, 0]); }
    boltCircle(new Batch(), 6, cf * 1.25, .0026, 'z', 0, 1).mesh(M.screw, sp, [0, 0, z0 + .017]);
    return { shell, W, H, spine: sp };
  }
  // a cable loom: a few copper conductors and a dark pair laid side by side along a path, held by clips
  function loom(parent, pts, ex, o = {}) {
    const a = assy(parent, [0, 0, 0], ex, .2), n = o.n || 4, rr = o.r || .0021;
    const b = new Batch(), bw = new Batch();
    for (let k = 0; k < n; k++) { const dx = (k - (n - 1) / 2) * rr * 2.3; (k === 1 ? bw : b).add(tube(pts.map(p => [p[0] + dx, p[1], p[2]]), rr, S(40), 5)); }
    b.mesh(M.copper, a, [0, 0, 0]); bw.mesh(M.wire, a, [0, 0, 0]);
    if (o.clips) { const c = new Batch(); o.clips.forEach(([x, y, z]) => { c.add(new THREE.TorusGeometry(rr * n * 1.5, .0011, 6, 20), [x, y, z]); c.add(new THREE.BoxGeometry(.003, Math.abs(y - (o.clipTo || 0)), .004), [x, (y + (o.clipTo || 0)) / 2, z]); }); c.mesh(M.ti, a, [0, 0, 0]); }
    return a;
  }
  // a small driver board on standoffs, its face toward -x
  function board(parent, pos, hgt, len, ex) {
    const a = assy(parent, pos, ex, .2);
    mesh(new THREE.BoxGeometry(.0016, hgt, len), M.pcb, a);
    const b = new Batch();
    [[.3, -.32, .22, .3], [-.25, -.05, .14, .25], [.2, .12, .1, .18], [-.2, .3, .16, .3], [.32, .36, .08, .1]].forEach(([y, z, w, hh]) => b.add(new THREE.BoxGeometry(.003, hgt * hh, len * w), [-.0023, y * hgt, z * len]));
    for (let k = 0; k < 3; k++) b.add(cyl(.0035, .007, 10, 'x'), [-.004, -.32 * hgt, (.05 + k * .06) * len]);
    b.mesh(M.chip, a, [0, 0, 0]);
    return a;
  }

  // ================================================ assemble
  const robot = new THREE.Group; robot.position.copy(BASE);
  // ---- base: machined aluminium plinth, slew ring bearing, clear cover over the yaw drive
  { // plinth (first turned part: the 'Base and slew ring' callout anchors to it)
    const pl = [[0, .012], [.262, .012], [.27, .018], [.27, .05], [.264, .056], [.262, .06], [.238, .062], [.234, .066], [.234, .084], [.229, .089], [0, .089]];
    const m = mesh(lathe(pl, S(96)), M.alu, robot, [0, 0, 0], [0, 0, 0], [0, -.3, 0], .05); m.castShadow = false;
    mesh(new THREE.CylinderGeometry(.258, .258, .012, S(72)), M.graphite, robot, [0, .006, 0], [0, 0, 0], [0, -.34, 0], .05);
    mesh(ring(.2705, .0016, 'y', S(80)), M.orange, robot, [0, .034, 0], [0, 0, 0], [0, -.3, 0], .05);
    boltCircle(new Batch(), 12, .249, .0062, 'y', 0, 1, .13).mesh(M.screw, robot, [0, .062, 0], [0, -.28, 0], .05);
    // slew ring: outer race, ball track, inner race
    const sr = new Batch(); sr.add(tubeLathe([[.226, .089], [.226, .108], [.222, .112]], .022, S(96))); sr.add(tubeLathe([[.186, .089], [.186, .112]], .02, S(96)));
    sr.mesh(M.ti, robot, [0, 0, 0], [0, -.16, 0], .05);
    if (!MOB) { const b = new Batch(), sg = new THREE.SphereGeometry(.0068, 8, 6); for (let k = 0; k < 36; k++) { const a = k / 36 * TAU; b.add(sg, [Math.cos(a) * .195, .1, Math.sin(a) * .195]); } b.mesh(M.chrome, robot, [0, 0, 0], [0, -.12, 0], .05); }
    // the clear cover: a thick turned polycarbonate dome
    const dome = []; for (let k = 0; k <= 10; k++) { const t = k / 10, y = .112 + (.336 - .112) * t; dome.push([.224 - .05 * Math.pow(t, 1.6) + .006 * Math.sin(PI * t), y]); }
    glassy(mesh(tubeLathe(dome, .006, S(72)), M.pc, robot, [0, 0, 0], [0, 0, 0], [0, .06, 0], .05));
    // inside: annular power board, yaw motor with pinion, capacitors, copper feed coil
    const ins = assy(robot, [0, 0, 0], [.32, -.02, .1], .2);
    mesh(new THREE.RingGeometry(.05, .19, S(72), 1).rotateX(-PI / 2), M.pcb, ins, [0, .128, 0]);
    { const b = new Batch(); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + .4; b.add(new THREE.BoxGeometry(.03, .006, .022), [Math.cos(a) * .14, .131, Math.sin(a) * .14], [0, -a, 0]); }
      for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + 1.1; b.add(new THREE.CylinderGeometry(.009, .009, .03, 14), [Math.cos(a) * .085, .143, Math.sin(a) * .085]); }
      b.mesh(M.chip, ins, [0, 0, 0]); }
    { const b = new Batch(); for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + .8; b.add(new THREE.CylinderGeometry(.004, .004, .04, 10), [Math.cos(a) * .175, .108, Math.sin(a) * .175]); } b.mesh(M.chrome, ins, [0, 0, 0]); }
    const mot = assy(robot, [.122, 0, 0], [.4, .18, 0], .2);   // fixed yaw motor, its pinion meshes with the turret's ring gear
    mesh(lathe([[0, .14], [.036, .14], [.04, .145], [.04, .245], [.036, .25], [.02, .25], [0, .25]], S(48)), M.graphite, mot);
    { const b = new Batch(); for (let k = 0; k < 9; k++) b.add(new THREE.TorusGeometry(.0405, .0016, 6, S(40)).rotateX(PI / 2), [0, .16 + k * .009, 0]); b.mesh(M.black, mot, [0, 0, 0]); }
    mesh(new THREE.CylinderGeometry(.006, .006, .04, 16), M.chrome, mot, [0, .262, 0]);
    mesh(gearRing(.008, .029, 14, .014, false), M.satin, mot, [0, .272, 0]);
    boltCircle(new Batch(), 4, .026, .0028, 'y', .25, 1, .4).mesh(M.screw, mot, [0, 0, 0]);
    loom(robot, helix(.04, 0, TAU * 2.2, .135, .33, 48).map(([x, y, z]) => [x, z, y]), [-.25, .1, 0], { n: 3 });
  }
  const j1 = new THREE.Group; j1.position.y = .34; robot.add(j1);                      // yaw
  { // turret: ring gear below the flange, titanium yaw flange, sculpted clear column
    mesh(gearRing(.05, .093, MOB ? 40 : 64, .012, false), M.satin, j1, [0, -.068, 0], [0, 0, 0], [0, -.05, .3], .1);
    mesh(tubeLathe([[.05, -.075], [.05, -.004]], .012, S(48)), M.ti, j1, [0, 0, 0], [0, 0, 0], [0, -.03, .3], .1);
    mesh(lathe([[.04, -.004], [.166, -.004], [.17, .0], [.17, .016], [.166, .02], [.15, .022], [.04, .022]], S(96)), M.ti, j1, [0, 0, 0], [0, 0, 0], [0, .18, 0], .1);
    boltCircle(new Batch(), 10, .158, .0055, 'y', .016, 1).mesh(M.screw, j1, [0, 0, 0], [0, .2, 0], .1);
    mesh(ring(.168, .0022, 'y', S(72)), M.orange, j1, [0, .024, 0], [0, 0, 0], [0, .21, 0], .1);
    const col = []; for (let k = 0; k <= 12; k++) { const t = k / 12; col.push([.15 - .028 * Math.sin(PI * t * .8) * t + .0 * t, .024 + .19 * t]); }
    glassy(mesh(tubeLathe(col, .0045, S(80)), M.pc, j1, [0, 0, 0], [0, 0, 0], [0, .3, 0], .1));
    const c = assy(j1, [0, 0, 0], [0, .36, -.28], .2);
    mesh(new THREE.CylinderGeometry(.034, .034, .2, S(32)), M.carbon, c, [0, .12, 0]);
    board(c, [-.07, .11, 0], .1, .09, [0, 0, 0]);
    loom(c, helix(.055, 0, TAU * 1.4, .03, .2, 40).map(([x, y, z]) => [x, z, y]), [0, 0, 0], { n: 4 });
  }
  const j2 = new THREE.Group; j2.position.y = HS - .34; j1.add(j2);                    // shoulder pitch
  actuator(j2, .13, .30, [0, .5, 0], { spread: 1.2, bolts: 12 });
  { // upper arm
    const lk = link(j2, { z0: .096, z1: L1 - .072, w0: .092, w1: .076, h0: .097, h1: .082, waist: .15, cf: .024, ex: [0, .75, .2] });
    // a smoked side panel carrying the part label (machined-in, white technical type)
    const tt = (z) => (z - .096) / (L1 - .072 - .096);
    const pw = (t) => lk.W(tt(.27 + .31 * t)), ph = (t) => lk.H(tt(.27 + .31 * t));
    glassy(mesh(loft({ z0: .27, z1: .58, w: pw, h: ph, off: .0018, a0: PI - .62, a1: PI + .62, n: 16, m: 24, th: .003 }), M.smoke, j2, [0, 0, 0], [0, 0, 0], [-.3, .78, .2], .1));
    const lc = document.createElement('canvas'); lc.width = 1024; lc.height = 256; const x = lc.getContext('2d');
    x.fillStyle = 'rgba(236,240,242,.92)'; x.font = '600 74px Geist,-apple-system,Helvetica,Arial,sans-serif'; x.fillText('LAB MK·1', 40, 118);
    x.font = '500 24px "Geist Mono",ui-monospace,Menlo,monospace'; x.fillStyle = 'rgba(214,220,224,.8)';
    x.fillText('J2—J3   L 800.00 mm   PC/CF/Ti', 44, 176); x.fillText('PROJECT HANDLING ARM   REV 04', 44, 212);
    x.fillStyle = '#ff6a26'; x.fillRect(960, 64, 22, 22);
    x.strokeStyle = 'rgba(214,220,224,.6)'; x.lineWidth = 2; for (let k = 0; k <= 20; k++) { x.beginPath(); x.moveTo(560 + k * 20, 236); x.lineTo(560 + k * 20, k % 5 ? 246 : 252); x.stroke(); }
    const lt = new THREE.CanvasTexture(lc); lt.colorSpace = THREE.SRGBColorSpace; lt.anisotropy = 8;
    mesh(loft({ z0: .29, z1: .56, w: (t) => pw(.065 + t * .87), h: (t) => ph(.065 + t * .87), off: .0026, a0: PI - .42, a1: PI + .42, n: 12, m: 12, flipV: true }), P({ map: lt, transparent: true, roughness: .35, metalness: 0, depthWrite: false }), j2, [0, 0, 0], [0, 0, 0], [-.32, .78, .2], .1);
    // inside: control board on the spine, copper loom along the top, one orange-sleeved power line underneath
    board(lk.spine, [.042, .0, .42], .066, .3, [0, 0, 0]);
    { const b = new Batch(); for (const z of [.3, .54]) for (const y of [-.022, .022]) b.add(cyl(.0022, .016, 8, 'x'), [.034, y, z]); b.mesh(M.chrome, lk.spine, [0, 0, 0]); }
    loom(j2, [[0, .036, .08], [.004, .05, .2], [.0, .052, .4], [-.004, .05, .6], [0, .04, L1 - .07]], [-.12, .95, .22], { n: 5, clips: [[0, .051, .24], [0, .052, .44], [0, .05, .62]], clipTo: .028 });
    mesh(tube([[-.012, -.034, .09], [-.02, -.05, .25], [-.018, -.054, .45], [-.02, -.05, .6], [-.012, -.038, L1 - .08]], .0052, S(64)), M.cable, j2, [0, 0, 0], [0, 0, 0], [-.3, .9, .2], .1);
  }
  const j3 = new THREE.Group; j3.position.z = L1; j2.add(j3);                           // elbow pitch
  actuator(j3, .105, .24, [0, .9, .5], { spread: 1 });
  { // forearm: a slimmer, more tapered shell; frosted underside, loom spiralling round the spine
    const lk = link(j3, { z0: .076, z1: L2 - .05, w0: .07, w1: .052, h0: .075, h1: .053, waist: .12, cf: .022, ex: [0, 1.05, .7] });
    const tt = (z) => (z - .076) / (L2 - .05 - .076);
    glassy(mesh(loft({ z0: .16, z1: .56, w: (t) => lk.W(tt(.16 + .4 * t)), h: (t) => lk.H(tt(.16 + .4 * t)), off: .0016, a0: -PI / 2 - .75, a1: -PI / 2 + .75, n: 16, m: 20, th: .003 }), M.frost, j3, [0, 0, 0], [0, 0, 0], [0, .98, .75], .1));
    board(lk.spine, [.03, 0, .5], .04, .14, [0, 0, 0]);
    loom(j3, helix(.036, 1.2, 1.2 + TAU * 1.5, .09, L2 - .07, 60), [0, 1.12, .8], { n: 3, r: .0019 });
    mesh(tube([[.0, -.03, .09], [-.006, -.04, .3], [.004, -.04, .5], [0, -.03, L2 - .07]], .0042, S(48)), M.cable, j3, [0, 0, 0], [0, 0, 0], [0, 1.15, .85], .1);
  }
  const j4 = new THREE.Group; j4.position.z = L2; j3.add(j4);                           // wrist pitch
  actuator(j4, .07, .17, [0, 1.2, 1.0], { spread: .8, bolts: 8 });
  const j5 = new THREE.Group; j5.position.z = .07; j4.add(j5);                          // wrist roll
  let ledRing;
  { // roll actuator: titanium flange, short clear housing with a copper stator, status ring
    mesh(lathe([[.012, 0], [.058, 0], [.06, .003], [.06, .011], [.057, .014], [.012, .014]], S(72), 'z'), M.ti, j5, [0, 0, 0], [0, 0, 0], [0, 1.2, 1.12], .1);
    boltCircle(new Batch(), 6, .047, .0034, 'z', .014, 1, .3).mesh(M.screw, j5, [0, 0, 0], [0, 1.2, 1.15], .1);
    glassy(mesh(tubeLathe([[.055, .014], [.0565, .03], [.055, .046]], .004, S(72), 'z'), M.pc, j5, [0, 0, 0], [0, 0, 0], [0, 1.2, 1.2], .1));
    const st = assy(j5, [0, 0, .03], [0, 1.22, 1.24], .2);
    mesh(tubeLathe([[.046, -.009], [.046, .009]], .012, S(48), 'z'), M.graphite, st);
    { const b = new Batch(), n = MOB ? 8 : 12; for (let k = 0; k < n; k++) { const a = k / n * TAU; b.add(new RoundedBoxGeometry(.008, .014, .02, 1, .002), [Math.cos(a) * .028, Math.sin(a) * .028, 0], [0, 0, a]); } b.mesh(M.enamel, st, [0, 0, 0]); }
    mesh(cylZ(.008, .036, 20), M.chrome, st, [0, 0, 0]);
    mesh(lathe([[.05, .046], [.0565, .046], [.0565, .05], [.05, .05]], S(72), 'z'), M.graphite, j5, [0, 0, 0], [0, 0, 0], [0, 1.2, 1.25], .1);
    ledRing = mesh(ring(.0567, .0011, 'z', S(96)), M.status, j5, [0, 0, .048], [0, 0, 0], [0, 1.2, 1.26], .1);
  }
  const fingers = [];
  { // parallel gripper: black anodised mount, clear housing with motor, lead screw and twin rails; machined fingers
    mesh(new RoundedBoxGeometry(.096, .152, .008, 3, .004), M.black, j5, [0, 0, .054], [0, 0, 0], [0, 1.25, 1.36], .1);   // the 'Gripper' callout anchors here
    boltCircle(new Batch(), 4, .052, .003, 'z', .058, 1, PI / 4).mesh(M.screw, j5, [0, 0, 0], [0, 1.25, 1.38], .1);
    glassy(mesh(new RoundedBoxGeometry(.092, .148, .1, 5, .02), M.pc, j5, [0, 0, .108], [0, 0, 0], [0, 1.25, 1.45], .1));
    const gi = assy(j5, [0, 0, 0], [0, 1.3, 1.5], .2);
    mesh(lathe([[0, .062], [.019, .062], [.021, .066], [.021, .112], [.016, .116], [0, .116]], S(40), 'z'), M.graphite, gi);   // motor
    { const b = new Batch(); for (let k = 0; k < 6; k++) b.add(new THREE.TorusGeometry(.0212, .0009, 5, S(32)), [0, 0, .072 + k * .007]); b.mesh(M.copper, gi, [0, 0, 0]); }
    mesh(gearRing(.003, .012, 16, .006, false, 'x'), M.satin, gi, [.0, 0, .124], [0, 0, 0]);   // bevel/drive gear
    mesh(cyl(.0042, .136, 14, 'y'), M.chrome, gi, [0, 0, .136]);                                  // lead screw
    { const b = new Batch(); for (let k = 0; k < 24; k++) b.add(new THREE.TorusGeometry(.0045, .0009, 4, 12).rotateX(PI / 2), [0, -.064 + k * .0056, .136]); b.mesh(M.satin, gi, [0, 0, 0]); }
    { const b = new Batch(); for (const x of [-.032, .032]) b.add(cyl(.0034, .138, 16, 'y'), [x, 0, .142]); b.mesh(M.chrome, gi, [0, 0, 0]); }
    { const b = new Batch(); for (const y of [-.069, .069]) b.add(new RoundedBoxGeometry(.08, .008, .022, 2, .002), [0, y, .14]); b.mesh(M.ti, gi, [0, 0, 0]); }
    board(gi, [-.036, 0, .085], .07, .036, [0, 0, 0]);
    // finger blank: profile in x/z (wide root, slim tip, a lightening window), 14 mm thick, inner face at local y ~ 0
    const fs = new THREE.Shape(); fs.moveTo(-.022, .128); fs.lineTo(.022, .128); fs.lineTo(.022, .2); fs.quadraticCurveTo(.02, .232, .015, .254); fs.lineTo(-.015, .254); fs.quadraticCurveTo(-.02, .232, -.022, .2); fs.lineTo(-.022, .128);
    const win = new THREE.Path(); win.moveTo(-.009, .168); win.lineTo(.009, .168); win.lineTo(.007, .2); win.absarc(0, .2, .007, 0, PI, false); win.lineTo(-.009, .168); fs.holes.push(win);
    const fg = new THREE.ExtrudeGeometry(fs, { depth: .011, bevelEnabled: true, bevelThickness: .0012, bevelSize: .0012, bevelSegments: 2, curveSegments: 10 }).rotateX(PI / 2).translate(0, .0122, 0);
    const pad = new RoundedBoxGeometry(.028, .002, .046, 2, .0008);
    const car = new RoundedBoxGeometry(.078, .016, .024, 2, .003);
    for (const s of [-1, 1]) { // fingers slide apart along local y (applyQ sets f.position.y)
      const f = new THREE.Group; j5.add(f); fingers.push(f); f.userData.s = s;
      mesh(s > 0 ? fg : fg.clone().rotateZ(PI), M.bead, f, [0, 0, 0], [0, 0, 0], [0, 1.3 + s * .22, 1.62], .15);
      mesh(pad, M.rubber, f, [0, -s * .0002, .228], [0, 0, 0], [0, 1.3 + s * .26, 1.66], .15);
      mesh(car, M.black, f, [0, s * .007, .142], [0, 0, 0], [0, 1.3 + s * .2, 1.56], .15);
    }
    // a short orange-sleeved feed from the wrist drum to the gripper
    mesh(tube([[.06, .045, -.03], [.085, .04, .03], [.07, .03, .08], [.046, .02, .11]], .0042, S(32)), M.cable, j4, [0, 0, 0], [0, 0, 0], [.4, 1.2, 1.1], .1);
  }
  const gripTip = new THREE.Object3D; gripTip.position.z = L3 - .045; j5.add(gripTip);   // the point between the fingers
  return { M, parts, robot, j1, j2, j3, j4, j5, fingers, gripTip, ledRing, cylZ, mesh, glassy };
}
