// The world around the Lab: a calm, high-key research studio with a quiet solarpunk memory.
// White sculpted rib arches receding into a daylit opening, each carrying a diffused linear light that reads
// as a studio strip softbox, a pale polished concrete floor with fine precise seams and soft reflections of
// those strips, and a few quiet sage plants (low ferns, one small palm, one slender tree). White, silver and
// graphite; the space stays empty so nothing competes with the arm. Everything is procedural. All objects except the floor use standard
// Three.js materials and merged BufferGeometry, so they export cleanly to glTF for Blender.
//
// buildWorld(THREE, scene, { MOB, BASE, RR, floorU }) -> { floor, objects, floorU, update(t) }
//   floorU: the floor shader's uniforms { tShadow, uTime, uRip, uBg, uGlow } (shared with lab.js)

export function buildWorld(THREE, scene, opts) {
  const { MOB = false, BASE = new THREE.Vector3(0, 0, -.72), RR = 1.22 } = opts;
  const U = opts.floorU;
  const V2 = THREE.Vector2, V3 = THREE.Vector3;
  let seed = 1013;
  const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const rr = (a, b) => a + (b - a) * rnd();

  // ------------------------------------------------------------ the hall's dimensions
  const MOUTH = -3.5;                    // the front wall with the arch opening
  const W = 3.3;                         // half width of the tunnel skin
  const RIB0 = -4.1, RSTEP = 1.9, NRIB = 5;
  const END = RIB0 - RSTEP * (NRIB - 1) - .75;   // the daylit far opening
  const PROFILE = [[W, 0], [W, 2.05], [W - 1.25, 3.75], [-(W - 1.25), 3.75], [-W, 2.05], [-W, 0]];

  // offset an open polyline to its left (inside the tunnel) by d, mitred at the corners
  function offsetPoly(pts, d) {
    const n = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); return [-dy / l, dx / l]; };
    return pts.map((p, i) => {
      if (i === 0) { const m = n(p, pts[1]); return [p[0] + m[0] * d, p[1]]; }
      if (i === pts.length - 1) { const m = n(pts[i - 1], p); return [p[0] + m[0] * d, p[1]]; }
      const a = n(pts[i - 1], p), b = n(p, pts[i + 1]); let mx = a[0] + b[0], my = a[1] + b[1]; const ml = Math.hypot(mx, my); mx /= ml; my /= ml;
      const k = d / (mx * a[0] + my * a[1]); return [p[0] + mx * k, p[1] + my * k];
    });
  }
  // round every inner corner of an open polyline with a quadratic curve
  function roundPoly(pts, r, seg = 12) {
    const out = [new V2(...pts[0])];
    for (let i = 1; i < pts.length - 1; i++) {
      const P = new V2(...pts[i]), A = new V2(...pts[i - 1]), B = new V2(...pts[i + 1]);
      const la = A.distanceTo(P), lb = B.distanceTo(P), q = Math.min(r, la * .48, lb * .48);
      const p0 = P.clone().add(A.clone().sub(P).normalize().multiplyScalar(q)), p1 = P.clone().add(B.clone().sub(P).normalize().multiplyScalar(q));
      for (let k = 0; k <= seg; k++) { const t = k / seg, a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, c = t * t; out.push(new V2(p0.x * a + P.x * b + p1.x * c, p0.y * a + P.y * b + p1.y * c)); }
    }
    out.push(new V2(...pts[pts.length - 1])); return out;
  }
  const prof = (d, r = .75) => roundPoly(offsetPoly(PROFILE, d), r);

  // ------------------------------------------------------------ materials (standard, export-friendly)
  const mat = {
    plaster: new THREE.MeshStandardMaterial({ name: 'hall_plaster', color: '#dadbdb', roughness: .8, metalness: 0, envMapIntensity: .6 }),
    rib: new THREE.MeshPhysicalMaterial({ name: 'hall_rib', color: '#e5e6e6', roughness: .34, clearcoat: .35, clearcoatRoughness: .22, metalness: 0, envMapIntensity: .8 }),
    strip: new THREE.MeshStandardMaterial({ name: 'hall_light_strip', color: '#f4f6f7', emissive: '#f7f9fb', emissiveIntensity: 2.2, roughness: .6 }),
    stripHousing: new THREE.MeshPhysicalMaterial({ name: 'strip_housing_aluminium', color: '#c9ccce', metalness: 1, roughness: .38 }),
    planter: new THREE.MeshPhysicalMaterial({ name: 'planter_white', color: '#eaebeb', roughness: .5, clearcoat: .12, clearcoatRoughness: .35, metalness: 0 }),
    soil: new THREE.MeshStandardMaterial({ name: 'soil_graphite_gravel', color: '#2c2d2e', roughness: 1 }),
    bark: new THREE.MeshStandardMaterial({ name: 'bark', color: '#8a867f', roughness: .85 }),
    stem: new THREE.MeshStandardMaterial({ name: 'palm_stem', color: '#7c8170', roughness: .7 }),
  };

  const arch = new THREE.Group(); arch.name = 'Hall'; scene.add(arch);
  const plants = new THREE.Group(); plants.name = 'Plants'; scene.add(plants);
  const add = (geo, m, parent, name, cast = false, recv = true) => { const o = new THREE.Mesh(geo, m); o.name = name; o.castShadow = cast; o.receiveShadow = recv; o.userData.static = true; parent.add(o); return o; };   // static: kept in a staticOnly glTF export

  // a closed outline from two open profiles (outer, then inner reversed): a rib's face
  function frameShape(outer, inner) { const s = new THREE.Shape(outer); inner.slice().reverse().forEach(p => s.lineTo(p.x, p.y)); s.closePath(); return s; }

  // ------------------------------------------------------------ architecture
  { // the front wall, with the arch cut out of it
    const o = prof(-.2, .95); const s = new THREE.Shape(); s.moveTo(-26, 0); s.lineTo(o[o.length - 1].x, 0);
    for (let k = o.length - 2; k >= 0; k--) s.lineTo(o[k].x, o[k].y);
    s.lineTo(26, 0); s.lineTo(26, 13); s.lineTo(-26, 13); s.closePath();
    add(new THREE.ShapeGeometry(s, 4).translate(0, 0, MOUTH), mat.plaster, arch, 'FrontWall');
  }
  { // the portal lip: a soft rounded frame around the opening
    const g = new THREE.ExtrudeGeometry(frameShape(prof(-.22, .95), prof(.06, .7)), { depth: .14, bevelEnabled: true, bevelThickness: .06, bevelSize: .05, bevelSegments: 5, curveSegments: 6 });
    add(g.translate(0, 0, MOUTH - .02), mat.rib, arch, 'PortalLip');
  }
  { // the tunnel skin: the profile swept back to the far opening (faces point inward)
    const p = prof(0), pos = [], uv = [], idx = [];
    const zs = [MOUTH, END];
    p.forEach((v, i) => zs.forEach((z, j) => { pos.push(v.x, v.y, z); uv.push(i / (p.length - 1), j); }));
    for (let i = 0; i < p.length - 1; i++) { const a = i * 2, b = a + 1, c = a + 2, d = a + 3; idx.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    // make sure the faces look into the tunnel
    const nrm = g.attributes.normal; if (nrm.getX(0) > 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } g.setIndex(idx); g.computeVertexNormals(); }
    add(g, mat.plaster, arch, 'TunnelSkin');
  }
  { // the receding white ribs, each with a diffused linear light (a strip softbox) set in a slim aluminium channel
    const ribGeo = new THREE.ExtrudeGeometry(frameShape(prof(-.04), prof(.3, .6)), { depth: .3, bevelEnabled: true, bevelThickness: .07, bevelSize: .055, bevelSegments: 6, curveSegments: 6 }).translate(0, 0, -.15);
    const inner = prof(.3 + .062, .58).filter(v => v.y > 1.95);   // the strip runs over the shoulders and across the ceiling
    for (let k = 0; k < NRIB; k++) {
      const z = RIB0 - k * RSTEP;
      const r = add(ribGeo, mat.rib, arch, 'Rib' + (k + 1)); r.position.z = z;
      const curve = new THREE.CatmullRomCurve3(inner.map(v => new V3(v.x, v.y, z)));
      add(new THREE.TubeGeometry(curve, 64, .021, 8, false).scale(1, 1, 1), mat.stripHousing, arch, 'RibChannel' + (k + 1), false, false);
      const inner2 = prof(.3 + .084, .58).filter(v => v.y > 1.95), c2 = new THREE.CatmullRomCurve3(inner2.map(v => new V3(v.x, v.y, z)));
      add(new THREE.TubeGeometry(c2, 64, .0135, 8, false), mat.strip, arch, 'RibLight' + (k + 1), false, false);
    }
  }
  { // the far opening: soft daylight with a blurred garden beyond (unlit, gently brighter than white)
    const c = document.createElement('canvas'); c.width = 512; c.height = 512; const x = c.getContext('2d');
    const gr = x.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, '#fdfdfd'); gr.addColorStop(.66, '#fafafa'); gr.addColorStop(1, '#efefee'); x.fillStyle = gr; x.fillRect(0, 0, 512, 512);
    x.filter = 'blur(22px)';
    for (let k = 0; k < 10; k++) { const h = 96 + rnd() * 18, l = 76 + rnd() * 8; x.fillStyle = `hsla(${h},7%,${l}%,.4)`; x.beginPath(); x.ellipse(rnd() * 512, 400 + rnd() * 90, 40 + rnd() * 70, 30 + rnd() * 60, 0, 0, 7); x.fill(); }
    x.fillStyle = 'rgba(255,254,250,.75)'; x.fillRect(0, 0, 512, 300);
    x.filter = 'none';
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const p = prof(0); const s = new THREE.Shape(p); s.closePath();
    const g = new THREE.ShapeGeometry(s, 6); const pa = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < pa.count; i++) uv.setXY(i, (pa.getX(i) + W) / (2 * W), pa.getY(i) / 3.75);
    const m = new THREE.MeshBasicMaterial({ name: 'daylight_opening', map: t, color: new THREE.Color(1.22, 1.23, 1.24) });
    add(g.translate(0, 0, END), m, arch, 'FarOpening', false, false);

    // slim glazing mullions and one transom, so the light reads as a window onto a garden
    const hAt = (x) => { const ax = Math.abs(x); return ax <= W - 1.25 ? 3.75 : 2.05 + (W - ax) / 1.25 * 1.7; };
    const bars = [];
    for (const x of [-1.45, 1.45]) { const h = hAt(x) - .12; bars.push(new THREE.BoxGeometry(.028, h, .05).translate(x, h / 2, END + .04)); }
    bars.push(new THREE.BoxGeometry(2 * W - .3, .022, .05).translate(0, 2.9, END + .04));
    bars.push(new THREE.BoxGeometry(2 * W - .1, .06, .1).translate(0, .03, END + .05));
    add(mergeGeos(bars), new THREE.MeshStandardMaterial({ name: 'mullion', color: '#c4c7ca', metalness: .3, roughness: .5 }), arch, 'Mullions', false, false);
  }

  // ------------------------------------------------------------ foliage atlas (drawn once on canvases, colour + alpha kept separate)
  // cells (512 x 1024 each, base of the plant at the bottom of the cell):
  // 0 fern A, 1 fern B, 2 palm A, 3 vine A, 4/5 leaf sprays (half cells), 6 palm B, 7 vine B
  const S = MOB ? 1024 : 2048;
  const atlas = (() => {
    const cC = document.createElement('canvas'), cM = document.createElement('canvas'); cC.width = cC.height = cM.width = cM.height = S;
    const xc = cC.getContext('2d', { willReadFrequently: true }), xm = cM.getContext('2d', { willReadFrequently: true });
    xc.fillStyle = '#7d8676'; xc.fillRect(0, 0, S, S); xm.fillStyle = '#000'; xm.fillRect(0, 0, S, S);
    xc.scale(S / 2048, S / 2048); xm.scale(S / 2048, S / 2048);
    const hsl = (h, s, l) => `hsl(${h + 8},${s * .42}%,${Math.min(80, l * 1.12 + 6)}%)`;   // quiet sage, not lush green
    // a leaf polygon along a gently curved axis, width profile wf(s)
    function leaf(x, mask, p0, dir, len, wmax, wf, curl, c0, c1, rib) {
      const pts = [], N = 22, nrm = (d) => [-d[1], d[0]];
      const axis = [];
      for (let k = 0; k <= N; k++) { const s = k / N, a = curl * s * s; const d = [dir[0] * Math.cos(a) - dir[1] * Math.sin(a), dir[0] * Math.sin(a) + dir[1] * Math.cos(a)];
        const prev = axis[k - 1]; const p = prev ? [prev.p[0] + d[0] * len / N, prev.p[1] + d[1] * len / N] : [p0[0], p0[1]]; axis.push({ p, d }); }
      axis.forEach(({ p, d }, k) => { const w = wmax * wf(k / N), n = nrm(d); pts.push([p[0] + n[0] * w, p[1] + n[1] * w]); });
      for (let k = N; k >= 0; k--) { const { p, d } = axis[k], w = wmax * wf(k / N), n = nrm(d); pts.push([p[0] - n[0] * w, p[1] - n[1] * w]); }
      x.beginPath(); pts.forEach((p, k) => k ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath();
      if (mask) { x.fillStyle = '#fff'; x.fill(); return; }
      const e = axis[N].p, gr = x.createLinearGradient(p0[0], p0[1], e[0], e[1]); gr.addColorStop(0, c0); gr.addColorStop(1, c1); x.fillStyle = gr; x.fill();
      x.strokeStyle = 'rgba(20,30,10,.18)'; x.lineWidth = 1; x.stroke();          // a hint of a darker edge
      if (rib) { x.strokeStyle = rib; x.lineWidth = Math.max(1, wmax * .14); x.beginPath(); axis.forEach(({ p }, k) => k < N - 1 && (k ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.stroke(); }
    }
    function stemLine(x, mask, pts, w0, w1, col) { // a tapered stem
      for (let k = 0; k < pts.length - 1; k++) { x.strokeStyle = mask ? '#fff' : col; x.lineCap = 'round'; x.lineWidth = w0 + (w1 - w0) * k / (pts.length - 1); x.beginPath(); x.moveTo(...pts[k]); x.lineTo(...pts[k + 1]); x.stroke(); }
    }
    function fern(x, mask, ox, oy, v) {
      const cx = ox + 256, by = oy + 1012, H = 980, pairs = v ? 30 : 26, bend = v ? -1 : 1, hue = v ? 92 : 98;
      const rach = (t) => [cx + Math.sin(t * 2.4) * 16 * bend * t, by - t * H];
      for (const side of [-1, 1]) for (let j = 0; j < pairs; j++) {
        const t = .05 + .93 * j / (pairs - 1) + (side > 0 ? .012 : 0);
        const env = Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.04)), .7) * (1 - .3 * t);
        const len = (v ? 205 : 230) * env + 10, a = (1.22 - .45 * t), dir = [side * Math.sin(a), -Math.cos(a)];
        const nl = 7 + Math.floor(rnd() * 3), l0 = 24 + rnd() * 7, dl = rnd() * 6 - 3;
        leaf(x, mask, rach(t), dir, len, len * .13, (s) => Math.pow(Math.sin(Math.PI * (s * .94 + .03)), .6) * (.78 + .32 * Math.abs(Math.sin(s * Math.PI * nl))), -side * .25,
          hsl(hue + dl * 2, 34, l0 * .82), hsl(hue - 8 + dl, 40, l0 + 14), mask ? null : hsl(hue - 6, 30, l0 + 20));
      }
      const r = []; for (let k = 0; k <= 24; k++) r.push(rach(k / 24)); stemLine(x, mask, r, 9, 2.5, hsl(hue - 22, 30, 30));
    }
    function palm(x, mask, ox, oy, v) {
      const cx = ox + 256, by = oy + 1012, H = 985, n = v ? 40 : 34, hue = v ? 100 : 94, bend = v ? 1 : -1;
      const rach = (t) => [cx + Math.sin(t * 1.8) * 22 * bend * t, by - t * H];
      for (const side of [-1, 1]) for (let j = 0; j < n; j++) {
        const t = .04 + .95 * Math.pow(j / (n - 1), .92) + (side > 0 ? .008 : 0);
        const env = Math.pow(Math.sin(Math.PI * (.12 + .88 * t)), .45) * (1 - .35 * t);
        const len = 255 * env + 14, a = .78 - .3 * t + rr(-.05, .05), dir = [side * Math.sin(a), -Math.cos(a)];
        const l0 = 26 + rnd() * 8;
        leaf(x, mask, rach(t), dir, len, 7.5 + env * 6, (s) => Math.pow(Math.sin(Math.PI * Math.min(1, s * .98 + .02)), .5), -side * (.5 + rnd() * .3),
          hsl(hue + rr(-4, 4), 32, l0 * .85), hsl(hue - 10, 38, l0 + 15), mask ? null : hsl(hue - 8, 26, l0 + 24));
      }
      const r = []; for (let k = 0; k <= 24; k++) r.push(rach(k / 24)); stemLine(x, mask, r, 10, 3, hsl(hue - 20, 26, 34));
    }
    function vine(x, mask, ox, oy, v) {
      const hue = v ? 104 : 96;
      [[150, 1], [262, .86], [372, .95], [205, .7], [318, .62]].forEach(([sx, f], q) => {
        const top = oy + 1012 - 990 * f, pts = [];
        for (let k = 0; k <= 30; k++) { const t = k / 30; pts.push([ox + sx + Math.sin(t * 9 + q * 2) * 9, oy + 1012 - t * 990 * f]); }
        stemLine(x, mask, pts, 3, 1.5, hsl(hue - 18, 24, 32));
        let side = q % 2 ? 1 : -1;
        for (let y = oy + 1000; y > top + 10; y -= 34 + rnd() * 14) {
          const t = (oy + 1012 - y) / (990 * f), px = ox + sx + Math.sin(t * 9 + q * 2) * 9, a = .7 + rnd() * .5, sz = (v ? 40 : 46) * (1 - .45 * t) + rnd() * 8;
          const l0 = 24 + rnd() * 9;
          leaf(x, mask, [px, y], [side * Math.sin(a), -Math.cos(a)], sz, sz * .36, (s) => Math.pow(Math.sin(Math.PI * Math.min(1, s * .95 + .05)), .55) * (1 - .3 * s), side * .4,
            hsl(hue + rr(-5, 5), 34, l0), hsl(hue - 6, 40, l0 + 12), mask ? null : hsl(hue - 4, 28, l0 + 18));
          side = -side;
        }
      });
    }
    function spray(x, mask, ox, oy) { // a twig of small leaves for the tree canopy (512 x 512)
      const hue = 86 + rnd() * 8, cx = ox + 256, by = oy + 500;
      const twig = (p, d, len, depth) => {
        const e = [p[0] + d[0] * len, p[1] + d[1] * len]; stemLine(x, mask, [p, e], depth ? 3 : 5, 1.5, hsl(30, 18, 34));
        const n = depth ? 5 : 7;
        for (let k = 1; k <= n; k++) { const t = k / (n + .5), q = [p[0] + d[0] * len * t, p[1] + d[1] * len * t];
          for (const s of [-1, 1]) { const a = Math.atan2(d[0], -d[1]) + s * (.75 + rnd() * .35), sz = 56 + rnd() * 26, l0 = 30 + rnd() * 12;
            leaf(x, mask, q, [Math.sin(a), -Math.cos(a)], sz, sz * .27, (s2) => Math.pow(Math.sin(Math.PI * Math.min(1, s2 * .96 + .04)), .62), rr(-.3, .3), hsl(hue + rr(-6, 6), 36, l0), hsl(hue - 8 + rr(-4, 8), 42, l0 + 14), mask ? null : hsl(hue, 28, l0 + 18)); } }
        const tipA = Math.atan2(d[0], -d[1]); leaf(x, mask, e, [Math.sin(tipA), -Math.cos(tipA)], 60, 16, (s2) => Math.pow(Math.sin(Math.PI * Math.min(1, s2 * .96 + .04)), .62), 0, hsl(hue, 36, 32), hsl(hue - 8, 42, 46), null);
        if (!depth) { twig([p[0] + d[0] * len * .35, p[1] + d[1] * len * .35], [d[0] * .7 - .6, d[1] * .9], len * .55, 1); twig([p[0] + d[0] * len * .55, p[1] + d[1] * len * .55], [d[0] * .7 + .6, d[1] * .9], len * .5, 1); }
      };
      twig([cx, by], [rr(-.1, .1), -1], 400, 0);
    }
    for (const [ctx, mask] of [[xc, false], [xm, true]]) {
      seed = 77;
      fern(ctx, mask, 0, 0, 0); fern(ctx, mask, 512, 0, 1); palm(ctx, mask, 1024, 0, 0); vine(ctx, mask, 1536, 0, 0);
      spray(ctx, mask, 0, 1024); spray(ctx, mask, 0, 1536); palm(ctx, mask, 512, 1024, 1); vine(ctx, mask, 1024, 1024, 1);
    }
    const a = xc.getImageData(0, 0, S, S).data, m = xm.getImageData(0, 0, S, S).data, out = new Uint8Array(S * S * 4);
    for (let y = 0; y < S; y++) { const sr = y * S * 4, dr = (S - 1 - y) * S * 4; for (let i = 0; i < S * 4; i += 4) { out[dr + i] = a[sr + i]; out[dr + i + 1] = a[sr + i + 1]; out[dr + i + 2] = a[sr + i + 2]; out[dr + i + 3] = m[sr + i]; } }
    const t = new THREE.DataTexture(out, S, S, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false;
    t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true;
    return t;
  })();
  // cell -> uv rectangle [u0, v0, u1, v1] (v grows from the plant's base to its tip)
  const CELL = (c) => {
    const e = .003;
    if (c === 4) return [e, .25 + e, .25 - e, .5 - e];
    if (c === 5) return [e, e, .25 - e, .25 - e];
    const col = c % 4, row = c < 4 ? 0 : 1, u0 = col * .25, v0 = row ? 0 : .5;
    return [u0 + e, v0 + e, u0 + .25 - e, v0 + .5 - e];
  };

  // ------------------------------------------------------------ merged geometry builder
  function Acc() { return { pos: [], uv: [], sway: [], idx: [], n: 0 }; }
  function toGeo(A) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(A.pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(A.uv, 2));
    g.setAttribute('sway', new THREE.Float32BufferAttribute(A.sway, 1)); g.setIndex(A.idx); g.computeVertexNormals(); g.computeBoundingSphere(); return g;
  }
  const UP = new V3(0, 1, 0);
  // a leaf ribbon along a path: rows of [left, centre, right] with a slight V fold, mapped across a cell
  function ribbon(A, path, sides, width, cell, fold, swayK, crop = 1) {
    const [u0, v0, u1, v1] = CELL(cell), base = A.n, N = path.length - 1;
    for (let i = 0; i <= N; i++) {
      const c = path[i], sd = sides[i], d = (i < N ? path[i + 1].clone().sub(c) : c.clone().sub(path[i - 1])).normalize();
      const nrm = new V3().crossVectors(d, sd).normalize(), w = width / 2, v = v0 + (v1 - v0) * (i / N) * crop;
      const L = c.clone().addScaledVector(sd, -w), C = c.clone().addScaledVector(nrm, fold * width), R = c.clone().addScaledVector(sd, w);
      const sw = Math.pow(i / N, 1.4) * swayK;
      for (const [p, u] of [[L, u0], [C, (u0 + u1) / 2], [R, u1]]) { A.pos.push(p.x, p.y, p.z); A.uv.push(u, v); A.sway.push(sw); }
      A.n += 3;
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < 2; j++) {
      const a = base + i * 3 + j, b = a + 1, a2 = a + 3, b2 = b + 3;
      A.idx.push(a, a2, b, b, a2, b2);
    }
  }
  // an arching frond: starts at p, heading azim, rising at elev and drooping as it goes
  function frond(A, p, azim, elev, droop, len, width, cell, fold = .12, swayK = 1, roll = 0, segs = 10) {
    const h = new V3(Math.sin(azim), 0, Math.cos(azim)), sideH = new V3(Math.cos(azim), 0, -Math.sin(azim));
    const path = [p.clone()], sides = [];
    for (let i = 1; i <= segs; i++) { const s = (i - .5) / segs, th = elev - droop * Math.pow(s, 1.3); path.push(path[i - 1].clone().addScaledVector(h, Math.cos(th) * len / segs).addScaledVector(UP, Math.sin(th) * len / segs)); }
    for (let i = 0; i <= segs; i++) { const s = sideH.clone(); if (roll) { const d = (i < segs ? path[i + 1].clone().sub(path[i]) : path[i].clone().sub(path[i - 1])).normalize(); s.applyAxisAngle(d, roll * (i / segs)); } sides.push(s); }
    ribbon(A, path, sides, width, cell, fold, swayK);
  }
  // a tapered tube along a curve (stems, trunk, branches)
  function taper(curve, segs, radial, r0, r1) {
    const fr = curve.computeFrenetFrames(segs, false), pos = [], uv = [], idx = [];
    for (let i = 0; i <= segs; i++) { const t = i / segs, P = curve.getPointAt(t), r = r0 + (r1 - r0) * t;
      for (let j = 0; j <= radial; j++) { const a = j / radial * Math.PI * 2, n = fr.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(fr.binormals[i], Math.sin(a));
        pos.push(P.x + n.x * r, P.y + n.y * r, P.z + n.z * r); uv.push(j / radial, t); } }
    for (let i = 0; i < segs; i++) for (let j = 0; j < radial; j++) { const a = i * (radial + 1) + j, b = a + radial + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  function mergeGeos(list) { // simple merge of indexed geometries with position/normal/uv
    const pos = [], nor = [], uv = [], idx = []; let off = 0;
    list.forEach(g => { const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); uv.push(u.getX(i), u.getY(i)); }
      g.index.array.forEach(k => idx.push(k + off)); off += p.count; g.dispose(); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
  }

  // ------------------------------------------------------------ the planter: a low, rounded white arc behind the rack
  const PR = 2.45, PHW = .2, PH = .42, PA = 1.1;   // mid radius, half width, height, half angle
  const at = (a, r, y = 0) => new V3(BASE.x + Math.sin(a) * r, y, BASE.z + Math.cos(a) * r);
  function capsuleArc(rm, hw, a0, a1, n = 64) { // an arc band with rounded ends, in plan (x, -z mapped to shape y)
    const s = new THREE.Shape(), P = (a, r) => [Math.sin(a) * r, -Math.cos(a) * r];
    for (let k = 0; k <= n; k++) { const a = a0 + (a1 - a0) * k / n, q = P(a, rm + hw); k ? s.lineTo(...q) : s.moveTo(...q); }
    const e1 = P(a1, rm); for (let k = 1; k < 12; k++) { const t = k / 12 * Math.PI, dir = [Math.sin(a1), -Math.cos(a1)], tan = [Math.cos(a1), Math.sin(a1)]; s.lineTo(e1[0] + dir[0] * hw * Math.cos(t) + tan[0] * hw * Math.sin(t), e1[1] + dir[1] * hw * Math.cos(t) + tan[1] * hw * Math.sin(t)); }
    for (let k = n; k >= 0; k--) { const a = a0 + (a1 - a0) * k / n; s.lineTo(...P(a, rm - hw)); }
    const e0 = P(a0, rm); for (let k = 1; k < 12; k++) { const t = k / 12 * Math.PI, dir = [Math.sin(a0), -Math.cos(a0)], tan = [Math.cos(a0), Math.sin(a0)]; s.lineTo(e0[0] - dir[0] * hw * Math.cos(t) - tan[0] * hw * Math.sin(t), e0[1] - dir[1] * hw * Math.cos(t) - tan[1] * hw * Math.sin(t)); }
    s.closePath(); return s;
  }
  {
    const a0 = Math.PI - PA, a1 = Math.PI + PA;
    const shell = capsuleArc(PR, PHW, a0, a1); const hole = capsuleArc(PR, PHW - .045, a0 + .012, a1 - .012); shell.holes.push(new THREE.Path(hole.getPoints(4)));
    // shape y = -z, extrude along +z, then stand it up: rotateX(-90deg) maps (x, y, z) -> (x, z, -y)
    const g = new THREE.ExtrudeGeometry(shell, { depth: PH - .06, bevelEnabled: true, bevelThickness: .03, bevelSize: .02, bevelSegments: 4, curveSegments: 8 }).rotateX(-Math.PI / 2).translate(BASE.x, .03, BASE.z);
    add(g, mat.planter, plants, 'Planter', true, true);
    const sg = new THREE.ShapeGeometry(capsuleArc(PR, PHW - .05, a0 + .014, a1 - .014), 4).rotateX(-Math.PI / 2).translate(BASE.x, PH - .05, BASE.z);
    add(sg, mat.soil, plants, 'PlanterSoil', false, true);
  }
  // a small round white pot (for the tree and the hanging planters)
  function pot(r, h, lip = .03) {
    const P = [[0, 0], [r * .82, 0], [r * .9, .02], [r * .98, h * .5], [r, h - lip], [r - lip * .3, h], [r - lip, h - lip * .4], [r - lip, h * .4], [0, h * .4]].map(p => new V2(p[0], p[1]));
    return new THREE.LatheGeometry(P, 40);
  }

  // ------------------------------------------------------------ foliage
  const FA = Acc();   // everything leafy in one merged mesh
  const stems = [];   // palm stems, trunk and branches (merged into one bark mesh, one stem mesh)
  const barkGeos = [];
  const soilY = PH - .05;
  // fern clumps along the planter, thinned near the middle so the view into the hall stays open
  const nClump = MOB ? 6 : 10;
  for (let k = 0; k < nClump; k++) {
    const a = Math.PI - PA + .1 + (2 * PA - .2) * (k + rr(-.25, .25)) / (nClump - 1), c = at(a, PR + rr(-.05, .05), soilY);
    const mid = Math.abs(a - Math.PI) < .32, nf = (mid ? 6 : 9) + Math.floor(rnd() * 3), sc = mid ? .75 : rr(.85, 1.1);
    for (let f = 0; f < nf; f++) frond(FA, c.clone().add(new V3(rr(-.03, .03), 0, rr(-.03, .03))), rnd() * Math.PI * 2, rr(.95, 1.35), rr(1.5, 2.2), rr(.42, .66) * sc, rr(.2, .26) * sc, f % 3 === 2 ? 1 : 0, .1, 1, rr(-.3, .3));
  }
  // two small palms
  const palms = [[Math.PI - .72, .9]];
  palms.forEach(([a, sc]) => {
    const c = at(a, PR, soilY), ns = MOB ? 5 : 7;
    for (let s = 0; s < ns; s++) {
      const az = s / ns * Math.PI * 2 + rr(-.3, .3), hgt = rr(.35, .85) * sc, lean = rr(.06, .2);
      const top = c.clone().add(new V3(Math.sin(az) * lean, hgt, Math.cos(az) * lean));
      stems.push(taper(new THREE.CatmullRomCurve3([c.clone().add(new V3(rr(-.02, .02), 0, rr(-.02, .02))), c.clone().lerp(top, .5).add(new V3(0, .02, 0)), top]), 6, 5, .011, .006));
      frond(FA, top, az + rr(-.4, .4), rr(.55, .95), rr(1.6, 2.3), rr(.75, 1.05) * sc, rr(.5, .62) * sc, s % 2 ? 6 : 2, .16, 1.4, rr(-.4, .4), 12);
    }
  });
  // one slender tree at the back left, inside the hall, in its own round pot
  {
    const T = new V3(-2.1, 0, -7.0), pr = .42;
    add(pot(pr, .4).translate(T.x, 0, T.z), mat.planter, plants, 'TreePot', false, true);
    const trunk = new THREE.CatmullRomCurve3([[0, .3, 0], [.04, 1.0, .02], [-.03, 1.7, .05], [.05, 2.3, 0], [.02, 2.75, -.03]].map(p => new V3(T.x + p[0], p[1], T.z + p[2])));
    barkGeos.push(taper(trunk, 14, 8, .055, .02));
    const canopy = new V3(T.x, 2.6, T.z), ends = [];
    for (let b = 0; b < 6; b++) { const y = 1.75 + b * .17, az = b * 2.4 + rr(-.3, .3), o = trunk.getPointAt((y - .3) / 2.45);
      const e = new V3(o.x + Math.sin(az) * rr(.45, .7), y + rr(.3, .55), o.z + Math.cos(az) * rr(.4, .6)); ends.push(e);
      barkGeos.push(taper(new THREE.CatmullRomCurve3([o, o.clone().lerp(e, .5).add(new V3(0, .08, 0)), e]), 6, 5, .018, .006)); }
    const nCard = MOB ? 150 : 300;
    for (let k = 0; k < nCard; k++) {
      // leaves cluster around the branch ends and fill an ellipsoid crown
      const e = k % 3 ? ends[k % ends.length] : canopy;
      const u = rnd() * Math.PI * 2, v = Math.acos(rr(-1, 1)), r = Math.cbrt(rnd()) * (k % 3 ? .38 : .72);
      const p = new V3(e.x + Math.sin(v) * Math.cos(u) * r, e.y + Math.cos(v) * r * .65, e.z + Math.sin(v) * Math.sin(u) * r);
      const az = Math.atan2(p.x - T.x, p.z - T.z) + rr(-.8, .8);
      frond(FA, p, az, rr(-.2, .9), rr(.2, .6), rr(.19, .27), rr(.19, .26), k % 2 ? 4 : 5, .05, .7, rr(-.6, .6), 2);
    }
  }
  // hanging greenery from small white pots fixed to the hall's sloping shoulders
  const hangs = MOB ? [] : [[2.2, -10.75]];   // one, far back: a hint, not a jungle
  const shoulderY = (x) => { const ax = Math.abs(x); return ax >= W ? 2.05 : ax <= W - 1.25 ? 3.75 : 2.05 + (W - ax) / 1.25 * 1.7; };
  hangs.forEach(([hx, hz], q) => {
    const y = shoulderY(hx) - .32 - .05, P = new V3(hx * .97, y, hz);
    add(pot(.16, .2).translate(P.x, P.y, P.z), mat.planter, plants, 'HangingPot' + (q + 1), false, true);
    // a thin steel rod up to the shoulder
    barkGeos.push(taper(new THREE.CatmullRomCurve3([P.clone().add(new V3(0, .2, 0)), P.clone().add(new V3(0, .36, 0))]), 1, 5, .006, .006));
    const ns = MOB ? 12 : 22;
    for (let s = 0; s < ns; s++) {
      const az = s / ns * Math.PI * 2 + rr(-.2, .2), r0 = .13, len = rr(.7, 1.45) - (s % 4 === 0 ? .3 : 0);
      const start = P.clone().add(new V3(Math.sin(az) * r0, .19, Math.cos(az) * r0)), path = [start], sides = [], segs = 10;
      for (let i = 1; i <= segs; i++) { const t = i / segs; path.push(start.clone().add(new V3(Math.sin(az) * (.08 * Math.sin(t * 2.2) + .02 * t), -len * t, Math.cos(az) * (.08 * Math.sin(t * 2.2) + .02 * t)))); }
      const face = az + rr(-.6, .6); for (let i = 0; i <= segs; i++) sides.push(new V3(Math.cos(face), 0, -Math.sin(face)));
      ribbon(FA, path, sides, rr(.15, .2), s % 2 ? 7 : 3, .04, 1.6);
    }
    // a few short trailing fronds over the pot's rim
    for (let f = 0; f < 6; f++) frond(FA, P.clone().add(new V3(0, .2, 0)), f / 6 * Math.PI * 2, rr(.2, .6), rr(1.6, 2.4), rr(.3, .45), .16, 3, .05, 1.2);
  });

  const leafMat = new THREE.MeshPhysicalMaterial({ name: 'foliage', map: atlas, alphaTest: .42, side: THREE.DoubleSide, roughness: .58, sheen: .3, sheenRoughness: .6, sheenColor: new THREE.Color('#d3dccb'), specularIntensity: .4 });
  if (!MOB) leafMat.alphaToCoverage = true;
  leafMat.onBeforeCompile = (sh) => { // a slow breeze: tips move a centimetre or so
    sh.uniforms.uTime = U.uTime;
    sh.vertexShader = 'attribute float sway;\nuniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float wph = uTime * .7 + position.x * 1.9 + position.z * 1.3 + position.y * .8;
      transformed += vec3(sin(wph), sin(wph * 1.37) * .35, cos(wph * .83)) * .011 * sway;`);
  };
  leafMat.customProgramCacheKey = () => 'lab-foliage';
  const foliage = add(toGeo(FA), leafMat, plants, 'Foliage', true, true);
  const stemMesh = stems.length ? add(mergeGeos(stems), mat.stem, plants, 'PalmStems', true, true) : null;
  add(mergeGeos(barkGeos), mat.bark, plants, 'TreeAndRods', true, true);

  // ------------------------------------------------------------ the floor: pale polished concrete, fine precise seams, two graphite inlays, soft daylight
  Object.assign(U, { uMouth: { value: MOUTH }, uHalfW: { value: W }, uRib0: { value: RIB0 }, uRibStep: { value: RSTEP }, uEnd: { value: END } });
  const floorMat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `
      uniform sampler2D tShadow; uniform float uTime; uniform vec4 uRip[4]; uniform vec3 uBg; uniform vec3 uGlow;
      uniform float uMouth, uHalfW, uRib0, uRibStep, uEnd; varying vec3 vW;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
      float aline(float d, float w){ float fw = fwidth(d); return 1. - smoothstep(w - fw, w + fw, abs(d)); }
      void main(){
        vec2 p = vW.xz; vec3 V = normalize(cameraPosition - vW); float dc = length(cameraPosition - vW);
        bool inHall = p.y < uMouth && abs(p.x) < uHalfW;
        // polished concrete: a pale neutral base, a slow cloudy mottle, trowel-scale variation and a fine aggregate speckle
        float m = noise(p * .32) * .55 + noise(p * 1.4 + 7.) * .3 + noise(p * 6.) * .15;
        float sp = smoothstep(.82, .97, noise(p * 140.)) * (1. - smoothstep(4., 9., dc));
        vec3 col = uBg * (.875 + (m - .5) * .085 - sp * .045) * vec3(.997, 1., 1.003);
        // large tile seams, 1.2 m, very faint and fading with distance
        vec2 tq = p / 1.2; vec2 sd = (.5 - abs(fract(tq) - .5)) * 1.2;
        float aa = clamp(1. - max(fwidth(tq.x), fwidth(tq.y)) * 9., 0., 1.);
        float seam = max(aline(sd.x, .0018), aline(sd.y, .0018)) * aa;
        col *= 1. - .3 * seam;
        // two thin dark inlays running away from you, into the hall
        float inl = max(aline(p.x - 1.95, .007), aline(p.x + 1.95, .007)) * (1. - smoothstep(5., 9., p.y));
        col = mix(col, vec3(.13, .135, .14), inl * .85);
        // the light pool under the arm
        float d = length(p - vec2(0., -.9));
        col += vec3(1.) * .1 * exp(-d * d * .35);
        // skylight: soft diagonal slats of warm daylight in two broad patches
        vec2 dir = normalize(vec2(.82, .57)); float s = dot(p, dir) / .62;
        float slat = smoothstep(.1, .55, abs(fract(s) - .5) * 2.);
        float pn = noise(p * .7 + 3.) * .5 + .5;
        float pch = exp(-pow(length((p - vec2(1.9, .6)) * vec2(.55, .8)), 2.) * .9) + .7 * exp(-pow(length((p - vec2(-2.8, 1.8)) * vec2(.6, .9)), 2.) * .9);
        col += vec3(1., .99, .975) * .26 * slat * pch * pn;
        // inside the hall: bands of daylight between the ribs, the walls' soft occlusion and a sheen down the middle
        if (inHall) {
          float q = (p.y - uRib0 + .38 * p.x) / uRibStep;
          float band = smoothstep(.12, .4, abs(fract(q) - .5) * 2.) * (1. - smoothstep(uHalfW - 1.1, uHalfW - .1, abs(p.x)));
          col += vec3(1., .995, .985) * .3 * band * (1. - smoothstep(uMouth - .8, uMouth, p.y));
          col *= 1. - .09 * smoothstep(uHalfW - 1.2, uHalfW, abs(p.x));
          col += vec3(1.) * .06 * exp(-p.x * p.x * .9) * (1. - smoothstep(uEnd + 1., uMouth - 1., p.y));
        }
        // contact shade where the floor meets the front wall
        col *= 1. - .07 * exp(-pow((p.y - uMouth) * 5., 2.)) * step(uHalfW, abs(p.x));
        // shadows baked in Blender
        vec2 suv = vec2((vW.x + 3.) / 6., 1. - (vW.z + 3.72) / 6.);
        if (suv.x > 0. && suv.x < 1. && suv.y > 0. && suv.y < 1.) col *= mix(1., texture2D(tShadow, suv).r, .95);
        // polish: a faint glossy sheen at grazing angles and soft reflections of the hall's light strips
        float fr = pow(1. - clamp(V.y, 0., 1.), 4.);
        col += vec3(.99, 1., 1.01) * .09 * fr;
        if (p.y < uMouth + 1.5) {
          float hS = 2.25, k = cameraPosition.y / (cameraPosition.y + hS);
          float xr1 = cameraPosition.x + (uHalfW - .25 - cameraPosition.x) * k, xr2 = cameraPosition.x + (-uHalfW + .25 - cameraPosition.x) * k;
          float refl = exp(-pow((p.x - xr1) * 7., 2.)) + exp(-pow((p.x - xr2) * 7., 2.));
          col += vec3(1.) * .1 * refl * fr * (1. - smoothstep(uMouth - .5, uMouth + 1.5, p.y));
        }
        // ripples when a tile is set down or picked up
        float ring = 0.;
        for (int i=0;i<4;i++){ float t = uTime - uRip[i].z; if (t>0. && t<3.){ float rd = length(p - uRip[i].xy); ring += exp(-pow((rd - t*1.1)*9., 2.)) * (1.-t/3.) * uRip[i].w; } }
        col += vec3(1.,.6,.34) * ring * (seam * .8 + .1) * .3;
        // warm glow that follows the gripper
        float gl = exp(-pow(length(p - uGlow.xy), 2.) * 6.) * uGlow.z;
        col += vec3(1.,.66,.42) * gl * .025;
        // far away, settle into the page colour
        col = mix(col, uBg, smoothstep(16., 30., dc));
        gl_FragColor = vec4(col, 1.);
        #include <colorspace_fragment>
      }`,
  });
  floorMat.toneMapped = false;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), floorMat); floor.name = 'Floor'; scene.add(floor);

  // ------------------------------------------------------------ a soft warm light from the far opening (desktop only), no shadows
  const lights = [];
  if (!MOB) { const l = new THREE.PointLight('#f8f9fa', 1.8, 8, 1.6); l.position.set(0, 2.6, END + 2.2); arch.add(l); lights.push(l); }

  let tris = 0; [arch, plants].forEach(gp => gp.traverse(o => { if (o.isMesh) tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; }));
  const stats = { foliageTris: foliage.geometry.index.count / 3, worldTris: Math.round(tris), meshes: (() => { let n = 0; [arch, plants].forEach(gp => gp.traverse(o => { if (o.isMesh) n++; })); return n; })() };

  if (typeof window !== 'undefined') window.__labWorld = stats;   // for debugging: triangle and mesh counts
  return { floor, floorU: U, objects: [arch, plants], arch, plants, foliage, stats, dims: { MOUTH, W, END }, update(t) { if (U.uTime) U.uTime.value = t; } };
}
