/* Кирпичная стена на WebGL. Вывеска «нарисована» прямо на кирпичах,
   поэтому когда стена разбирается, рисунок разлетается вместе с ней. */
(function () {
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
  const mix = (a, b, t) => a + (b - a) * t;
  const outBack = t => 1 + 2.1 * Math.pow(t - 1, 3) + 1.1 * Math.pow(t - 1, 2);

  /* бесшовный шум: R крупные пятна, G подпалины, B зерно */
  function noiseCanvas(size) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d'), I = g.createImageData(size, size), d = I.data;
    let s = 11; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
    const lat = {}; const grid = n => lat[n] || (lat[n] = Float32Array.from({ length: n * n }, rnd));
    const vn = (x, y, n) => {
      const L = grid(n), X = x * n, Y = y * n, xi = Math.floor(X), yi = Math.floor(Y), fx = X - xi, fy = Y - yi;
      const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), a = (yi % n) * n, b = ((yi + 1) % n) * n, p = xi % n, q = (xi + 1) % n;
      return mix(mix(L[a + p], L[a + q], u), mix(L[b + p], L[b + q], u), v);
    };
    const fbm = (x, y, n, o) => { let r = 0, a = .5, t = 0; for (let i = 0; i < o; i++) { r += a * vn(x, y, n); t += a; n *= 2; a *= .55; } return r / t; };
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
      const k = (j * size + i) * 4, x = i / size, y = j / size;
      d[k] = 255 * fbm(x, y, 6, 5); d[k + 1] = 255 * fbm(y, x, 4, 4); d[k + 2] = 255 * fbm(x, y, 48, 2); d[k + 3] = 255;
    }
    g.putImageData(I, 0, 0); return c;
  }

  window.RedWall = function (canvas) {
    const T = window.THREE, DIST = 10, FOV = 38, H = 2 * Math.tan(FOV * Math.PI / 360) * DIST;
    T.ColorManagement.legacyMode = false; T.ColorManagement.enabled = true;
    const ren = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
    ren.outputEncoding = T.sRGBEncoding; ren.setClearColor(0, 0);
    ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap;
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(FOV, 1, .05, 60);
    scene.add(new T.HemisphereLight(0xfff0e0, 0x6a3328, .62));
    const sun = new T.DirectionalLight(0xffefd8, 1.02); sun.position.set(-7.5, 6.5, 8); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0012; sun.shadow.normalBias = .02;
    const lamp = new T.PointLight(0xffb465, .0, 6, 1.6); lamp.position.set(0, 0, 2);
    scene.add(sun, sun.target, lamp);

    const noise = new T.CanvasTexture(noiseCanvas(256)); noise.wrapS = noise.wrapT = T.RepeatWrapping; noise.anisotropy = 4;
    const mkPaint = () => { const c = document.createElement('canvas'); c.width = c.height = 4; const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; return t; };
    const paints = { hero: mkPaint(), end: mkPaint() };
    const U = {
      uNoise: { value: noise }, uPaint: { value: paints.hero }, uView: { value: new T.Vector2(1, 1) }, uInk: { value: 1 },
      uGate: { value: new T.Vector3(0, 0, 0) }, uBuild: { value: 99 }
    };

    const HEAD_V = 'attribute vec3 aBase;\nvarying vec3 vL;varying vec3 vN0;varying vec3 vB;\n';
    const HEAD_F = 'uniform sampler2D uNoise,uPaint;uniform vec2 uView;uniform float uInk;varying vec3 vL;varying vec3 vN0;varying vec3 vB;vec4 nz;vec2 nq;float hgt(vec2 u){vec4 n=texture2D(uNoise,u);return n.r*.75+n.b*.3;}\n';
    const BUMP = 'vec3 bx=dFdx(-vViewPosition),by=dFdy(-vViewPosition);vec3 r1=cross(by,normal),r2=cross(normal,bx);float det=dot(bx,r1);float h0=hgt(nq),hx=hgt(nq+dFdx(nq))-h0,hy=hgt(nq+dFdy(nq))-h0;vec3 gr=sign(det)*(hx*r1+hy*r2);normal=normalize(abs(det)*normal-BUMPK*gr);';
    function brickMaterial(ring) {
      const m = new T.MeshStandardMaterial({ color: ring ? 0xd9a21c : 0xffffff, roughness: ring ? .42 : .92, metalness: 0 });
      m.onBeforeCompile = s => {
        Object.assign(s.uniforms, U);
        s.vertexShader = HEAD_V + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=position;vN0=normal;vB=aBase;');
        s.fragmentShader = HEAD_F + s.fragmentShader
          .replace('#include <color_fragment>', '#include <color_fragment>\n' +
            'vec3 an=abs(vN0);vec2 q=an.z>.5?vL.xy:(an.y>.5?vL.xz:vL.zy);nq=q*.62+vec2(vB.z*7.31,vB.z*3.17);nz=texture2D(uNoise,nq);\n' +
            'diffuseColor.rgb*=mix(.66,1.26,nz.r)*mix(.9,1.08,nz.b);\n' + (ring ? '' :
            'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.026,.022),smoothstep(.62,.84,nz.g)*.5);\n' +
            'if(vN0.z>.4){vec4 pt=texture2D(uPaint,(vB.xy+vL.xy)/uView+.5);float wear=1.-smoothstep(.66,.86,nz.g*.5+nz.b*.55)*.55;vec3 pc=pt.rgb*mix(.86,1.1,nz.r);diffuseColor.rgb=mix(diffuseColor.rgb,pc,pt.a*uInk*wear);}\n'))
          .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + BUMP.replace('BUMPK', ring ? '.02' : '.055'));
      };
      return m;
    }
    /* шов: плоскость с круглым вырезом и растущей снизу кромкой */
    const mortarMat = new T.MeshStandardMaterial({ color: 0x5c2f26, roughness: 1 });
    mortarMat.onBeforeCompile = s => {
      Object.assign(s.uniforms, U);
      s.vertexShader = 'varying vec3 vL;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=position;');
      s.fragmentShader = 'uniform sampler2D uNoise,uPaint;uniform vec2 uView;uniform float uInk;uniform vec3 uGate;uniform float uBuild;varying vec3 vL;\n' + s.fragmentShader
        .replace('#include <color_fragment>', '#include <color_fragment>\nvec4 nz=texture2D(uNoise,vL.xy*.5);if(length(vL.xy-uGate.xy)<uGate.z+(nz.r-.5)*.3*step(.01,uGate.z))discard;if(vL.y>uBuild+(nz.g-.5)*.9)discard;diffuseColor.rgb*=mix(.62,1.2,nz.b)*mix(.85,1.1,nz.r);vec4 pt=texture2D(uPaint,vL.xy/uView+.5);diffuseColor.rgb=mix(diffuseColor.rgb,pt.rgb*.8,pt.a*uInk*.8);');
    };
    const mortar = new T.Mesh(new T.PlaneGeometry(1, 1), mortarMat); mortar.receiveShadow = true;

    let bricks = null, ring = null, B = [], RB = [], W = 1, aspect = 1, layoutKey = '';
    const L = { hero: { x: 0, y: 0, r: 2 }, end: { x: 0, y: 0, r: 2 } };
    const o = new T.Object3D(), col = new T.Color();
    const S = { build: 0, gate: 0, cam: 0, ink: 1, mode: 'hero', lamp: 0 };
    const P = { x: 0, y: 0, tx: 0, ty: 0, on: 0, ton: 0 }, ripples = [];

    function brickGeo(w, h, d, b) {
      const s = new T.Shape(), x = w / 2 - b, y = h / 2 - b;
      s.moveTo(-x, -y); s.lineTo(x, -y); s.lineTo(x, y); s.lineTo(-x, y); s.closePath();
      const g = new T.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 2, curveSegments: 1 });
      g.translate(0, 0, -d / 2 + b); return g;
    }
    const medal = new Path2D(window.KS_MEDALLION);
    const glyph = [window.KS_HONG, window.KS_QIANG].map(k => k.strokes.map(p => new Path2D(p)));

    function paint(kind) {
      const c = paints[kind].image, max = Math.min(2048, ren.capabilities.maxTextureSize), k = aspect >= 1 ? max / W : max / H;
      c.width = Math.round(W * k); c.height = Math.round(H * k);
      const g = c.getContext('2d'), l = L[kind], X = x => (x + W / 2) * k, Y = y => (H / 2 - y) * k;
      const med = (fill, dx, dy) => { g.save(); g.translate(X(l.x) + dx, Y(l.y) + dy); const s = l.r * 2 * k / 944; g.scale(s, s); g.translate(-500, -500); g.fillStyle = fill; g.fill(medal, 'evenodd'); g.restore(); };
      med('#8a4b05', k * .022, k * .03); med('#ffd21f', 0, 0);
      g.save(); g.globalCompositeOperation = 'destination-out';
      glyph.forEach((st, i) => { g.save(); g.translate(X(l.x), Y(l.y)); const s = l.r * 2 * k / 944; g.scale(s, s); g.translate(-512 * .162, (i ? 632 : 486) - 500); g.scale(.162, -.162); st.forEach(p => g.fill(p)); g.restore(); });
      g.restore();
      if (kind === 'hero') {
        g.textBaseline = 'alphabetic'; g.textAlign = 'left';
        const fit = (txt, w) => { g.font = '900 100px Sign'; return 100 * w / g.measureText(txt).width; };
        const t = l.title, w = t.w * k; let y = Y(t.top);
        ['КРАСНАЯ', 'СТЕНА'].forEach((txt, i) => {
          const f = fit(txt, w), cap = f * .705; y += cap + (i ? t.gap * k : 0); g.font = '900 ' + f + 'px Sign';
          const ex = Math.max(3, f * .05); g.fillStyle = '#8a4b05'; for (let e = ex; e > 0; e -= 1) g.fillText(txt, X(t.x) + e * .8, y + e);
          g.fillStyle = '#ffd21f'; g.fillText(txt, X(t.x), y);
        });
        l.title.bottom = H / 2 - y / k;
      }
      paints[kind].dispose(); paints[kind].needsUpdate = true;
    }

    /* расстановка: где медальон, где буквы, с учётом козырька снизу */
    function place(px) {
      const u = H / px.h, bottom = (px.awning || 0) * u, head = aspect > .95 && px.h < 620 ? 62 * u : 0, free = H - bottom - head;
      if (aspect > .95) {
        const gut = Math.max(px.gut * u, .3), r = Math.min(free * .39, W * .2);
        L.hero = { r, x: W / 2 - gut - r - W * .015, y: H / 2 - head - free * .5 - (head ? 0 : .08) };
        const tw = Math.min(W - gut * 2 - r * 2 - W * .06, free * 1.5), capSum = tw * (.705 / 4.93 + .705 / 3.45), gap = .2;
        L.hero.title = { x: -W / 2 + gut, w: tw, gap, top: L.hero.y + (capSum + gap) / 2 };
      } else {
        const gut = Math.max(px.gut * u, .14), tw = W - gut * 2, capSum = tw * (.705 / 4.93 + .705 / 3.45), gap = tw * .045;
        const top = H / 2 - 74 * u, room = top - (H / 2 - free) - capSum - gap - .34, r = Math.min(room * .47, W * .4);
        L.hero = { r, x: 0, y: top - (room - r * 2) / 2 - r };
        L.hero.title = { x: -W / 2 + gut, w: tw, gap, top: L.hero.y - r - Math.max(.16, (room - r * 2) / 2) };
      }
      const eb = (px.endAwning || 0) * u, ef = H - eb, tp = aspect > .95 && px.h > 620 ? .25 : 70 * u;
      const er = Math.min((ef - tp) * .44, W * .4); L.end = { r: er, x: 0, y: H / 2 - tp - (ef - tp) / 2 };
    }

    /* качество: 0 полное, 1 без сглаженных теней и лишних пикселей, 2 для машин без видеокарты */
    let q = 0, size = null;
    this.quality = v => {
      if (v === undefined || v === q) return q; q = v;
      const m = q ? 1024 : 2048; sun.shadow.mapSize.set(m, m); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
      ren.shadowMap.type = q ? T.PCFShadowMap : T.PCFSoftShadowMap; sun.castShadow = q < 2;
      scene.traverse(o => { if (o.material) o.material.needsUpdate = true; }); if (size) this.resize(size); return q;
    };
    this.resize = function (px) {
      size = px; const dpr = Math.min(window.devicePixelRatio || 1, px.w < 800 ? 1.6 : 1.75) * [1, .8, .6][q];
      ren.setPixelRatio(dpr); ren.setSize(px.w, px.h, false);
      aspect = px.w / px.h; W = H * aspect; cam.aspect = aspect; cam.updateProjectionMatrix();
      U.uView.value.set(W, H); place(px);
      const key = [Math.round(W * 20), 1].join(); if (key !== layoutKey) { layoutKey = key; build(); }
      paint('hero'); paint('end'); retarget();
    };

    function build() {
      [bricks, ring].forEach(m => { if (m) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); m.dispose(); } });
      const bw = aspect > .95 ? .74 : .5, bh = bw * .3, j = bw * .05, d = bw * .55;
      const cols = Math.ceil((W + 2.6) / (bw + j)) + 1, rows = Math.ceil((H + 1.6) / (bh + j)) + 1, n = cols * rows;
      let s = 5; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
      const geo = brickGeo(bw, bh, d, bw * .018), base = new Float32Array(n * 3); B = [];
      bricks = new T.InstancedMesh(geo, brickMaterial(false), n); bricks.castShadow = bricks.receiveShadow = true; bricks.frustumCulled = false;
      const tones = [0x8f2f20, 0x9c3626, 0x7f2a1d, 0xa8402d, 0x8a3325, 0x6b241b, 0xa03a2a];
      for (let r = 0, i = 0; r < rows; r++) for (let c = 0; c < cols; c++, i++) {
        const x = (c - (cols - 1) / 2 + (r % 2 ? .5 : 0)) * (bw + j) - (bw + j) / 4, y = (r - (rows - 1) / 2) * (bh + j), q = rnd();
        base.set([x, y, q], i * 3);
        B.push({ x, y, row: r / rows, s: q, s2: rnd(), z: (rnd() - .5) * .05 + (rnd() > .93 ? .06 : 0), ax: rnd() * 2 - 1, ay: rnd() * 2 - 1, az: rnd() * 2 - 1, tilt: (rnd() - .5) * .012 });
        bricks.setColorAt(i, col.set(tones[Math.floor(rnd() * tones.length)]));
      }
      geo.setAttribute('aBase', new T.InstancedBufferAttribute(base, 3));
      const rn = aspect > .95 ? 46 : 34; const rg = brickGeo(1, 1, 1, .07), rb = new Float32Array(rn * 3); RB = [];
      ring = new T.InstancedMesh(rg, brickMaterial(true), rn); ring.castShadow = ring.receiveShadow = true; ring.frustumCulled = false;
      for (let i = 0; i < rn; i++) { rb.set([0, 0, rnd()], i * 3); RB.push({ a: i / rn * Math.PI * 2, s: rnd(), r: 3.5 + rnd() * 4, z: 3 + rnd() * 4, t: (rnd() - .5) * 9 }); }
      rg.setAttribute('aBase', new T.InstancedBufferAttribute(rb, 3)); ring.userData = { n: rn, d };
      mortar.scale.set(W + 4, H + 3, 1); mortar.position.z = d * .36; mortar.geometry.dispose(); mortar.geometry = new T.PlaneGeometry(W + 4, H + 3); mortar.scale.set(1, 1, 1);
      scene.add(bricks, ring, mortar); B.d = d;
      const sc = sun.shadow.camera, e = Math.max(W, H) * .62 + 1; sc.left = -e; sc.right = e; sc.top = H * .75; sc.bottom = -H * .75; sc.near = 1; sc.far = 26; sc.updateProjectionMatrix();
    }
    /* расстояние до центра ворот зависит от режима */
    function retarget() { const l = L[S.mode]; B.forEach(b => { b.dx = b.x - l.x; b.dy = b.y - l.y; b.d = Math.hypot(b.dx, b.dy); b.an = Math.atan2(b.dy, b.dx); }); U.uPaint.value = paints[S.mode]; }

    this.mode = m => { if (S.mode !== m) { S.mode = m; retarget(); } };
    this.state = S;
    this.pointer = (nx, ny, on) => { P.tx = nx * W / 2; P.ty = -ny * H / 2; P.ton = on ? 1 : 0; };
    this.knock = (nx, ny) => { ripples.push({ x: nx * W / 2, y: -ny * H / 2, t: 0 }); if (ripples.length > 4) ripples.shift(); };
    this.gate = () => { const l = L[S.mode]; return { x: .5 + l.x / W, y: .5 - l.y / H, r: l.r / H }; };

    let last = 0;
    this.render = function (time) {
      const dt = Math.min(.05, time - last || .016); last = time;
      P.x += (P.tx - P.x) * Math.min(1, dt * 7); P.y += (P.ty - P.y) * Math.min(1, dt * 7); P.on += (P.ton - P.on) * Math.min(1, dt * 4);
      ripples.forEach(r => r.t += dt); while (ripples.length && ripples[0].t > 2.2) ripples.shift();
      const l = L[S.mode], g = S.gate, bd = S.build, R = l.r, cut = R + .16, calm = 1 - smooth(0, .25, g);
      for (let i = 0; i < B.length; i++) {
        const b = B[i]; let x = b.x, y = b.y, z = b.z, rx = 0, ry = 0, rz = b.tilt, sc = 1;
        if (bd < 1) {
          const k = clamp((bd - (b.row * .62 + b.s * .13)) / .25);
          if (k <= 0) { o.position.set(0, 0, -50); o.scale.setScalar(.0001); o.updateMatrix(); bricks.setMatrixAt(i, o.matrix); continue; }
          const e = outBack(k), q = 1 - e; x += b.ax * q * 2.2; y += q * (2.4 + b.s2 * 2); z += q * (5 + b.s * 3); rx += b.ax * q * 2.4; ry += b.ay * q * 2.2; rz += b.az * q * 2;
        } else {
          if (calm > 0) {
            z += Math.sin(time * .7 + b.x * .8 + b.y * 1.1) * .012 * calm;
            if (P.on > .01) { const px = b.x - P.x, py = b.y - P.y, f = Math.exp(-(px * px + py * py) / .85) * P.on * calm; z += f * .34 * (.55 + b.s * .9); rx -= py * f * .22; ry += px * f * .22; }
            for (const r of ripples) { const dd = Math.hypot(b.x - r.x, b.y - r.y), w = dd - r.t * 6.5; z += Math.exp(-w * w * 2.2) * .5 * Math.exp(-r.t * 1.5) * calm; }
          }
          if (g > 0) {
            if (b.d < cut) {
              const k = clamp((g - (b.d / cut * .42 + b.s * .12)) / .46);
              if (k > 0) {
                const k2 = k * k, ex = 1.1 + b.s2 * 1.5; x += Math.cos(b.an + b.az * .35) * k2 * 3.6 * ex; y += Math.sin(b.an + b.az * .35) * k2 * 3.2 * ex - k2 * k * 1.6;
                z += Math.sin(Math.min(1, k * 5) * Math.PI / 2) * .32 + Math.pow(k, 1.7) * 10.5; rx += b.ax * k * 6.5; ry += b.ay * k * 6; rz += b.az * k * 5; if (k >= 1) sc = .0001;
              }
            } else if (b.d < cut + 1.3) { const f = 1 - (b.d - cut) / 1.3; z += f * f * (b.s - .25) * .34 * smooth(.1, .5, g); rz += f * b.az * .05 * smooth(.1, .5, g); rx += f * b.ax * .12 * smooth(.1, .5, g); }
          }
        }
        o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.setScalar(sc); o.updateMatrix(); bricks.setMatrixAt(i, o.matrix);
      }
      bricks.instanceMatrix.needsUpdate = true;
      const rd = ring.userData, rw = .34, rr = R + .04 + rw / 2, tan = 2 * Math.PI * rr / rd.n - .028; ring.visible = g > .2;
      if (ring.visible) {
        for (let i = 0; i < rd.n; i++) {
          const b = RB[i], k = clamp((g - .3 - (i / rd.n) * .22 - b.s * .06) / .38), e = k <= 0 ? 0 : outBack(k), q = 1 - e, a = b.a + q * 1.4, rad = rr + q * b.r;
          o.position.set(l.x + Math.cos(a) * rad, l.y + Math.sin(a) * rad, .12 + q * b.z); o.rotation.set(q * b.t * .4, q * b.t * .5, a + q * b.t * .3);
          o.scale.set(rw, tan, rd.d * 1.25).multiplyScalar(k <= 0 ? .0001 : 1); o.updateMatrix(); ring.setMatrixAt(i, o.matrix);
        }
        ring.instanceMatrix.needsUpdate = true;
      }
      U.uInk.value = S.ink; U.uGate.value.set(l.x, l.y, g > 0 ? (R + .2) * smooth(.04, .62, g) : 0);
      U.uBuild.value = bd >= 1 ? 99 : -H / 2 - 1.6 + (H + 3) * clamp((bd - .1) / .82);
      const c = S.cam, cxy = smooth(0, .72, c), cz = c * c * (3 - 2 * c);
      cam.position.set(mix(P.x * .05 * P.on, l.x, cxy), mix(P.y * .05 * P.on, l.y, cxy), mix(DIST + B.d / 2, -1.4, cz));
      cam.rotation.set(0, 0, 0); if (c < 1) { cam.rotation.y = -P.x * .004 * P.on * (1 - c); cam.rotation.x = P.y * .004 * P.on * (1 - c); }
      lamp.position.set(P.x, P.y, 1.7); lamp.intensity = P.on * calm * .85;
      ren.render(scene, cam);
    };
    scene.add(cam);
  };
})();
