/* Красная стена: сцены, переходы, меню, заказ */
(function () {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement, body = document.body;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
  const span = (p, a, b) => clamp((p - a) / (b - a));
  const eio = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, eo = t => 1 - Math.pow(1 - t, 3), ei = t => t * t * t;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches || !window.gsap || !window.ScrollTrigger;
  const touch = matchMedia('(pointer: coarse)').matches;
  const NB = '\u00a0', rub = n => String(n).replace(/\B(?=(\d{3})+$)/g, NB) + NB + '₽';
  if (calm) root.classList.add('calm');

  /* ---------- блюда: единственный источник — разметка меню ---------- */
  const dishes = new Map();
  $$('.brick').forEach(li => {
    const id = li.dataset.id;
    dishes.set(id, { id, li, no: $('.no', li).textContent, name: $('.nm', li).textContent, wt: $('.wt', li).textContent, price: +$('.pr', li).textContent.replace(/\D/g, ''), photo: !!$('.ph', li) });
  });

  /* ---------- заказ ---------- */
  const KEY = 'krasnaya-stena-order'; let cart = {};
  try { cart = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { cart = {}; }
  Object.keys(cart).forEach(k => { if (!dishes.has(k) || !(cart[k] > 0)) delete cart[k]; });
  const steppers = [];
  function stepper(id) {
    const d = dishes.get(id), s = document.createElement('span'); s.className = 'add zero'; s.dataset.id = id;
    s.innerHTML = '<button type="button" class="minus">−</button><output></output><button type="button" class="plus">+</button>';
    $('.minus', s).setAttribute('aria-label', 'Убрать: ' + d.name); $('.plus', s).setAttribute('aria-label', 'Добавить: ' + d.name);
    $('.minus', s).onclick = () => change(id, -1); $('.plus', s).onclick = () => change(id, 1);
    steppers.push(s); return s;
  }
  function change(id, by) {
    const n = clamp((cart[id] || 0) + by, 0, 99); if (n) cart[id] = n; else delete cart[id];
    try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch (e) { /* хранение недоступно */ }
    sync(); if (by > 0 && window.gsap && !calm) gsap.fromTo('.tray-n', { scale: 1.45 }, { scale: 1, duration: .5, ease: 'back.out(3)' });
  }
  const tray = $('#tray'), order = $('#order'), photo = $('#photo');
  function totals() { let n = 0, s = 0; for (const k in cart) { n += cart[k]; s += cart[k] * dishes.get(k).price; } return { n, s }; }
  function orderText() {
    const t = totals(), rows = [...dishes.values()].filter(d => cart[d.id]).map(d => `№${d.no} ${d.name} × ${cart[d.id]} = ${rub(d.price * cart[d.id])}`);
    return `Здравствуйте! Хочу заказать:\n${rows.join('\n')}\nИтого: ${rub(t.s)}`;
  }
  function sync() {
    const t = totals(); tray.hidden = !t.n; $('.tray-n').textContent = t.n; $('.tray-s').textContent = rub(t.s);
    tray.setAttribute('aria-label', `Мой стол: ${t.n} порций на ${rub(t.s)}`);
    steppers.forEach(s => { const n = cart[s.dataset.id] || 0; s.classList.toggle('zero', !n); $('output', s).textContent = n || ''; });
    const list = $('.order-list');
    if (order.open) {
      const have = new Set($$('li', list).map(l => l.dataset.id));
      dishes.forEach(d => {
        let li = $(`li[data-id="${d.id}"]`, list);
        if (cart[d.id] && !have.has(d.id)) { li = document.createElement('li'); li.dataset.id = d.id; const s = document.createElement('span'); s.textContent = d.name; li.append(s, stepper(d.id), document.createElement('b')); list.append(li); const st = steppers[steppers.length - 1], n = cart[d.id]; st.classList.toggle('zero', !n); $('output', st).textContent = n; }
        else if (!cart[d.id] && li) { steppers.splice(steppers.indexOf($('.add', li)), 1); li.remove(); li = null; }
        if (li) $('b', li).textContent = rub(d.price * cart[d.id]);
      });
      if (!t.n) order.close();
    }
    $('.order-sum b').textContent = rub(t.s); $('#wa').href = 'https://wa.me/79648111111?text=' + encodeURIComponent(orderText());
  }
  $$('.brick').forEach(li => li.append(stepper(li.dataset.id)));
  $$('.card').forEach(c => {
    const d = dishes.get(c.dataset.dish), b = document.createElement('div'), p = document.createElement('b'), w = document.createElement('span');
    b.className = 'buy'; p.textContent = rub(d.price); w.textContent = `№${NB}${d.no}, ${d.wt}`; b.append(p, w, stepper(d.id)); c.append(b);
  });
  $$('.win').forEach(w => $('figcaption', w).append(stepper(w.dataset.dish)));

  let lenis = null;
  const openDlg = d => { d.showModal(); lenis && lenis.stop(); };
  [order, photo].forEach(d => {
    d.addEventListener('close', () => { lenis && lenis.start(); });
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); });
  });
  tray.onclick = () => { openDlg(order); sync(); };
  $('#clear').onclick = () => { cart = {}; try { localStorage.removeItem(KEY); } catch (e) { /* хранение недоступно */ } sync(); };
  $('#copy').onclick = async e => {
    const b = e.currentTarget, txt = orderText(); let ok = false;
    try { await navigator.clipboard.writeText(txt); ok = true; } catch (err) {
      const t = document.createElement('textarea'); t.value = txt; order.append(t); t.select(); try { ok = document.execCommand('copy'); } catch (x) { ok = false; } t.remove();
    }
    b.textContent = ok ? 'Скопировано' : 'Не вышло скопировать'; setTimeout(() => { b.textContent = 'Скопировать список'; }, 2200);
  };
  $$('.brick .ph').forEach(b => b.onclick = () => {
    const d = dishes.get(b.closest('.brick').dataset.id), im = $('img', photo);
    im.src = `assets/dishes/${d.id}.webp`; im.alt = d.name; $('h2', photo).textContent = d.name; $('p', photo).textContent = `№${NB}${d.no}, ${d.wt}, ${rub(d.price)}`;
    $('.btn', photo).onclick = () => { change(d.id, 1); photo.close(); }; openDlg(photo);
  });
  sync();

  /* ---------- поиск ---------- */
  const q = $('#q'), norm = s => s.toLowerCase().replace(/ё/g, 'е');
  q.addEventListener('input', () => {
    const w = norm(q.value).split(/[\s,]+/).filter(Boolean).map(x => x.length > 4 ? x.slice(0, -1) : x); let any = false;
    $$('.cat').forEach(c => {
      let n = 0; const cat = norm($('h3', c).textContent);
      $$('.brick', c).forEach(li => { const t = norm(li.textContent) + ' ' + cat, hit = !w.length || w.every(x => t.includes(x)); li.hidden = !hit; if (hit) n++; });
      c.hidden = !n; any = any || n > 0;
    });
    $('#menu').classList.toggle('filtered', w.length > 0); $('#none').hidden = any;
    if (window.ScrollTrigger && !calm) { $$('.brick').forEach(b => gsap.set(b, { clearProps: 'transform,opacity' })); ScrollTrigger.refresh(); }
  });

  /* ---------- открыто сейчас: по времени Иркутска ---------- */
  function openNow() {
    const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Irkutsk', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date());
    const h = +p.find(x => x.type === 'hour').value % 24, m = +p.find(x => x.type === 'minute').value, t = h * 60 + m;
    const txt = t >= 660 && t < 1320 ? (t >= 1260 ? `Открыто ещё ${1320 - t}${NB}мин` : 'Открыто до 22:00') : (t < 660 ? 'Откроемся сегодня в 11:00' : 'Откроемся завтра в 11:00');
    $$('.open-now').forEach(e => { e.textContent = txt; });
  }
  openNow(); setInterval(openNow, 30000);

  /* ---------- иероглифы ---------- */
  const NS = 'http://www.w3.org/2000/svg', svg = $('#glyphs'), chars = [window.KS_HONG, window.KS_QIANG];
  const el = (n, a, p) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); p && p.append(e); return e; };
  const strokes = [], groups = [], labels = []; let hole;
  {
    const defs = el('defs', {}, svg);
    chars.forEach((c, ci) => {
      const g = el('g', {}, svg); groups.push(g); const f = el('g', { transform: 'translate(0 900) scale(1 -1)' }, g);
      c.strokes.forEach((d, i) => el('path', { d, class: 'gh' }, f));
      c.strokes.forEach((d, i) => {
        const id = `s${ci}-${i}`; el('path', { d }, el('clipPath', { id }, defs));
        const m = c.medians[i], p = el('path', { d: 'M' + m.map(x => x.join(' ')).join('L'), class: 'st', pathLength: 1, 'clip-path': `url(#${id})`, 'stroke-dasharray': '1 1.2', 'stroke-dashoffset': calm ? 0 : 1 }, f);
        let len = 0; for (let k = 1; k < m.length; k++) len += Math.hypot(m[k][0] - m[k - 1][0], m[k][1] - m[k - 1][1]); strokes.push({ p, len: 180 + len });
      });
      if (ci) hole = el('path', { d: 'M551 222Q570 226 625 239Q644 243 648 235Q651 232 640 168Q628 168 615 164Q584 154 559 146Q552 204 551 222Z', fill: '#0d4247', opacity: 0 }, f);
      const t = el('text', { 'font-size': 128, y: 1050 }, g); t.textContent = ci ? 'стена' : 'красный'; labels.push(t);
    });
    let acc = 0; const sum = strokes.reduce((a, s) => a + s.len, 0); strokes.forEach(s => { s.a = acc / sum; acc += s.len; s.b = acc / sum; });
  }
  const V = { x: 0, y: 0, w: 1, hx: 0, hy: 0, w1: 1, a: 1 };
  function layGlyphs() {
    const st = $('#name .stage'), w = st.clientWidth, h = st.clientHeight, land = w > h; V.a = w / h;
    groups[0].setAttribute('transform', 'translate(0 0)'); groups[1].setAttribute('transform', land ? 'translate(1150 0)' : 'translate(0 1130)');
    labels.forEach(t => { t.setAttribute('x', 500); t.setAttribute('y', 1040); });
    const bw = land ? 2150 : 1000, bh = land ? 1080 : 2200; V.hx = (land ? 1150 : 0) + 600; V.hy = (land ? 0 : 1130) + 706;
    /* иероглифы занимают место между шапкой и текстом сцены */
    const top = Math.max(70, h * .075), room = Math.max(120, $('.name-text').offsetTop - (land ? 24 : 18) - top), k = Math.min(w * .86 / bw, room / bh);
    V.w0 = w / k; V.x0 = bw / 2; V.y0 = bh / 2 - (top + room / 2 - h / 2) / k; V.w1 = Math.min(58, 38 * V.a);
  }
  function viewGlyphs(z) {
    const w = V.w0 * Math.pow(V.w1 / V.w0, z), f = (w - V.w1) / (V.w0 - V.w1), x = mix(V.hx, V.x0, f), y = mix(V.hy, V.y0, f), h = w / V.a;
    svg.setAttribute('viewBox', `${(x - w / 2).toFixed(2)} ${(y - h / 2).toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)}`);
  }
  layGlyphs(); viewGlyphs(0); document.fonts.ready.then(() => { layGlyphs(); if (calm) viewGlyphs(0); });

  /* ---------- WebGL-стена ---------- */
  const cv = $('#wall'); let wall = null, glSlot = $('#gate .wall-slot');
  const dims = () => { const st = $('#gate .stage'); return { w: st.clientWidth, h: st.clientHeight, awning: $('#awning').offsetHeight + 74, endAwning: $('.end-awning').offsetHeight, gut: parseFloat(getComputedStyle($('#awning .awning-in')).paddingLeft) }; };
  const useWall = () => {
    try { wall = new RedWall(cv); wall.resize(dims()); root.classList.add('gl'); }
    catch (e) { wall = null; cv.remove(); root.classList.add('no-gl'); }
  };
  const fonts = Promise.race([Promise.all([document.fonts.load('900 60px Sign', 'КРАСНАЯ СТЕНА'), document.fonts.load('500 17px Text', 'меню')]), new Promise(r => setTimeout(r, 2500))]);

  if (calm) {
    fonts.then(() => { useWall(); if (wall) { wall.state.build = 1; wall.render(0); } });
    $$('.card').forEach(c => { const im = new Image(); im.src = `assets/dishes/${c.dataset.dish}.webp`; im.alt = ''; im.className = 'calm-ph'; im.loading = 'lazy'; c.prepend(im); });
    addEventListener('resize', () => { layGlyphs(); viewGlyphs(0); if (wall) { wall.resize(dims()); wall.render(0); } });
    return;
  }

  /* ================= дальше только с анимацией ================= */
  gsap.registerPlugin(ScrollTrigger); ScrollTrigger.config({ ignoreMobileResize: true });
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  if (!touch && window.Lenis) {
    lenis = new Lenis({ lerp: .11, wheelMultiplier: 1 }); lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0);
  }
  const vh = () => $('#gate .stage').clientHeight, vw = () => root.clientWidth;
  const wide = () => vw() / vh() > .9 && vw() > 760;
  const scene = (id, fn, extra = {}) => ScrollTrigger.create({ trigger: id, start: 'top top', end: 'bottom bottom', scrub: true, onUpdate: s => fn(s.progress, s), onRefresh: s => fn(s.progress, s), ...extra });
  const live = {}; // какие сцены на экране
  $$('.scene').forEach(s => { live[s.id] = false; new IntersectionObserver(e => { live[s.id] = e[e.length - 1].isIntersecting; }).observe($('.stage', s)); });

  /* 1. стена, ворота, зал */
  const hv = $('.hall-view img'), enter = $('.enter'), awn = $('#awning'), intro = { build: 0, ink: 0, awn: 1 }; let gp = 0, introTl = null;
  const lan = $$('#awning .lanterns i'), sw = lan.map((_, i) => ({ a: 0, v: 0, k: .9 + i * .07 }));
  function gate(p) {
    gp = p; if (introTl && introTl.isActive()) introTl.timeScale(p > .015 ? 6 : 1); const g = span(p, .035, .5), c = span(p, .2, .6), S = wall && wall.state;
    if (S && S.mode === 'hero') { S.gate = g * 1.02; S.cam = c; }
    root.classList.toggle('at-start', p < .12);
    { const k = Math.max(ei(span(p, .02, .2)), intro.awn); awn.style.transform = `translate3d(0,calc(${k * 100}% + ${k * 96}px),0)`; }
    const gt = wall && S.mode === 'hero' ? wall.gate() : { x: .5, y: .5 }, z = eio(span(p, .1, .66));
    hv.style.transformOrigin = `${gt.x * 100}% ${gt.y * 100}%`; hv.style.transform = `scale(${mix(.94, 1.1, z) + .08})`;
    const t = eo(span(p, .56, .68)); enter.style.opacity = t; enter.style.transform = `translate3d(0,${(1 - t) * 60}px,0)`;
    if (root.classList.contains('no-gl')) { const r = eio(span(p, .04, .6)); $('#gate .sign').style.opacity = $('#gate .sign-medal').style.opacity = 1 - span(p, .05, .2); $('.hall-view').style.clipPath = `circle(${r * 110}% at 50% 50%)`; }
  }
  scene('#gate', gate);

  /* 2. кисть и иероглифы */
  const br = $$('.brush i'), red = $('.name-red'), nt = $('.name-text'), nameSec = $('#name');
  scene('#name', p => {
    const w = span(p, 0, .235);
    br.forEach((b, i) => { const k = eio(span(w, i * .13, i * .13 + .48)), odd = i % 2; b.style.transform = odd ? `translate3d(${mix(vw() * 1.02, vw() - b.offsetWidth * .99, k)}px,0,0) scaleX(-1)` : `translate3d(${mix(-b.offsetWidth * 1.02, 0, k)}px,0,0)`; });
    red.style.opacity = span(w, .86, 1);
    const s = span(p, .24, .66); svg.style.opacity = span(w, .9, 1);
    strokes.forEach(k => { const t = span(s, k.a, k.b); k.p.style.strokeDashoffset = 1 - t; k.p.style.opacity = t > 0 ? 1 : 0; });
    labels.forEach((l, i) => { const t = eo(i ? span(s, .9, 1) : span(s, .26, .36)); l.style.opacity = t; });
    hole.setAttribute('opacity', span(p, .69, .72));
    viewGlyphs(Math.pow(span(p, .72, .97), 1.25));
    const t = eo(span(p, .22, .3)) * (1 - span(p, .68, .73)); nt.style.opacity = t; nt.style.transform = `translate3d(0,${(1 - eo(span(p, .22, .3))) * 50 + span(p, .68, .74) * 80}px,0)`; nt.style.visibility = t > 0 ? 'visible' : 'hidden';
    nameSec.classList.toggle('live', p > .2);
  });

  /* 3. круглый стол */
  const cam = $('.cam'), round = $('.round'), chairs = $$('.chairs i'), plates = $$('.plate'), cards = $$('.card'), ticks = $$('.ticks i'), fill = $('.plate-fill'), thead = $('.table-head'), N = plates.length;
  const lastImg = $('img', plates[N - 1]), T = {};
  function layTable() { const cs = getComputedStyle($('#table .stage')), pl = plates[0].offsetWidth; T.orb = -parseFloat(getComputedStyle(plates[0]).marginTop) ; T.pl = pl; T.fx = cam.offsetLeft; T.cy = cam.offsetTop; T.tab = round.offsetWidth; T.h = vh(); T.w = vw(); chairs.forEach((c, i) => { const a = (i * 45 + 22.5) * Math.PI / 180, r = T.tab * .565; c.style.left = Math.sin(a) * r + 'px'; c.style.top = -Math.cos(a) * r + 'px'; c.style.transform = `rotate(${i * 45 + 22.5}deg)`; }); return cs; }
  let shown = -2;
  function show(i) {
    if (i === shown) return; const dir = i > shown ? 1 : -1; shown = i;
    cards.forEach((c, k) => {
      const parts = [...c.children]; gsap.killTweensOf(parts);
      if (k === i) { c.style.visibility = 'visible'; gsap.fromTo(parts, { y: 70 * dir, opacity: 0, rotate: 2 * dir }, { y: 0, opacity: 1, rotate: 0, duration: .65, stagger: .06, ease: 'power3.out' }); }
      else if (c.style.visibility === 'visible') gsap.to(parts, { y: -50 * dir, opacity: 0, duration: .25, ease: 'power2.in', onComplete: () => { if (shown !== k) c.style.visibility = 'hidden'; } });
    });
    ticks.forEach((t, k) => t.classList.toggle('on', k <= i && i >= 0));
  }
  scene('#table', q => {
    if (!T.tab) layTable();
    const len = $('#table').offsetHeight - T.h, p0 = (q * (len + T.h) - T.h) / len, come = clamp(1 + p0 * len / T.h), p = Math.max(0, p0);
    const z = eio(span(p, .085, .2)), big = wide() ? .3 : .26, s0 = T.h * (wide() ? .82 : .5) / T.tab, s = mix(s0, 1, z);
    const cx = wide() ? T.w * .69 : T.w * .5, cy = wide() ? T.h * .5 : T.h * .36, inn = eo(span(come, .1, 1));
    cam.style.transform = `translate3d(${mix(cx - T.fx, 0, z)}px,${mix(cy - T.cy, 0, z)}px,0) scale(${s * mix(.72, 1, inn)})`;
    const seg = span(p, .2, .865) * (N - 1) + .0001, i0 = Math.floor(seg), f = eio(span(seg - i0, .3, .82)), turn = Math.min(N - 1, i0 + f);
    round.style.transform = `rotate(${mix(-200, 0, eo((span(come, 0, 1) + span(p, 0, .19)) / 2)) + turn * 60 + (wide() ? -90 : 180)}deg)`;
    chairs.forEach((c, i) => { const k = eo(span(come + p * len / T.h, .9 + i * .03, 1.25 + i * .03)) * (1 - span(p, .1, .17)); c.style.opacity = k > 0 ? 1 : 0; c.style.translate = `${Math.sin((i * 45 + 22.5) * Math.PI / 180) * (1 - k) * T.tab * .5}px ${-Math.cos((i * 45 + 22.5) * Math.PI / 180) * (1 - k) * T.tab * .5}px`; });
    const h = 1 - span(p, .085, .13); thead.style.opacity = h; thead.style.visibility = h > 0 ? 'visible' : 'hidden'; thead.style.translate = `0 ${-(1 - h) * 60}px`;
    const eat = span(p, .885, .925); lastImg.style.transform = `scale(${1 - ei(eat) * .96}) rotate(${eat * 120}deg)`; lastImg.style.opacity = 1 - span(eat, .7, 1);
    show(p < .175 || p > .9 ? -1 : Math.round(turn));
    $('.ticks').style.opacity = span(p, .17, .2) * (1 - span(p, .89, .91));
    const k = ei(span(p, .93, .995)), need = 2.3 * Math.hypot(T.w, T.h) / T.pl; fill.style.transform = `scale(${p < .926 ? 0 : mix(.86, need, k)})`;
  }, { start: 'top bottom' });

  /* 4. садовая стена */
  const gs = $('#garden'), track = $('.track'), door = $('.door'), dark = $('.door-dark'), wins = $$('.win').map(w => ({ w, im: $('.hole img', w) })), G = {};
  function layGarden() {
    track.style.transform = 'none'; const tr = track.getBoundingClientRect(); G.w = vw(); G.h = vh();
    const d = door.getBoundingClientRect(); G.door = d.left - tr.left + d.width / 2; G.dy = d.top - tr.top + d.height / 2; G.dr = d.width / 2;
    G.dist = Math.max(0, G.door - G.w * .5); G.extra = G.h * 1.1;
    wins.forEach(o => { const b = o.w.getBoundingClientRect(); o.x = b.left - tr.left + b.width / 2; });
    gs.style.height = (wide() ? G.dist * .92 : G.dist * 1.25) + G.h + G.extra + 'px';
  }
  scene('#garden', p => {
    if (!G.w) return; const run = (gs.offsetHeight - G.h - G.extra) / (gs.offsetHeight - G.h), t = span(p, 0, run), x = -G.dist * t;
    track.style.transform = `translate3d(${x}px,0,0)`;
    wins.forEach(o => { const u = clamp((o.x + x) / G.w * 2 - 1, -1.3, 1.3); if (Math.abs(u) < 1.3) o.im.style.transform = `translate3d(${(-u * 8.5).toFixed(2)}%,0,0) scale(1.02)`; });
    $('.b1').style.translate = `${t * 26}vw 0`; $('.b2').style.translate = `${(t - .5) * 34}vw 0`;
    const o = eio(span(p, run, 1)); dark.style.clipPath = o > 0 ? `circle(${mix(G.dr * .99, Math.hypot(G.w, G.h) * .62, o)}px at 50% ${G.dy}px)` : 'circle(0 at 50% 50%)';
  });

  /* 5. меню: кирпичи ложатся в ряд */
  function bricksIn() {
    const all = $$('.brick'); gsap.set(all, { opacity: 0 });
    const io = new IntersectionObserver(es => {
      let k = 0;
      es.forEach(e => {
        const b = e.target, above = e.boundingClientRect.bottom < 0; if (!e.isIntersecting && !above) return; io.unobserve(b);
        if (above) { gsap.set(b, { clearProps: 'opacity' }); return; }
        gsap.fromTo(b, { transformPerspective: 900, y: -90, z: 220, rotateX: gsap.utils.random(-38, -14), rotateZ: gsap.utils.random(-7, 7), opacity: 0 }, { y: 0, z: 0, rotateX: 0, rotateZ: 0, opacity: 1, duration: .6, delay: Math.min(k++ * .045, .4), ease: 'back.out(1.35)', clearProps: 'transform,opacity' });
      });
    }, { threshold: .05 });
    all.forEach(b => io.observe(b));
    gsap.from('.cover-mark, .menu-title h2, .menu-title p, .search', { y: 60, opacity: 0, duration: .8, stagger: .08, ease: 'power3.out', scrollTrigger: { trigger: '.menu-head', start: 'top 82%' } });
    $$('.cat h3 i').forEach(i => gsap.from(i, { scale: 1.5, rotate: -14, opacity: 0, duration: .7, ease: 'power4.out', scrollTrigger: { trigger: i, start: 'top 88%' } }));
    ScrollTrigger.create({ trigger: '.cats', start: 'top 70px', endTrigger: '#menu', end: 'bottom 90px', toggleClass: { targets: root, className: 'in-menu' } });
    const links = new Map($$('.cats a').map(a => [a.hash.slice(1), a]));
    $$('.cat').forEach(c => ScrollTrigger.create({ trigger: c, start: 'top 45%', end: 'bottom 45%', onToggle: s => { const a = links.get(c.id); a.classList.toggle('on', s.isActive); if (s.isActive) { const n = $('.cats'); n.scrollTo({ left: a.offsetLeft - n.clientWidth / 2 + a.offsetWidth / 2, behavior: 'smooth' }); } } }));
  }

  /* 6. окно-четырёхлистник открывает зал */
  const lens = $('.lens'), lp = $$('.lens-lines path'), lt = $$('.lens-lines text'), li6 = $('img', lens), ht = $$('.hall-text > *'), fa = $$('.facts li');
  const quat = (cx, cy, r) => { const a = r * .5; return `M${cx - a} ${cy - a}A${a} ${a} 0 0 1 ${cx + a} ${cy - a}A${a} ${a} 0 0 1 ${cx + a} ${cy + a}A${a} ${a} 0 0 1 ${cx - a} ${cy + a}A${a} ${a} 0 0 1 ${cx - a} ${cy - a}Z`; };
  const rf = (cx, cy, r) => quat(+cx.toFixed(1), +cy.toFixed(1), +r.toFixed(1));
  scene('#hall', p => {
    const w = vw(), h = vh(), hz = w > h, r0 = hz ? h * .21 : w * .25, gap = r0 * 1.12, open = eio(span(p, .06, .24)), grow = ei(span(p, .24, .52)), R = r0 * mix(1, Math.hypot(w, h) / r0 * 1.1, grow);
    const join = eio(span(p, .1, .34)), off = gap * (1 - join * .55) * (1 + grow * 2), c = [[w / 2 - (hz ? off : 0), h / 2 - (hz ? 0 : off)], [w / 2 + (hz ? off : 0), h / 2 + (hz ? 0 : off)]];
    lens.style.clipPath = open <= 0 ? 'circle(0)' : `path("${c.map(k => rf(k[0], k[1], R * open)).join('')}")`;
    lp.forEach((l, i) => { l.setAttribute('d', rf(c[i][0], c[i][1], R * 1.1)); l.style.opacity = 1 - span(p, .34, .46); });
    lt.forEach((t, i) => { t.setAttribute('x', c[i][0]); t.setAttribute('y', c[i][1]); t.setAttribute('font-size', r0 * .95); t.style.opacity = 1 - span(p, .05, .12); });
    li6.style.transform = `scale(${mix(1.45, 1.04, eo(span(p, .06, .62)))})`; lens.style.setProperty('--dim', span(p, .42, .58));
    ht.forEach((e, i) => { const t = eo(span(p, .5 + i * .025, .6 + i * .025)); e.style.opacity = t; e.style.translate = `0 ${(1 - t) * 70}px`; });
    fa.forEach((e, i) => { const t = eo(span(p, .53 + i * .015, .61 + i * .015)); e.style.opacity = t; e.style.translate = `${(1 - t) * 80}px 0`; });
  });

  /* 7. фасад складывается из плиток */
  const fc = $('#facade'), fx = fc.getContext('2d'), fi = $('.facade-img'), F = { tiles: [], p: -1 }, ban = $('.banner'), place = $('#place');
  function layFacade() {
    const w = vw(), h = vh(), d = Math.min(devicePixelRatio || 1, 1.5); fc.width = w * d; fc.height = h * d; F.d = d;
    const tw = w > 760 ? 104 : 64, th = tw * .34; F.tw = tw; F.th = th; F.tiles = []; let s = 77; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
    const rows = Math.ceil(h / th), cols = Math.ceil(w / tw) + 1;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) F.tiles.push({ x: (c - (r % 2) * .5) * tw, y: r * th, t: (1 - r / rows) * .56 + rnd() * .14, a: (rnd() - .5) * 3, dx: (rnd() - .5) * w * .5, dy: -h * (.35 + rnd() * .5) });
    const iw = fi.naturalWidth || 1440, ih = fi.naturalHeight || 1330, k = Math.max(w / iw, h / ih); F.k = k; F.ox = (iw * k - w) * (w > h ? .5 : .42); F.oy = (ih * k - h) * (w / h > 2 ? .56 : .4); F.p = -1;
  }
  function drawFacade(b) {
    if (!fi.complete || !fi.naturalWidth) return; if (Math.abs(b - F.p) < 1e-5) return; F.p = b;
    const { d, tw, th, k, ox, oy } = F; fx.setTransform(d, 0, 0, d, 0, 0); fx.clearRect(0, 0, fc.width, fc.height);
    if (b >= 1) { fx.drawImage(fi, -ox, -oy, fi.naturalWidth * k, fi.naturalHeight * k); return; }
    for (const t of F.tiles) {
      const q = span(b, t.t, t.t + .3); if (q <= 0) continue; const e = eo(q), n = 1 - e, sx = (t.x + ox) / k, sy = (t.y + oy) / k;
      const cx = t.x + tw / 2 + t.dx * n, cy = t.y + th / 2 + t.dy * n * n, sc = 1 + n * 1.1;
      fx.globalAlpha = Math.min(1, q * 9); fx.setTransform(d * sc * Math.cos(t.a * n), d * sc * Math.sin(t.a * n), -d * sc * Math.sin(t.a * n), d * sc * Math.cos(t.a * n), cx * d, cy * d);
      fx.drawImage(fi, sx, sy, tw / k, th / k, -tw / 2, -th / 2, tw + .6, th + .6);
      if (n > .01) { fx.globalAlpha *= Math.min(1, n * 1.15); fx.fillStyle = '#a5382b'; fx.fillRect(-tw / 2, -th / 2, tw, th); }
    }
    fx.globalAlpha = 1;
  }
  let fp = 0; scene('#place', p => {
    fp = span(p, .01, .3); drawFacade(fp); const t = eio(span(p, .29, .42)); ban.style.transform = `translate3d(0,${(t - 1) * 108}%,0)`; ban.style.visibility = t > 0 ? 'visible' : 'hidden';
    place.classList.toggle('live', p > .24);
  });
  fi.loading = 'eager'; fi.addEventListener('load', () => { layFacade(); drawFacade(fp); });

  /* 8. стена закрывается */
  const endS = $('#end'), endA = $('.end-awning'); let ep = 0;
  scene('#end', p => {
    ep = p; if (wall && wall.state.mode === 'end') { wall.state.build = span(p, .01, .58); wall.state.ink = span(p, .56, .74); wall.state.gate = 0; wall.state.cam = 0; }
    endA.style.transform = `translate3d(0,${(1 - eio(span(p, .56, .76))) * 110}%,0)`; endS.classList.toggle('live', p > .4);
    if (root.classList.contains('no-gl')) { $('#end .stage').style.clipPath = `inset(${(1 - span(p, .02, .52)) * 100}% 0 0 0)`; $('#end .sign-medal').style.opacity = span(p, .5, .7); }
  });
  const slotE = $('#end .wall-slot');
  let endOn = false;
  function moveWall() {
    if (!wall) return; const top = endS.getBoundingClientRect().top, toEnd = top < vh() * 1.2; endOn = top < vh(); const want = toEnd ? slotE : glSlot;
    if (cv.parentNode !== want) {
      want.append(cv); wall.mode(toEnd ? 'end' : 'hero'); const S = wall.state;
      if (toEnd) { S.build = span(ep, .01, .58); S.ink = span(ep, .56, .74); S.gate = S.cam = 0; } else { S.build = intro.build; S.ink = intro.ink; gate(gp); }
    }
  }

  /* указатель толкает кирпичи */
  let pt = 0;
  addEventListener('pointermove', e => { if (wall && e.pointerType !== 'touch') { wall.pointer(e.clientX / innerWidth * 2 - 1, e.clientY / vh() * 2 - 1, true); clearTimeout(pt); pt = setTimeout(() => wall.pointer(e.clientX / innerWidth * 2 - 1, e.clientY / vh() * 2 - 1, false), 2600); } }, { passive: true });
  addEventListener('pointerdown', e => { if (wall && cv.style.visibility === 'visible' && !e.target.closest('a,button,dialog')) wall.knock(e.clientX / innerWidth * 2 - 1, e.clientY / vh() * 2 - 1); }, { passive: true });

  /* ---------- лепестки сакуры ---------- */
  const pc = $('#petals'), px = pc.getContext('2d'), petals = []; let pOn = 0, lastY = 0, wind = 0;
  function layPetals() {
    const d = Math.min(devicePixelRatio || 1, 1.5); pc.width = vw() * d; pc.height = innerHeight * d; pc._d = d; const n = vw() > 760 ? 34 : 16; petals.length = 0;
    for (let i = 0; i < n; i++) petals.push({ x: Math.random() * vw(), y: Math.random() * innerHeight, z: .5 + Math.random() * .9, a: Math.random() * 6, s: Math.random() * 6, v: .4 + Math.random() * .6 });
  }
  function drawPetals(dt, time) {
    const y = scrollY; wind += ((y - lastY) * .5 - wind) * .08; lastY = y;
    const inHall = gp > .42 && gp < 1 && live.gate, inGarden = live.garden, want = inHall ? 1 - span(gp, .8, .95) : inGarden ? 1 : 0; pOn += (want - pOn) * Math.min(1, dt * 3);
    if (pOn < .02) { if (pc._dirty) { px.clearRect(0, 0, pc.width, pc.height); pc._dirty = 0; } return; }
    const d = pc._d, w = vw(), h = innerHeight; px.setTransform(d, 0, 0, d, 0, 0); px.clearRect(0, 0, w, h); pc._dirty = 1;
    for (const f of petals) {
      f.y += (26 + 40 * f.z) * f.v * dt - wind * f.z * .5; f.x += (Math.sin(time * .8 + f.s) * 22 + 16 * f.z) * dt - (inGarden ? wind * f.z * .55 : 0); f.a += dt * f.v * 1.4;
      if (f.y > h + 20) { f.y = -20; f.x = Math.random() * w; } if (f.y < -30) f.y = h + 10; if (f.x > w + 30) f.x = -20; if (f.x < -30) f.x = w + 20;
      const s = 11 * f.z; px.save(); px.translate(f.x, f.y); px.rotate(f.a); px.scale(1, .35 + .65 * Math.abs(Math.cos(time * f.v * 1.3 + f.s))); px.globalAlpha = pOn * .92 * (inHall && f.y > h * .66 && f.x < 820 ? 1 - span(gp, .52, .6) * .88 : 1); px.fillStyle = f.z > 1 ? '#f3b3c3' : '#e98fa6';
      px.beginPath(); px.moveTo(0, s); px.bezierCurveTo(-s * 1.05, s * .3, -s * .8, -s, -s * .12, -s * .82); px.lineTo(0, -s * .6); px.lineTo(s * .12, -s * .82); px.bezierCurveTo(s * .8, -s, s * 1.05, s * .3, 0, s); px.fill(); px.restore();
    }
  }

  /* ---------- занавес из кирпичей для переходов по ссылкам ---------- */
  const curt = $('.curtain'); let busy = false;
  function target(id) {
    const e = $(id); if (!e) return 0; const top = e.getBoundingClientRect().top + scrollY, len = e.offsetHeight - vh();
    if (id === '#hall') return top + len * .72; if (id === '#place') return top + len * .52; if (e.classList.contains('cat')) return top - 66; return top;
  }
  function jump(id) {
    if (busy) return; busy = true; const w = innerWidth, h = innerHeight, bw = w > 760 ? w / 9 : w / 4, bh = bw * .36, rows = Math.ceil(h / bh), cols = Math.ceil(w / bw) + 1, tones = ['#a5382b', '#97301f', '#b04334', '#8f2c1c', '#ad4031'];
    curt.innerHTML = ''; const fr = document.createDocumentFragment();
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const i = document.createElement('i'); i.style.cssText = `left:${(c - (r % 2) * .5) * bw}px;top:${r * bh}px;width:${bw - 5}px;height:${bh - 5}px;--c:${tones[(r * 7 + c * 3) % 5]}`; i.dataset.r = r; fr.append(i); }
    curt.append(fr); const it = [...curt.children], dl = i => (rows - it[i].dataset.r) / rows * .3 + Math.random() * .12; curt.style.visibility = 'visible';
    gsap.timeline({ onComplete: () => { curt.style.visibility = 'hidden'; curt.innerHTML = ''; busy = false; } })
      .fromTo(it, { y: -h * .7, rotate: () => Math.random() * 40 - 20, opacity: 0 }, { y: 0, rotate: 0, opacity: 1, duration: .38, ease: 'power3.out', delay: i => dl(i) })
      .add(() => { const y = target(id); if (lenis) { lenis.scrollTo(y, { immediate: true, force: true }); } else scrollTo(0, y); ScrollTrigger.update(); const e = $(id); if (e && !e.classList.contains('scene')) { e.setAttribute('tabindex', '-1'); e.focus({ preventScroll: true }); } })
      .to(it, { y: h * .8, rotate: () => Math.random() * 60 - 30, duration: .5, ease: 'power2.in', delay: i => .12 + dl(i) * .8 }, '+=.08');
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]'); if (!a) return; e.preventDefault(); const id = a.getAttribute('href');
    if (a.closest('.cats')) { if (q.value) { q.value = ''; q.dispatchEvent(new Event('input')); } const y = target(id); lenis ? lenis.scrollTo(y, { duration: 1.1 }) : scrollTo({ top: y, behavior: 'smooth' }); } else jump(id);
  });

  /* ---------- размеры ---------- */
  function layout() { layGlyphs(); T.tab = 0; layTable(); layGarden(); layFacade(); layPetals(); if (wall) wall.resize(dims()); }
  let rw = innerWidth, rh = innerHeight, rt = 0;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (touch && innerWidth === rw && Math.abs(innerHeight - rh) < 160) return; rw = innerWidth; rh = innerHeight; layout(); ScrollTrigger.refresh(); }, 160); });

  /* ---------- запуск ---------- */
  let prev = 0, slow = 0, seen = 0;
  /* если стена рисуется медленно, снижаем качество, а не плавность */
  function pace(d) {
    if (d > .4) return; seen++; slow += d; if (seen < 24) return;
    const avg = slow / seen; seen = slow = 0; if (avg > .034 && wall.quality() < 2) wall.quality(avg > .07 ? 2 : wall.quality() + 1);
  }
  gsap.ticker.add(time => {
    const gap = time - prev, dt = Math.min(.05, gap); prev = time; const v = (scrollY - lastY);
    if (live.gate && gp < .2) sw.forEach((s, i) => { s.v += (-s.a * 26 * s.k - s.v * 1.5 + v * 1.1 + Math.sin(time * 1.1 * s.k + i) * 3) * dt; s.a = clamp(s.a + s.v * dt * 4, -26, 26); lan[i].style.transform = `rotate(${s.a.toFixed(2)}deg)`; });
    moveWall();
    if (wall) { const inHero = wall.state.mode === 'hero'; if (inHero) { wall.state.build = intro.build; wall.state.ink = intro.ink; } const vis = inHero ? gp < .62 : endOn; cv.style.visibility = vis ? 'visible' : 'hidden'; if (vis) { wall.render(time); pace(gap); } }
    drawPetals(dt, time);
  });
  fonts.then(() => {
    useWall(); layout(); bricksIn(); ScrollTrigger.refresh(); root.classList.add('ready');
    const go = () => { intro.build = intro.ink = 1; intro.awn = 0; gate(gp); };
    if (location.hash && $(location.hash)) { go(); const y = target(location.hash); lenis ? lenis.scrollTo(y, { immediate: true, force: true }) : scrollTo(0, y); }
    else if (scrollY > 40) go();
    else introTl = gsap.timeline().to(intro, { build: 1, duration: 1.9, ease: 'power1.inOut' }).to(intro, { ink: 1, duration: .7, ease: 'power2.out' }, 1.45).to(intro, { awn: 0, duration: .9, ease: 'back.out(1.2)', onUpdate: () => gate(gp) }, 1.75);
    addEventListener('load', () => { layout(); ScrollTrigger.refresh(); });
    if (document.readyState === 'complete') setTimeout(() => { layGarden(); ScrollTrigger.refresh(); }, 300);
  });
  window.KS = { jump, target, wall: () => wall, skip: () => introTl && introTl.progress(1) };
})();
