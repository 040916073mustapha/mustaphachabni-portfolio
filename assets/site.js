const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (v, a, b) => clamp((v - a) / (b - a)), ease = t => t * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t;
let play = root.classList.contains('play');

/* ---- language: English lives in index.html ---- */
const T = window.TEXT;
$$('[data-t]').forEach(e => { T.en[e.dataset.t] ??= e.textContent; });
$$('[data-t-alt]').forEach(e => { T.en[e.dataset.tAlt] ??= e.alt; });
let lang = 'en';
const store = { get() { try { return localStorage.getItem('lang'); } catch { return null; } }, set(v) { try { localStorage.setItem('lang', v); } catch {} } };
function setLang(l) {
  lang = T[l] ? l : 'en'; root.lang = lang; root.dir = lang === 'ar' ? 'rtl' : 'ltr'; document.title = T[lang].title;
  $$('[data-t]').forEach(e => { e.textContent = T[lang][e.dataset.t]; });
  $$('[data-t-alt]').forEach(e => { e.alt = T[lang][e.dataset.tAlt]; });
  $$('.langs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === lang));
  resetChat(); measure(); wake(true);
}

/* ---- the film ----
   u = screens scrolled. Each row: u, x and y (share of the screen), size, rx, ry, rz, how far the watch opens.
   x is counted from the reading edge, so the Arabic page mirrors itself. */
const WIDE = [
  [1.15, .74, .52, 1.62, -.86, .34, .30, 0], [2.20, .755, .54, 1.36, -.62, .10, .16, 0],
  [2.75, .72, .50, 1.04, -.16, -.22, .02, 0], [3.75, .72, .50, 1.00, -.04, .10, 0, 0],
  [4.35, .715, .55, .66, .30, -1.02, 0, 1], [5.45, .715, .55, .68, .24, -.86, 0, 1],
  [6.00, .72, .50, 1.00, -.12, -.24, 0, 0], [7.25, .72, .50, 1.04, -.06, .16, 0, 0],
  [8.05, .71, .50, 1.00, -.22, .36 + Math.PI * 2, .06, 0], [9.00, .71, .50, 1.06, -.16, .16 + Math.PI * 2, .03, 0]];
const TALL = WIDE.map(([u, , , r, ...a], i) => [u, i < 2 ? .56 : .5, i === 4 || i === 5 ? .33 : .305, r * (i < 2 ? .92 : i === 4 || i === 5 ? .86 : .96), ...a]);
const FIRST = 8, film = $('.film'), stage = $('.stage'), opening = $('.opening'), portrait = $('.portrait'), hello = $('.hello'), day = $('.day'), bar = $('.bar');
const jobs = $('.jobs'), tags = $$('span', jobs), read = $('.read'), rB = $('b', read), rS = $('span', read), end = $('.end');
const beats = $$('.beat').map(el => ({ el, a: +el.dataset.in, b: +el.dataset.out, o: -1 }));
const canvas = $('#watch'), slotFilm = $('#slot-film'), slotEnd = $('#slot-end');
let W = 1, H = 1, w0 = { x: 0, y: 0, r: 1 }, shown = 0, watch = null, raf = 0, waiting = null, home = null, dirty = true, t0 = 0;

function measure() {
  if (!play) return;
  W = stage.clientWidth; H = stage.clientHeight;
  w0 = { x: portrait.offsetLeft + portrait.offsetWidth * .272, y: portrait.offsetTop + portrait.offsetHeight * .669, r: portrait.offsetWidth * .052 };
  dirty = true;
}
function pose(u) {
  const K = W > H ? WIDE : TALL, B = W > H ? Math.min(H * .355, W * .225) : Math.min(W * .37, H * .215);
  let i = 0; while (i < K.length - 2 && u > K[i + 1][0]) i++;
  const a = K[i], b = K[i + 1], t = ease(seg(u, a[0], b[0])), p = a.map((v, j) => mix(v, b[j], t));
  return { x: (lang === 'ar' && W > H ? 1 - p[1] : p[1]) * W, y: p[2] * H, r: p[3] * B, rx: p[4], ry: p[5], rz: p[6], open: p[7] };
}
const label = (cls, b, s) => { const k = cls + b + s; if (label.k !== k) { label.k = k; read.className = 'read ' + cls; rB.textContent = b; rS.textContent = s; } };
const hour = (h, cls) => { const i = Math.min(23, Math.floor(h)); label(cls, String((FIRST + i) % 24).padStart(2, '0') + ':00', T[lang].tasks[Math.floor(i / 2)]); };

function place(where) {               // one canvas, two places: the film and the contact
  if (home === where && !dirty) return;
  home = where; dirty = false; if (canvas.parentNode !== where) where.append(canvas);
  const w = where.clientWidth, h = where.clientHeight; watch.size(w, h, Math.min(devicePixelRatio || 1, w < 700 ? 2 : 1.75));
}

function frame(now) {
  raf = 0;
  const f = film.getBoundingClientRect(), max = film.offsetHeight / H - 1, want = clamp(-f.top / H, 0, max);
  shown += (want - shown) * (frame.jump ? 1 : .16); frame.jump = false; if (Math.abs(want - shown) < .0012) shown = want;
  const u = shown, inFilm = f.bottom > 0, e = end.getBoundingClientRect(), inEnd = e.top < innerHeight && e.bottom > 0;
  if (inFilm) drawFilm(u, now); else if (inEnd && watch) drawEnd(e, now);
  // it keeps running while something moves on its own
  if (shown !== want || (watch && ((inFilm && u > .5) || inEnd))) wake();
}
function wake(jump) { if (jump) frame.jump = true; if (play && !raf) raf = requestAnimationFrame(frame); }

function drawFilm(u, now) {
  const s1 = pose(Math.max(u, 1.15)), dive = ease(seg(u, .08, 1.12)), k = Math.exp(dive * Math.log(s1.r / w0.r));
  const x = mix(w0.x, s1.x, dive), y = mix(w0.y, s1.y, dive);
  portrait.style.transform = `translate(${x - w0.x}px,${y - w0.y}px) scale(${k})`;
  const cross = seg(k, 2.1, 3.3);     // his watch gives way to the drawn one before the photo goes soft
  portrait.style.opacity = watch ? 1 - seg(k, 2.9, 5) : 1 - seg(u, .8, 1.1);
  hello.style.opacity = 1 - seg(u, .04, .3);
  opening.style.visibility = u > 1.2 ? 'hidden' : 'visible';

  const fill = seg(u, 1.3, 3.7) * 24, free = seg(u, 6, 7.2) * 24, white = seg(u, 7.42, 7.72), t = now / 1000;
  day.style.visibility = white ? 'visible' : 'hidden'; day.style.clipPath = white < 1 ? `circle(${Math.hypot(W, H) * white * white}px at ${s1.x}px ${s1.y}px)` : 'none'; bar.classList.toggle('ink', white > .72);
  if (watch) {
    place(slotFilm); canvas.style.opacity = cross;
    if (cross > 0) {
      const run = u > 4 ? t * .22 : 0, idle = Math.sin(t * .6) * .03;
      const flipped = Math.cos(s1.ry) < 0 ? null : s1.ry > Math.PI;
      if (flipped !== null) drawFilm.white = flipped ? 1 : 0;
      watch.draw({ ...s1, x, y, r: w0.r * k, ry: s1.ry + idle, fill, free, day: free > 0 ? FIRST + free + seg(u, 7.25, 8.1) * (2 + 1 / 6) : FIRST + fill, sec: waiting != null ? waiting / 60 : u > 4 ? t / 60 : fill * 1.5, run, white: 0, tint: seg(u, 3.9, 4.3) * (1 - seg(u, 7.2, 7.4)), ...(white || drawFilm.white ? { white: drawFilm.white ? Math.max(.51, white) : 0 } : {}) });
      const jo = seg(u, 4.2, 4.4) * (1 - seg(u, 5.5, 5.62)); jobs.style.opacity = jo;
      if (jo) watch.jobs().forEach(([a, b], i) => { tags[i].style.transform = `translate(${a}px,${b}px) translateY(-100%)`; tags[i].style.setProperty('--h', `${Math.max(20, b - (s1.y - s1.r * 1.42) + [30, 0, -30][i])}px`); });
    } else jobs.style.opacity = 0;
  }
  if (u < 5) hour(fill, ''); else hour(free, 'done');
  read.style.opacity = Math.max(seg(u, 1.3, 1.45) * (1 - seg(u, 3.75, 3.9)), seg(u, 5.95, 6.1) * (1 - seg(u, 7.2, 7.32)));
  beats.forEach(b => {
    const o = seg(u, b.a, b.a + .14) * (1 - seg(u, b.b - .14, b.b));
    if (o !== b.o) { b.o = o; b.el.style.opacity = o; b.el.style.visibility = o ? 'visible' : 'hidden'; }
  });
}
function drawEnd(e, now) {
  place(slotEnd); canvas.style.opacity = 1;
  const w = slotEnd.clientWidth, h = slotEnd.clientHeight, q = clamp((innerHeight - e.top) / (innerHeight + e.height)) - .5, [hh, mm, ss] = clock(), ms = Date.now() % 1000 / 1000, d = hh + mm / 60 + ss / 3600;
  const past = (d - FIRST + 24) % 24;
  watch.draw({ x: w * .5, y: h * .5, r: Math.min(w * .37, h * .33), rx: -.18 - q * .3, ry: (lang === 'ar' && W > H ? -1 : 1) * (.32 - q * .5) + Math.sin(now / 1700) * .02, rz: 0, open: 0, fill: past, free: 0, day: d, sec: (ss + ms) / 60, run: now / 9000, white: 0, tint: 0 });
}

if (play) {
  addEventListener('scroll', () => wake(), { passive: true });
  addEventListener('resize', () => { measure(); wake(true); });
  beats.forEach(b => b.el.addEventListener('focusin', () => { if (b.o < .5) scrollTo(0, film.offsetTop + (b.a + .4) * H); }));
  hello.addEventListener('focusin', () => { if (shown > .4) scrollTo(0, 0); });
}
// the bar steps aside while reading down
let lastY = scrollY;
addEventListener('scroll', () => {
  const y = scrollY, past = play ? y > film.offsetTop + film.offsetHeight - innerHeight + 4 : y > 40;
  bar.classList.toggle('solid', past); if (past) bar.classList.remove('ink');
  if (Math.abs(y - lastY) > 6) { bar.classList.toggle('away', past && y > lastY); lastY = y; }
}, { passive: true });

/* ---- 17 real seconds ---- */
const chat = $('.chat'), state = $('.state', chat), send = $('button', chat);
let timer = 0;
function resetChat() { clearInterval(timer); waiting = null; chat.dataset.state = 'idle'; send.disabled = false; send.textContent = T[lang].send; state.textContent = T[lang].example; }
send.addEventListener('click', () => {
  resetChat(); chat.dataset.state = 'wait'; send.disabled = true; $('.in', chat).classList.add('pop'); state.setAttribute('aria-live', 'off');
  const from = performance.now();
  const step = () => {
    const t = (performance.now() - from) / 1000; waiting = Math.min(17, t);
    const s = `${T[lang].typing} ${Math.floor(waiting)} ${T[lang].sec}`; if (state.textContent !== s) state.textContent = s; wake();
    if (t < 17) return;
    clearInterval(timer); chat.dataset.state = 'done'; $('.out', chat).classList.add('pop'); state.textContent = T[lang].after; send.disabled = false; send.textContent = T[lang].again;
  };
  step(); timer = setInterval(step, 50);
});

/* ---- the time in Tlemcen, and the visitor's own ---- */
const parts = tz => new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
const there = parts('Africa/Algiers'), here = parts(undefined), clock = (f = there) => f.format(new Date()).split(':').map(Number);
const two = ([h, m]) => `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
function tell() { const a = two(clock()), b = two(clock(here)); $('#t-tlm').textContent = a; $('#t-you').textContent = b; $('.you').hidden = a === b; }
tell(); setInterval(tell, 1000);

/* ---- menu ---- */
const sheet = $('#sheet'), mb = $('.menu-btn');
const menu = on => { sheet.hidden = !on; mb.setAttribute('aria-expanded', on); document.body.classList.toggle('lock', on); (on ? $('button', sheet) : mb).focus({ preventScroll: true }); };
mb.addEventListener('click', () => menu(true));
sheet.addEventListener('click', e => { if (e.target.closest('a,button')) menu(false); });
addEventListener('keydown', e => { if (e.key === 'Escape' && !sheet.hidden) menu(false); });

$$('.langs button').forEach(b => b.addEventListener('click', () => { store.set(b.dataset.lang); setLang(b.dataset.lang); }));
setLang(new URLSearchParams(location.search).get('lang') || store.get() || (navigator.languages || []).map(l => l.slice(0, 2)).find(l => T[l]) || 'en');
document.fonts?.ready.then(() => { measure(); wake(true); });
addEventListener('load', () => { measure(); wake(true); });

/* ---- the 3D watch arrives after the first screen ---- */
if (play) (async () => {
  try {
    const pic = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
    const [{ createWatch }, wolf, maison] = await Promise.all([import('./watch.js'), pic('logo.png'), pic('assets/img/maison-rc.svg'), document.fonts?.load('700 40px Archivo')]);
    watch = await createWatch(canvas, { wolf, maison }); measure(); wake(true);
  } catch (err) {                       // no 3D on this device: the story stays, in plain reading order
    console.warn('3D watch unavailable', err); play = false; root.classList.remove('play');
    [opening, portrait, hello, read, ...beats.map(b => b.el)].forEach(n => n.removeAttribute('style'));
  }
})();
