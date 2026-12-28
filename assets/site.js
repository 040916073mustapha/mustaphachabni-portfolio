(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement, play = root.classList.contains('play');
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const seg = (v, a, b) => clamp((v - a) / (b - a));
  const ease = t => t * t * (3 - 2 * t);

  /* ---- language ---- */
  const T = window.TEXT;
  $$('[data-t]').forEach(e => { T.en[e.dataset.t] ??= e.textContent; });
  $$('[data-t-alt]').forEach(e => { T.en[e.dataset.tAlt] ??= e.alt; });
  let lang = 'en';
  const store = { get() { try { return localStorage.getItem('lang'); } catch { return null; } }, set(v) { try { localStorage.setItem('lang', v); } catch {} } };
  function setLang(l) {
    lang = T[l] ? l : 'en';
    root.lang = lang; root.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.title = T[lang].title;
    $$('[data-t]').forEach(e => { e.textContent = T[lang][e.dataset.t]; });
    $$('[data-t-alt]').forEach(e => { e.alt = T[lang][e.dataset.tAlt]; });
    $$('.langs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === lang));
    resetChat(); measure(); draw(true);
  }

  /* ---- the dial ---- */
  const NS = 'http://www.w3.org/2000/svg';
  const add = (p, n, a, txt) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); if (txt != null) e.textContent = txt; p.append(e); return e; };
  const pt = (r, deg) => { const a = (deg - 90) * Math.PI / 180; return [(r * Math.cos(a)).toFixed(2), (r * Math.sin(a)).toFixed(2)]; };
  const ring = (r0, r1, a, b) => { const p = pt(r1, a), q = pt(r1, b), s = pt(r0, b), t = pt(r0, a); return `M${p}A${r1} ${r1} 0 0 1 ${q}L${s}A${r0} ${r0} 0 0 0 ${t}Z`; };
  const dial = $('.dial'), read = $('.read'), rB = $('b', read), rS = $('span', read);
  const INNER = 270, OUTER = 448, BOX = 560, FIRST = 8, secs = [];
  for (let i = 0; i < 96; i++) { const a = i * 3.75, big = i % 4 === 0; const [x1, y1] = pt(466, a), [x2, y2] = pt(big ? 488 : 476, a); add(dial, 'line', { x1, y1, x2, y2, class: 'tick' }); }
  for (let h = 0; h < 24; h += 2) { const [x, y] = pt(520, h * 15); add(dial, 'text', { x, y, class: 'num' }, h || 24); }
  for (let k = 0; k < 24; k++) { const a = (FIRST + k) * 15, d = ring(INNER, OUTER, a + .55, a + 14.45); add(dial, 'path', { d, class: 'slot' }); secs.push(add(dial, 'path', { d, class: 'sec' })); }
  const WR = 457, WC = 2 * Math.PI * WR;
  const wait = add(dial, 'circle', { r: WR, class: 'wait', transform: 'rotate(-90)', 'stroke-dasharray': WC, 'stroke-dashoffset': WC });
  const hand = add(dial, 'line', { x1: 0, y1: -(INNER - 26), x2: 0, y2: -500, class: 'hand' });

  /* ---- the film ---- */
  const film = $('.film'), stage = $('.stage'), opening = $('.opening'), portrait = $('.portrait'), hello = $('.hello'), maison = $('.maison'), logo = $('.mlogo'), word = $('.mlogo .word');
  const beats = $$('.beat').map(el => ({ el, a: +el.dataset.in, b: +el.dataset.out, o: -1 }));
  let vh = 1, W = 1, H = 1, cx = 0, cy = 0, R = 1, w0 = null, rc = null, shown = 0, want = 0, raf = 0, waiting = null;

  function measure() {
    if (!play) return;
    H = stage.clientHeight; W = stage.clientWidth; vh = H;
    const cs = getComputedStyle(dial);
    cx = parseFloat(cs.left); cy = parseFloat(cs.top); R = parseFloat(cs.width) / 2;
    const pl = portrait.offsetLeft, ptp = portrait.offsetTop, pw = portrait.offsetWidth, ph = portrait.offsetHeight;
    w0 = { x: pl + pw * .272, y: ptp + ph * .669, r: pw * .047 };   // the watch, in the portrait
    // the letters RC inside the logo: centre and width on screen, from the drawing's own coordinates
    const lw = parseFloat(getComputedStyle(logo).width), lh = lw * 294 / 1696;
    rc = { x: (W - lw) / 2 + lw * 1431 / 1696, y: (H - lh) / 2 + lh * 147 / 294, w: lw * 521 / 1696 };
  }
  function label(cls, b, s) {
    const key = cls + b + s; if (label.k === key) return; label.k = key;
    read.className = 'read ' + cls; rB.textContent = b; rS.textContent = s;
  }

  function draw(force) {
    if (!play || !w0) return;
    want = clamp(-film.getBoundingClientRect().top / vh, 0, film.offsetHeight / vh - 1);
    shown += (want - shown) * (force ? 1 : .2);
    if (Math.abs(want - shown) < .0015) shown = want;
    const u = shown;

    // 1. Into the watch
    const dive = ease(seg(u, .12, 1.35)), s = Math.exp(dive * Math.log(R / w0.r));
    portrait.style.transform = `translate(${(cx - w0.x) * dive}px,${(cy - w0.y) * dive}px) scale(${s})`;
    portrait.style.opacity = 1 - seg(u, .85, 1.25);
    hello.style.opacity = 1 - seg(u, .05, .42);
    opening.style.setProperty('--lit', 1 - seg(u, .3, 1));   // the studio light goes out as we dive
    opening.style.visibility = u > 1.4 ? 'hidden' : 'visible';

    // 2. The day fills, then empties
    const fill = seg(u, 1.75, 4.75) * 24, free = seg(u, 7.15, 8.95) * 24;
    secs.forEach((e, k) => { e.style.opacity = clamp(fill - k) * (1 - clamp(free - k)); });
    const h = free > 0 ? free : fill;
    hand.setAttribute('transform', `rotate(${(FIRST + h) * 15})`);
    hand.classList.toggle('rc', u > 5.4);

    // 3. Maison RC opens from the centre of the dial
    const inner = R * INNER / BOX, far = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy)) + 4;
    const o1 = ease(seg(u, 9.75, 10.15)), o2 = seg(u, 10.15, 11), rad = inner * o1 + (far - inner) * o2 * o2;
    maison.style.visibility = rad > 0 ? 'visible' : 'hidden';
    maison.style.clipPath = rad >= far ? 'none' : `circle(${rad}px at ${cx}px ${cy}px)`;
    // "Maison" leaves, the two letters stay and take the place of the dial
    logo.style.opacity = seg(u, 10.6, 10.95);
    word.style.opacity = 1 - seg(u, 11.55, 11.9);
    const go = ease(seg(u, 11.7, 12.65)), k = 1 + (R * 2 / rc.w - 1) * go;
    logo.style.transformOrigin = '84.4% 50%';
    logo.style.transform = `translate(${(cx - rc.x) * go}px,${(cy - rc.y) * go}px) scale(${k})`;
    const grow = Math.max(1, rad / inner);
    dial.style.transform = `scale(${Math.min(1, w0.r * s / R) * grow})`;
    dial.style.opacity = seg(u, .85, 1.2) * (1 - seg(grow, 1.25, 2.4));

    // Words in the middle
    let ro = seg(u, 1.5, 1.75) * (1 - seg(u, 9.85, 10.15));
    if (waiting != null) label('word', String(waiting).padStart(2, '0'), '');
    else if (u < 4.75) hour(fill, '');
    else if (u < 7.15) label('word', T[lang].full, '');
    else if (u < 8.95) hour(free, 'done');
    else label('word', T[lang].mine, '');
    read.style.opacity = ro;

    beats.forEach(b => {
      const o = seg(u, b.a, b.a + .16) * (1 - seg(u, b.b - .16, b.b));
      if (o !== b.o) { b.o = o; b.el.style.opacity = o; b.el.classList.toggle('on', o > .5); }
    });
    if (shown !== want) tick();
  }
  // Without the film (reduced motion), the menu goes straight to each chapter
  if (!play) [['store', beats[0].el], ['platform', beats[2].el], ['maison', maison]].forEach(([id, el]) => { $('#' + id).removeAttribute('id'); el.id = id; });

  function hour(h, cls) {
    const i = Math.min(23, Math.floor(h)), t = (FIRST + i) % 24;
    label(cls, String(t).padStart(2, '0') + ':00', T[lang].tasks[Math.floor(i / 2)]);
  }
  function tick() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw(); }); }
  if (play) {
    addEventListener('scroll', tick, { passive: true });
    addEventListener('resize', () => { measure(); draw(true); });
    // Keyboard: a link inside a chapter brings its chapter on screen
    beats.forEach(b => b.el.addEventListener('focusin', () => { if (b.o < .5) scrollTo(0, film.offsetTop + (b.a + .5) * vh); }));
    hello.addEventListener('focusin', () => { if (shown > .4) scrollTo(0, 0); });
  }

  /* ---- 17 real seconds ---- */
  const chat = $('.chat'), state = $('.state', chat), send = $('button', chat);
  let timer = 0;
  function resetChat() {
    cancelAnimationFrame(timer); waiting = null; chat.dataset.state = 'idle';
    send.disabled = false; send.textContent = T[lang].send; state.textContent = T[lang].example; wait.style.opacity = 0;
  }
  send.addEventListener('click', () => {
    resetChat(); chat.dataset.state = 'wait'; send.disabled = true; $('.in', chat).classList.add('pop');
    state.setAttribute('aria-live', 'off');
    const t0 = performance.now();
    (function run(now) {
      const t = Math.max(0, (now - t0) / 1000), n = Math.min(17, Math.floor(t));
      if (n !== waiting) { waiting = n; state.textContent = `${T[lang].typing} ${n} ${T[lang].sec}`; tick(); }
      wait.style.opacity = 1; wait.setAttribute('stroke-dashoffset', WC * (1 - clamp(t / 17)));
      if (t < 17) { timer = requestAnimationFrame(run); return; }
      chat.dataset.state = 'done'; $('.out', chat).classList.add('pop');
      state.textContent = T[lang].after; send.disabled = false; send.textContent = T[lang].again;
      setTimeout(() => { if (chat.dataset.state === 'done') { waiting = null; wait.style.opacity = 0; tick(); } }, 1800);
    })(t0);
  });

  /* ---- the time in Tlemcen ---- */
  const now = $('.now'), time = $('.end time');
  add(now, 'circle', { r: 96 });
  for (let i = 0; i < 12; i++) { const [x1, y1] = pt(80, i * 30), [x2, y2] = pt(88, i * 30); add(now, 'line', { x1, y1, x2, y2, class: 't' }); }
  const hh = add(now, 'line', { y1: 6, y2: -44, class: 'h' }), mm = add(now, 'line', { y1: 8, y2: -70, class: 'm' }), ss = add(now, 'line', { y1: 16, y2: -78, class: 's' });
  const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Algiers', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
  function clock() {
    const [h, m, s] = fmt.format(new Date()).split(':').map(Number);
    hh.setAttribute('transform', `rotate(${(h % 12) * 30 + m / 2})`); mm.setAttribute('transform', `rotate(${m * 6 + s / 10})`); ss.setAttribute('transform', `rotate(${s * 6})`);
    time.textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }
  clock(); setInterval(clock, 1000);

  /* ---- menu ---- */
  const sheet = $('#sheet'), mb = $('.menu-btn');
  const menu = on => { sheet.hidden = !on; mb.setAttribute('aria-expanded', on); document.body.classList.toggle('lock', on); (on ? $('button', sheet) : mb).focus(); };
  mb.addEventListener('click', () => menu(true));
  sheet.addEventListener('click', e => { if (e.target.closest('a,button')) menu(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !sheet.hidden) menu(false); });

  $$('.langs button').forEach(b => b.addEventListener('click', () => { store.set(b.dataset.lang); setLang(b.dataset.lang); }));
  const asked = new URLSearchParams(location.search).get('lang') || store.get() || (navigator.languages || []).map(l => l.slice(0, 2)).find(l => T[l]) || 'en';
  setLang(asked);
  document.fonts?.ready.then(() => { measure(); draw(true); });
  addEventListener('load', () => { measure(); draw(true); });
})();
