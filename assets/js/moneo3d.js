/* Moneo : logo 3D et vignettes de cours (Three.js chargé à la demande depuis unpkg).
   Repris du fichier de maquettes. Si le chargement échoue, les pages affichent un repli SVG. */
window.Moneo3D = (function () {
  'use strict';
  let T;
  const load = async () => T || (T = await import('https://unpkg.com/three@0.160.0/build/three.module.js'));
  const C = { ink: 0x171717, ivory: 0xF7F6F2, green: 0x1F6E52 };

  function rrShape(w, h, r) {
    const s = new T.Shape(), x = -w / 2, y = -h / 2;
    r = Math.min(r, w / 2, h / 2);
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    return s;
  }
  function rbox(w, h, d, b = 0.06) {
    b = Math.min(b, w / 2.2, h / 2.2, d / 2.2);
    const g = new T.ExtrudeGeometry(rrShape(w - 2 * b, h - 2 * b, b * 0.6), { depth: Math.max(0.001, d - 2 * b), bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 5, curveSegments: 8 });
    g.translate(0, 0, -(d - 2 * b) / 2);
    return g;
  }
  const mat = (c, r = 0.38) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: 0.05 });
  function mesh(g, m, x = 0, y = 0, z = 0) { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; return o; }
  function candle(x, top, bodyH, color, w = 0.55, wick = 0.3) {
    const g = new T.Group(), m = mat(color, 0.32);
    g.add(mesh(rbox(w, bodyH, w, 0.07), m, x, top - wick - bodyH / 2, 0));
    const wg = new T.CylinderGeometry(0.035, 0.035, wick + 0.06, 16);
    g.add(mesh(wg, m, x, top - (wick + 0.06) / 2, 0));
    g.add(mesh(wg, m, x, top - wick - bodyH - wick / 2 + 0.03, 0));
    return g;
  }
  function logoGroup(outer) {
    const g = new T.Group(), dx = 0.775;
    g.add(candle(-dx, 1.5, 2.4, outer)); g.add(candle(0, 1.0, 1.4, C.green)); g.add(candle(dx, 1.5, 2.4, outer));
    return g;
  }
  function pie(a0, a1, color) {
    const s = new T.Shape(); s.moveTo(0, 0); s.absarc(0, 0, 1, a0, a1, false); s.lineTo(0, 0);
    const g = new T.ExtrudeGeometry(s, { depth: 0.26, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 4, curveSegments: 48 });
    const m = mesh(g, mat(color)); m.rotation.x = -Math.PI / 2;
    return { m, am: (a0 + a1) / 2 };
  }
  const BUILD = {
    bases() { const g = new T.Group(), cg = new T.CylinderGeometry(0.62, 0.62, 0.16, 64); [C.ivory, C.ivory, C.ink, C.green].forEach((c, i) => g.add(mesh(cg, mat(c, 0.3), (i % 2) * 0.05 - 0.5, 0.08 + i * 0.175, 0))); [C.ivory, C.ivory].forEach((c, i) => g.add(mesh(cg, mat(c, 0.3), 0.85, 0.08 + i * 0.175, 0.35))); return g; },
    actions() { const g = new T.Group(); g.add(candle(-0.8, 1.2, 0.6, C.ivory, 0.5, 0.22)); g.add(candle(0, 1.65, 1.0, C.ink, 0.5, 0.22)); g.add(candle(0.8, 2.3, 1.5, C.green, 0.5, 0.22)); return g; },
    etf() { const g = new T.Group(), hs = [0.5, 0.8, 0.6, 0.9, 1.35, 0.7, 0.6, 1.0, 0.45]; hs.forEach((h, i) => { const c = i === 4 ? C.green : i === 2 || i === 6 ? C.ink : C.ivory; g.add(mesh(rbox(0.5, h, 0.5, 0.06), mat(c), (i % 3 - 1) * 0.62, h / 2, (Math.floor(i / 3) - 1) * 0.62)); }); return g; },
    obligations() { const g = new T.Group(); [C.ivory, C.ivory, C.ink, C.green].forEach((c, i) => { const m = mesh(rbox(1.9, 0.14, 1.3, 0.05), mat(c), 0, 0.07 + i * 0.165, 0); m.rotation.y = i * 0.09 - 0.14; g.add(m); }); return g; },
    crypto() { const g = new T.Group(); const a = mesh(new T.CylinderGeometry(0.8, 0.8, 0.24, 6), mat(C.green, 0.28), 0, 0.8, 0); a.rotation.set(Math.PI / 2, 0, 0.3); g.add(a); g.add(mesh(new T.CylinderGeometry(0.48, 0.48, 0.18, 6), mat(C.ink), 0.95, 0.09, 0.55)); g.add(mesh(new T.CylinderGeometry(0.36, 0.36, 0.16, 6), mat(C.ivory), -0.9, 0.08, 0.6)); return g; },
    enveloppes() { const g = new T.Group(); g.add(mesh(rbox(1.4, 1.0, 1.4, 0.08), mat(C.ivory), 0, 0.5, 0)); const lid = mesh(rbox(1.5, 0.16, 1.5, 0.06), mat(C.green), 0.05, 1.3, 0); lid.rotation.z = 0.14; g.add(lid); const coin = mesh(new T.CylinderGeometry(0.32, 0.32, 0.09, 48), mat(C.ink, 0.3), -0.1, 1.85, 0); coin.rotation.x = Math.PI / 2; g.add(coin); return g; },
    diversification() { const g = new T.Group(), sg = r => new T.SphereGeometry(r, 64, 32); [[0.62, C.green, 0, 0], [0.42, C.ink, 1.05, 0.2], [0.34, C.ivory, -0.95, 0.35], [0.26, C.ivory, 0.35, 0.95], [0.2, C.ink, -0.35, -0.85]].forEach(([r, c, x, z]) => g.add(mesh(sg(r), mat(c, 0.3), x, r, z))); return g; },
    fiscalite() { const g = new T.Group(); const a = pie(0, Math.PI * 1.6, C.ivory); g.add(a.m); const b = pie(Math.PI * 1.6, Math.PI * 2, C.green); b.m.position.set(Math.cos(b.am) * 0.22, 0.12, -Math.sin(b.am) * 0.22); g.add(b.m); return g; },
    logoDark() { return logoGroup(C.ivory); },
  };
  function stage() {
    const scene = new T.Scene();
    scene.add(new T.HemisphereLight(0xffffff, 0xcfcac0, 1.4));
    const key = new T.DirectionalLight(0xffffff, 2.4); key.position.set(3, 6, 4); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 }); key.shadow.bias = -0.0005; scene.add(key);
    const fill = new T.DirectionalLight(0xffffff, 0.6); fill.position.set(-5, 2, 3); scene.add(fill);
    const rim = new T.DirectionalLight(0xffffff, 1.0); rim.position.set(-1, 3, -5); scene.add(rim);
    return scene;
  }
  function ground(y, op) { const p = new T.Mesh(new T.PlaneGeometry(30, 30), new T.ShadowMaterial({ opacity: op })); p.rotation.x = -Math.PI / 2; p.position.y = y; p.receiveShadow = true; return p; }

  async function mountHero(canvas, opt = {}) {
    await load(); if (!canvas) return () => {};
    const r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
    r.setPixelRatio(Math.min(2, devicePixelRatio)); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap;
    const scene = stage(), cam = new T.PerspectiveCamera(30, 1, 0.1, 100);
    cam.position.set(0, 1.2, 9.4); cam.lookAt(0, -0.1, 0);
    const logo = logoGroup(opt.dark ? C.ivory : C.ink); scene.add(logo);
    scene.add(ground(-1.9, opt.dark ? 0.4 : 0.13));
    let mx = 0, my = 0; const cl = v => Math.max(-1, Math.min(1, v));
    const onMove = e => { const b = canvas.getBoundingClientRect(); if (!b.width) return; mx = cl((e.clientX - b.left) / b.width - 0.5); my = cl((e.clientY - b.top) / b.height - 0.5); };
    window.addEventListener('pointermove', onMove);
    let lw = 0, lh = 0;
    const size = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h || (w === lw && h === lh)) return; lw = w; lh = h; r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
    const ro = new ResizeObserver(size); ro.observe(canvas); size();
    let raf; const t0 = performance.now(), cur = { x: 0, y: -0.35 };
    const loop = () => {
      size();
      const t = (performance.now() - t0) / 1000;
      const ry = Math.sin(t * 0.45) * 0.55 + mx * 0.6;
      cur.y += (ry - cur.y) * 0.06; cur.x += ((my * 0.25 + 0.05) - cur.x) * 0.06;
      logo.rotation.set(cur.x, cur.y, 0); logo.position.y = Math.sin(t * 1.1) * 0.06;
      r.render(scene, cam); raf = requestAnimationFrame(loop);
    };
    loop();
    return () => { cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener('pointermove', onMove); r.dispose(); };
  }
  async function renderThumbs(list) {
    await load();
    const W = 640, H = 440, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const r = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setPixelRatio(1); r.setSize(W, H, false); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap;
    const out = {};
    for (const [key, type, v] of list) {
      if (!BUILD[type]) continue;
      const scene = stage(), obj = BUILD[type](), wrap = new T.Group(); wrap.add(obj);
      const box = new T.Box3().setFromObject(obj), c = box.getCenter(new T.Vector3());
      obj.position.x -= c.x; obj.position.z -= c.z; obj.position.y -= box.min.y;
      wrap.rotation.y = type === 'logoDark' ? -0.45 : v * 0.9 - 0.35;
      scene.add(wrap); scene.add(ground(0, type === 'logoDark' ? 0.5 : 0.16));
      const sph = new T.Box3().setFromObject(wrap).getBoundingSphere(new T.Sphere());
      const cam = new T.PerspectiveCamera(28, W / H, 0.1, 100);
      const dir = new T.Vector3(0, 0.62, 1).normalize();
      cam.position.copy(sph.center).addScaledVector(dir, sph.radius / Math.sin(T.MathUtils.degToRad(14)) * 1.2);
      cam.lookAt(sph.center);
      r.render(scene, cam); out[key] = cv.toDataURL('image/png');
      scene.traverse(o => o.geometry && o.geometry.dispose());
    }
    r.dispose(); return out;
  }
  return { mountHero, renderThumbs };
})();
