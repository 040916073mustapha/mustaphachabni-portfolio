/* The watch: a 24-hour watch modelled in code with three.js.
   site.js decides where it is, how it turns, which hours are taken and how far it opens. */
import * as T from './three.module.min.js';

const TAU = Math.PI * 2, GREEN = 0x2fbf9f, FIRST = 8;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const at = (deg, r) => [Math.sin(deg * Math.PI / 180) * r, Math.cos(deg * Math.PI / 180) * r];

export async function createWatch(canvas, art) {
  const gl = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.12;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(24, 1, .1, 200);

  /* a photo studio: a dark room and a few soft boxes, seen only in the metal */
  const studio = new T.Scene(); studio.background = new T.Color(0x050506);
  const box = (w, h, x, y, z, v) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(v, v, v), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); studio.add(m); };
  box(7, 2.4, 0, 8, 4, 9); box(1.3, 9, -8, 1, 3, 7); box(1, 8, 8, 0, 4, 5); box(5, 1, 2, -8, 3, 2.2); box(3, 3, -3, 4, 9, 1.6); box(8, 1, 0, 2, -9, 4); box(.5, 7, 4.5, 1, 9, 3); box(14, 5, 0, 5.5, 11, 1.1); box(1.6, 12, -5.5, 0, 9, 3.4); box(9, .5, 0, -5, 9, 2.4);
  const pm = new T.PMREMGenerator(gl); scene.environment = pm.fromScene(studio, .025).texture; pm.dispose();
  const key = new T.DirectionalLight(0xffffff, 1.5); key.position.set(-3, 5, 7); scene.add(key);
  const glow = new T.PointLight(GREEN, 0, 14, 1.6); glow.position.set(1.5, -1, 2.6); scene.add(glow);

  const std = (color, rough, metal = 1, o = {}) => new T.MeshStandardMaterial({ color, roughness: rough, metalness: metal, side: T.DoubleSide, ...o });
  const polished = std(0xe6e8ea, .09), brushed = std(0xc3c6ca, .3), dark = std(0x26282b, .42), leather = std(0x0c0c0d, .72, .05), green = std(GREEN, .24, .85), jewel = std(0x1fd3ab, .08, .3, { emissive: 0x0a5a48 });

  /* geometry helpers. The watch faces +z, noon side up */
  const mesh = (g, m, parent, z = 0) => { const o = new T.Mesh(g, m); o.position.z = z; parent.add(o); return o; };
  const turned = (pts, m, parent, z = 0, n = 128) => {            // a lathe with crisp edges
    const g = new T.Group(); g.position.z = z; parent.add(g);
    for (let i = 1; i < pts.length; i++) { const l = new T.LatheGeometry([new T.Vector2(...pts[i - 1]), new T.Vector2(...pts[i])], n); l.rotateX(Math.PI / 2); const o = new T.Mesh(l, m); g.add(o); }
    return g;
  };
  const cut = (shape, depth, bevel = .012, seg = 24) => new T.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: seg });
  const gearShape = (r, n, tooth, spokes = 5) => {
    const s = new T.Shape();
    for (let i = 0; i < n; i++) { const a = i / n * TAU, w = TAU / n; [[r - tooth, 0], [r - tooth, .28], [r, .42], [r, .66], [r - tooth, .82]].forEach(([q, f], j) => { const x = Math.cos(a + w * f) * q, y = Math.sin(a + w * f) * q; i || j ? s.lineTo(x, y) : s.moveTo(x, y); }); }
    s.closePath();
    const ro = (r - tooth) * .82, ri = (r - tooth) * .3, gap = .12;
    if (spokes) for (let k = 0; k < spokes; k++) { const a = k / spokes * TAU + gap, b = (k + 1) / spokes * TAU - gap, h = new T.Path(); h.absarc(0, 0, ro, a, b, false); h.absarc(0, 0, ri, b - gap * .9, a + gap * .9, true); h.closePath(); s.holes.push(h); }
    return s;
  };

  const watch = new T.Group(); scene.add(watch);
  const L = {}; for (const k of ['back', 'case', 'plate', 'train', 'dial', 'hands', 'top']) { L[k] = new T.Group(); watch.add(L[k]); }
  const OPEN = { back: -4.1, case: -3.0, plate: -1.9, train: -.8, dial: 1.15, hands: 1.9, top: 2.8 };

  /* case, lugs, crown, strap */
  turned([[1.64, -.26], [1.88, -.26], [2.0, -.18], [2.06, -.02], [2.04, .1], [1.97, .17], [1.64, .17], [1.64, -.26]], brushed, L.case);
  const side = new T.Shape(); side.moveTo(1.6, .13); side.bezierCurveTo(2.05, .13, 2.34, .0, 2.46, -.36); side.lineTo(2.28, -.42); side.bezierCurveTo(2.2, -.26, 2.0, -.25, 1.6, -.24); side.closePath();
  for (const up of [1, -1]) for (const lr of [1, -1]) {
    const g = cut(side, .2, .035); g.translate(0, 0, -.1); const m = mesh(g, polished, new T.Group());
    // profile (y, z) extruded along x
    m.geometry.applyMatrix4(new T.Matrix4().set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1));
    m.scale.y = up; m.position.x = lr * .93; m.material = polished.clone(); m.material.side = T.DoubleSide; L.case.add(m);
  }
  const spine = new T.CubicBezierCurve(new T.Vector2(1.9, -.16), new T.Vector2(3.0, -.2), new T.Vector2(4.0, -1.2), new T.Vector2(4.1, -4.6)), up3 = new T.Matrix4().set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1);
  const edge = (d, n = 40) => Array.from({ length: n + 1 }, (_, i) => { const p = spine.getPointAt(i / n), t = spine.getTangentAt(i / n); return new T.Vector2(p.x - t.y * d, p.y + t.x * d); });
  const strap = new T.Shape([...edge(.1), ...edge(-.1).reverse()]), strapM = std(0x131314, .62, .1, { transparent: true, side: T.DoubleSide }), threadM = std(0x8d8d88, .8, 0, { transparent: true });
  for (const up of [1, -1]) {
    const g = cut(strap, 1.46, .035, 40); g.translate(0, 0, -.73); g.applyMatrix4(up3); const m = mesh(g, strapM, L.case); m.scale.y = up;
    const N = 34, th = new T.InstancedMesh(new T.BoxGeometry(.018, .075, .012), threadM, N * 2), o = new T.Object3D();
    for (let i = 0; i < N * 2; i++) { const u = .11 + (i % N) / N * .85, p = spine.getPointAt(u), t = spine.getTangentAt(u); o.position.set(i < N ? -.63 : .63, up * (p.x - t.y * .138), p.y + t.x * .138); o.rotation.x = up * Math.atan2(t.y, t.x); o.updateMatrix(); th.setMatrixAt(i, o.matrix); }
    L.case.add(th);
  }
  const crown = mesh(cut(gearShape(.21, 30, .02, 0), .24, .012), polished, L.case); crown.rotation.y = Math.PI / 2; crown.position.set(2.1, 0, -.04);
  for (const a of [58, 122]) { const g = new T.CylinderGeometry(.1, .1, .3, 32), m = mesh(g, polished, L.case, -.04), [x, y] = at(a, 2.16); m.position.x = x; m.position.y = y; m.rotation.z = -a * Math.PI / 180; const s = mesh(new T.CylinderGeometry(.055, .055, .3, 24), brushed, L.case, -.04), [p, q] = at(a, 2.02); s.position.x = p; s.position.y = q; s.rotation.z = m.rotation.z; }

  /* bezel and glass */
  turned([[1.6, .1], [1.62, .31]], dark, L.top); turned([[1.62, .31], [1.66, .335]], polished, L.top);
  { const pts = []; for (let i = 0; i <= 18; i++) { const a = i / 18 * Math.PI / 2; pts.push(new T.Vector2(1.66 + Math.sin(a) * .31, .335 - (1 - Math.cos(a)) * .17)); } const g = new T.LatheGeometry(pts, 160); g.rotateX(Math.PI / 2); mesh(g, polished, L.top); }
  const glass = new T.Mesh(new T.SphereGeometry(6, 64, 16, 0, TAU, 0, Math.asin(1.63 / 6)), new T.MeshStandardMaterial({ color: 0x000000, roughness: .02, metalness: 0, transparent: true, blending: T.AdditiveBlending, envMapIntensity: .2, depthWrite: false }));
  glass.rotation.x = Math.PI / 2; glass.position.z = -5.62 + .1 + .1; L.top.add(glass);

  /* dial: black with the wolf, then white with Maison RC */
  const S = 2048, paint = (white) => {
    const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), k = S / 3.3, ink = white ? '#141414' : '#f3f3f1', soft = white ? 'rgba(0,0,0,' : 'rgba(255,255,255,';
    g.translate(S / 2, S / 2); g.fillStyle = white ? '#fbfbf9' : '#0b0b0c'; g.fillRect(-S / 2, -S / 2, S, S);
    const sun = g.createConicGradient(0, 0, 0); for (let i = 0; i <= 16; i++) sun.addColorStop(i / 16, soft + (i % 2 ? (white ? .05 : .1) : 0) + ')'); g.fillStyle = sun; g.fillRect(-S / 2, -S / 2, S, S);
    const line = (a, r0, r1, w, col) => { const [x, y] = at(a, r0 * k), [p, q] = at(a, r1 * k); g.strokeStyle = col; g.lineWidth = w * k; g.beginPath(); g.moveTo(x, -y); g.lineTo(p, -q); g.stroke(); };
    for (let i = 0; i < 288; i++) line(i * 1.25, 1.52, i % 12 ? (i % 3 ? 1.55 : 1.56) : 1.575, i % 12 ? .004 : .009, soft + (i % 12 ? .5 : .95) + ')');
    g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let h = 0; h < 24; h++) { const [x, y] = at(h * 15, 1.425 * k); g.font = `${h % 6 ? 480 : 700} ${.098 * k}px Archivo, sans-serif`; g.globalAlpha = h % 2 ? .62 : 1; g.fillText(h || 24, x, -y); } g.globalAlpha = 1;
    for (const [cx, cy, n] of [[.56, 0, 12], [-.56, 0, 8], [0, -.56, 24]]) {
      g.save(); g.translate(cx * k, -cy * k); g.fillStyle = white ? '#eeeeea' : '#050506'; g.beginPath(); g.arc(0, 0, .3 * k, 0, TAU); g.fill();
      for (let r = .06; r < .3; r += .012) { g.strokeStyle = soft + '.07)'; g.lineWidth = .003 * k; g.beginPath(); g.arc(0, 0, r * k, 0, TAU); g.stroke(); }
      for (let i = 0; i < n * 2; i++) line(i * 180 / n, i % 2 ? .265 : .245, .285, i % 2 ? .004 : .008, soft + '.8)'); g.restore();
    }
    const im = white ? art.maison : art.wolf;
    if (im) { const w = (white ? .98 : .36) * k, h = w * (im.naturalHeight || im.height) / (im.naturalWidth || im.width); g.drawImage(im, -w / 2, -(white ? .56 : .61) * k - h / 2, w, h); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = gl.capabilities.getMaxAnisotropy(); return t;
  };
  const maps = [paint(false), paint(true)];
  const face = std(0xffffff, .5, .25, { map: maps[0], envMapIntensity: .55 });
  const disc = new T.CircleGeometry(1.6, 128), uv = disc.attributes.uv; for (let i = 0; i < uv.count; i++) { uv.setXY(i, .5 + disc.attributes.position.getX(i) / 3.3, .5 + disc.attributes.position.getY(i) / 3.3); }
  mesh(disc, face, L.dial, .06); turned([[1.6, .06], [1.6, .03]], polished, L.dial);
  mesh(new T.CircleGeometry(1.6, 96).rotateY(Math.PI), brushed, L.dial, .03);
  const hours = [];
  for (let k = 0; k < 24; k++) {
    const a = (FIRST + k + .5) * 15, s = new T.Shape(), w0 = .048, w1 = .08; s.moveTo(-w0, .93); s.lineTo(w0, .93); s.lineTo(w1, 1.3); s.lineTo(-w1, 1.3); s.closePath();
    const m = mesh(cut(s, .026, .012, 1), std(0x35373a, .26, .9), L.dial, .07); m.rotation.z = -a * Math.PI / 180; hours.push(m);
  }
  const small = [[.56, 0], [-.56, 0], [0, -.56]].map(([x, y]) => {
    const r = turned([[.3, .062], [.306, .085], [.325, .085], [.33, .062]], polished, L.dial); r.position.x = x; r.position.y = y;
    const s = new T.Shape(); s.moveTo(-.012, -.07); s.lineTo(.012, -.07); s.lineTo(.004, .23); s.lineTo(-.004, .23); s.closePath();
    const h = mesh(cut(s, .008, .003, 1), polished, L.dial, .09); h.position.x = x; h.position.y = y; mesh(new T.CylinderGeometry(.024, .024, .03, 24).rotateX(Math.PI / 2), polished, h, .01); return h;
  });

  /* hands */
  const sword = (l, w, tail) => { const s = new T.Shape(); s.moveTo(-w * .4, -tail); s.lineTo(w * .4, -tail); s.lineTo(w * .55, l * .2); s.lineTo(w, l * .72); s.lineTo(0, l); s.lineTo(-w, l * .72); s.lineTo(-w * .55, l * .2); s.closePath(); return s; };
  const handM = std(0xf4f5f5, .32, .25), hh = mesh(cut(sword(.9, .062, .2), .02, .012, 1), handM, L.hands, .13), mh = mesh(cut(sword(1.36, .042, .26), .018, .01, 1), handM, L.hands, .175);
  const sec = new T.Shape(); sec.moveTo(-.007, -.42); sec.lineTo(.007, -.42); sec.lineTo(.004, 1.5); sec.lineTo(-.004, 1.5); sec.closePath();
  const secM = std(GREEN, .3, .4, { emissive: GREEN, emissiveIntensity: .35 }), sh = mesh(cut(sec, .008, .004, 1), secM, L.hands, .215); mesh(new T.CylinderGeometry(.045, .045, .02, 32).rotateX(Math.PI / 2), secM, sh, .005).position.y = -.34;
  mesh(new T.CylinderGeometry(.075, .085, .15, 48).rotateX(Math.PI / 2), polished, L.hands, .165);

  /* movement: striped plate, bridges, a train of wheels. The three green ones are the three jobs */
  const stripes = document.createElement('canvas'); stripes.width = stripes.height = 1024; { const g = stripes.getContext('2d'); for (let i = 0; i < 16; i++) { const q = g.createLinearGradient(i * 64, 0, i * 64 + 64, 0); q.addColorStop(0, '#6f7276'); q.addColorStop(.5, '#d6d8db'); q.addColorStop(1, '#85888c'); g.fillStyle = q; g.fillRect(i * 64, 0, 64, 1024); } }
  const st = new T.CanvasTexture(stripes); st.colorSpace = T.SRGBColorSpace; st.wrapS = st.wrapT = T.RepeatWrapping; st.repeat.set(.32, .32); st.rotation = .6;
  const geneva = std(0xffffff, .3, 1, { map: st });
  const plate = new T.Shape(); plate.absarc(0, 0, 1.52, 0, TAU); for (const [x, y, r] of [[-.72, .62, .34], [.95, -.5, .24], [.35, .98, .16]]) { const h = new T.Path(); h.absarc(x, y, r, 0, TAU); plate.holes.push(h); }
  mesh(cut(plate, .07, .015, 64), geneva, L.plate, -.2);
  const bridge = new T.Shape(); bridge.absarc(0, 0, 1.42, -.5, 1.25, false); bridge.bezierCurveTo(.2, .7, .1, .2, .5, -.1); bridge.closePath(); mesh(cut(bridge, .035, .012, 48), geneva, L.plate, -.115);
  const screw = (x, y, z, p) => { mesh(new T.CylinderGeometry(.055, .055, .03, 32).rotateX(Math.PI / 2), polished, p, z).position.set(x, y, z); const s = mesh(new T.BoxGeometry(.1, .014, .012), dark, p, z + .015); s.position.x = x; s.position.y = y; s.rotation.z = x * 3; };
  for (const [x, y] of [[1.2, .35], [.55, 1.12], [1.02, -.32], [-1.25, -.4], [-.3, -1.3], [-1.1, .95]]) screw(x, y, -.05, L.plate);
  const wheel = (r, n, x, y, z, m, dir, sp = 5) => { const g = new T.Group(); g.position.set(x, y, z); L.train.add(g); mesh(cut(gearShape(r, n, Math.min(.05, r * .12), sp), .03, .006, 10), m, g); mesh(new T.CylinderGeometry(.07, .07, .09, 24).rotateX(Math.PI / 2), polished, g, .02); mesh(new T.CylinderGeometry(.038, .038, .1, 20).rotateX(Math.PI / 2), jewel, g, .022); g.userData.v = dir / r; return g; };
  const jobs = [wheel(.52, 48, -.78, .72, -.02, green, 1), wheel(.62, 58, .1, .02, -.06, green, -1), wheel(.44, 40, .88, -.72, -.02, green, 1)];
  const wheels = [...jobs, wheel(.36, 32, .8, .55, -.02, brushed, 1, 4), wheel(.3, 26, -.62, -.42, -.02, polished, 1, 4), wheel(.4, 36, -.5, -1.0, -.05, brushed, -1), wheel(.24, 22, .28, 1.02, -.05, polished, -1, 4), wheel(.24, 22, .2, -.98, -.02, polished, 1, 4), wheel(.26, 24, -1.2, .05, -.06, brushed, -1, 4)];

  /* back, engraved */
  const ec = document.createElement('canvas'); ec.width = ec.height = 1024; { const g = ec.getContext('2d'); g.fillStyle = '#c3c6ca'; g.fillRect(0, 0, 1024, 1024); g.translate(512, 512); g.fillStyle = '#2b2d30'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '600 50px Archivo, sans-serif'; const t = 'MUSTAPHA CHABNI   TLEMCEN   24 H   '; for (let i = 0; i < t.length; i++) { g.save(); g.rotate(i / t.length * TAU); g.fillText(t[i], 0, -430); g.restore(); } }
  const et = new T.CanvasTexture(ec); et.colorSpace = T.SRGBColorSpace;
  const bk = mesh(new T.CircleGeometry(1.72, 96), std(0xffffff, .28, 1, { map: et }), L.back, -.3); bk.rotation.y = Math.PI;
  turned([[1.72, -.3], [1.78, -.27], [1.78, -.22], [.0, -.22]], polished, L.back);

  /* soft shadow for the white scene */
  const sc = document.createElement('canvas'); sc.width = sc.height = 256; { const g = sc.getContext('2d'), q = g.createRadialGradient(128, 128, 20, 128, 128, 128); q.addColorStop(0, 'rgba(0,0,0,.55)'); q.addColorStop(.55, 'rgba(0,0,0,.2)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 256, 256); }
  const shadow = new T.Mesh(new T.PlaneGeometry(8, 8), new T.MeshBasicMaterial({ map: new T.CanvasTexture(sc), transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); shadow.renderOrder = -1; scene.add(shadow);

  let W = 1, H = 1, unit = 1; const D = 22, v = new T.Vector3();
  const off = new T.Color(0x303236), on = new T.Color(0xf4f4f2), freeC = new T.Color(GREEN), ink = new T.Color(0x1a1a1a), tmp = new T.Color();
  return {
    size(w, h, dpr) { W = w; H = h; gl.setPixelRatio(dpr); gl.setSize(w, h, false); cam.aspect = w / h; cam.position.z = D; cam.updateProjectionMatrix(); unit = 2 * D * Math.tan(cam.fov * Math.PI / 360) / h; },
    /* s: x,y,r in pixels, rx,ry,rz, open 0..1, fill/free 0..24, day (24h hand, hours), sec (turns), run (wheel turns), white, tint */
    draw(s) {
      const k = s.r * unit / 2.06; watch.scale.setScalar(k); watch.position.set((s.x - W / 2) * unit, (H / 2 - s.y) * unit, 0); watch.rotation.set(s.rx, s.ry, s.rz);
      for (const n in L) L[n].position.z = OPEN[n] * s.open;
      strapM.opacity = threadM.opacity = clamp(1 - s.open * 1.6); strapM.visible = threadM.visible = strapM.opacity > .01; scene.environmentIntensity = 1 + s.open * 1.3;
      const wasWhite = s.white > .5; if (face.map !== maps[+wasWhite]) { face.map = maps[+wasWhite]; face.envMapIntensity = wasWhite ? .9 : .55; glass.material.envMapIntensity = wasWhite ? .1 : .2; handM.color.set(wasWhite ? 0x1a1b1c : 0xf1f2f3); }
      hours.forEach((m, i) => {
        const f = clamp(s.fill - i), q = clamp(s.free - i), M = m.material;
        if (wasWhite) { M.color.copy(ink); M.emissive.set(0); return; }
        tmp.copy(off).lerp(on, f).lerp(freeC, q); M.color.copy(tmp); M.emissive.copy(tmp).multiplyScalar(f * lerp(.75, .5, q)); m.position.z = .07 + .02 * f * (1 - q);
      });
      hh.rotation.z = -s.day / 24 * TAU; mh.rotation.z = -(s.day % 1) * TAU; sh.rotation.z = -s.sec * TAU;
      small.forEach((h, i) => { h.rotation.z = -(s.run * [1, .5, .25][i] + s.day / [6, 12, 24][i]) * TAU; });
      wheels.forEach(w => { w.rotation.z = w.userData.v * s.run * 1.6; });
      glow.intensity = s.tint * (4 + 30 * s.open) * k; shadow.material.opacity = s.white * .5; shadow.scale.setScalar(k); shadow.position.set(watch.position.x + .25 * k, watch.position.y - .35 * k, -3 * k);
      gl.render(scene, cam);
    },
    jobs() { watch.updateMatrixWorld(true); return jobs.map(j => { j.getWorldPosition(v).project(cam); return [(v.x + 1) * W / 2, (1 - v.y) * H / 2]; }); }
  };
}
