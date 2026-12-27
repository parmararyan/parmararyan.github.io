const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---- the desk: a pile of real screens that can be tidied into a grid ---- */
const desk = $('#desk'), pieces = $$('.pc', desk), btn = $('#tidy');
// natural width / height of each piece, in the order they appear
const ratio = [.48, 1.5, .48, .48, 1.5, .48, .5, .48];
const moved = new Map();
let tidy = false;

function place() {
  const W = desk.clientWidth, H = desk.clientHeight, small = W < 700;
  const base = small ? Math.min(H * .36, 190) : Math.min(H * .72, W * .2, 380);
  const size = ratio.map(r => { const h = r > 1 ? base * .62 : base; return [h * r, h]; });

  let spots;
  if (tidy) {
    const gap = small ? 12 : 18;
    const perRow = small ? [[0, 2, 3, 6], [1, 4], [5, 7]] : [[0, 1, 2, 3, 4, 5, 6, 7]];
    // shrink everything together until the widest row fits
    const widest = Math.max(...perRow.map(r => r.reduce((s, i) => s + size[i][0], 0)));
    const gaps = gap * (Math.max(...perRow.map(r => r.length)) - 1);
    const k = Math.min(1, (W - gaps) / widest, (H - 44 * perRow.length) / (perRow.length * base));
    const rowH = base * k, total = perRow.length * rowH + (perRow.length - 1) * 44;
    spots = [];
    perRow.forEach((row, n) => {
      let x = (W - row.reduce((s, i) => s + size[i][0] * k, 0) - gap * (row.length - 1)) / 2;
      const floor = (H - total) / 2 + n * (rowH + 44) + rowH;
      row.forEach(i => { const w = size[i][0] * k, h = size[i][1] * k; spots[i] = [x, floor - h, 0, w, h]; x += w + gap; });
    });
  } else {
    spots = pieces.map((p, i) => {
      let [mx, my, r] = p.dataset.m.split(',').map(Number);
      if (small) { mx = (i % 3) * 33 + (i % 2) * 6; my = Math.floor(i / 3) * 30 + (i % 3) * 5; }
      const [w, h] = size[i];
      const m = moved.get(p);
      return [m ? m[0] : Math.min(mx / 100 * W, W - w), m ? m[1] : Math.min(my / 60 * (H - h), H - h), r, w, h];
    });
  }
  pieces.forEach((p, i) => {
    const [x, y, r, w, h] = spots[i];
    p.style.setProperty('--w', w + 'px');
    p.style.setProperty('--h', h + 'px');
    p.style.transform = `translate(${x}px,${y}px) rotate(${r}deg)`;
    p._pos = [x, y, r];
  });
}

btn.onclick = () => {
  tidy = !tidy;
  if (!tidy) moved.clear();
  document.body.classList.toggle('tidied', tidy);
  btn.setAttribute('aria-pressed', tidy);
  $('.t', btn).textContent = tidy ? 'Make a mess again' : 'Tidy up my desk';
  place();
  if (tidy) burst(btn);
};

let z = 10;
pieces.forEach(p => {
  let start, dragged = false, lx, ly, lt, vx = 0, vy = 0;
  p.addEventListener('pointerdown', e => {
    dragged = false;
    if (tidy || e.button) return;
    start = [e.clientX, e.clientY, ...p._pos];
    lx = e.clientX; ly = e.clientY; lt = e.timeStamp; vx = vy = 0;
    p.setPointerCapture(e.pointerId);
    p.style.zIndex = ++z;
  });
  p.addEventListener('pointermove', e => {
    if (!start) return;
    const dx = e.clientX - start[0], dy = e.clientY - start[1];
    if (!dragged && Math.hypot(dx, dy) < 5) return;
    dragged = true; p.classList.add('drag');
    const dt = Math.max(8, e.timeStamp - lt) / 16;
    vx = (e.clientX - lx) / dt; vy = (e.clientY - ly) / dt;
    lx = e.clientX; ly = e.clientY; lt = e.timeStamp;
    const x = start[2] + dx, y = start[3] + dy;
    moved.set(p, [x, y]); p._pos = [x, y, start[4]];
    p.style.transform = `translate(${x}px,${y}px) rotate(${start[4]}deg)`;
  });
  const drop = e => {
    const thrown = start && dragged && !reduced && e.timeStamp - lt < 80;
    start = null; p.classList.remove('drag');
    if (thrown) fling(p, vx, vy);
  };
  p.addEventListener('pointerup', drop);
  p.addEventListener('pointercancel', drop);
  p.addEventListener('click', e => { if (dragged) e.preventDefault(); });
  p.addEventListener('dragstart', e => e.preventDefault());
});
/* first paint: the screens fall onto the desk */
let dropped = false;
new ResizeObserver(() => {
  place();
  if (dropped) return;
  dropped = true;
  if (reduced) return;
  pieces.forEach((p, i) => p.animate(
    [{ translate: '0 -110vh', rotate: (i % 2 ? 40 : -40) + 'deg' }, { translate: '0 0', rotate: '0deg' }],
    { duration: 900, delay: 150 + i * 90, easing: 'cubic-bezier(.3,1.25,.5,1)', fill: 'backwards' }));
}).observe(desk);

/* throw a screen and it slides, bounces off the edges and settles */
function fling(p, vx, vy) {
  const w = p.offsetWidth, h = p.offsetHeight;
  let [x, y, r] = p._pos;
  const step = () => {
    if (tidy || p.classList.contains('drag')) return;
    x += vx; y += vy; r += vx * .12; vx *= .93; vy *= .93;
    if (x < 0 || x > desk.clientWidth - w) { x = Math.max(0, Math.min(x, desk.clientWidth - w)); vx *= -.7; }
    if (y < 0 || y > desk.clientHeight - h) { y = Math.max(0, Math.min(y, desk.clientHeight - h)); vy *= -.7; }
    p._pos = [x, y, r]; moved.set(p, [x, y]);
    p.classList.add('fly');
    p.style.transform = `translate(${x}px,${y}px) rotate(${r}deg)`;
    if (Math.abs(vx) + Math.abs(vy) > .4) requestAnimationFrame(step); else p.classList.remove('fly');
  };
  requestAnimationFrame(step);
}

/* ---- work panels move with the scroll ---- */
const stages = $$('[data-scroll]');
stages.forEach(s => [...s.children].forEach((c, i, list) => {
  c.style.setProperty('--off', i - (list.length - 1) / 2);
  c.style.setProperty('--rot', [-14, 9, -5, 13, -10][i % 5] + 'deg');
  c.style.setProperty('--dy', [60, -30, 40, -45, 70][i % 5] + 'px');
}));
function onScroll() {
  stages.forEach(s => {
    const r = s.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (innerHeight - r.top) / (innerHeight + r.height)));
    s.style.setProperty('--p', p.toFixed(3));
    const t = Math.min(1, Math.max(0, (innerHeight - r.top) / (innerHeight * .7)));
    s.style.setProperty('--m', ((1 - t) ** 2).toFixed(3));
  });
}
if (!reduced) { addEventListener('scroll', onScroll, { passive: true }); onScroll(); }

/* ---- skills show their evidence ---- */
const skills = $$('.proof a'), pimg = $('#pimg'), pcap = $('#pcap');
const show = a => {
  skills.forEach(s => s.classList.toggle('on', s === a));
  if (pimg.getAttribute('src') !== a.dataset.img && !reduced)
    pimg.animate([{ scale: .86, rotate: '-4deg', opacity: 0 }, { scale: 1, rotate: '0deg', opacity: 1 }], { duration: 450, easing: 'cubic-bezier(.3,1.6,.5,1)' });
  pimg.src = a.dataset.img; pcap.textContent = a.dataset.cap;
};
skills.forEach(a => { a.onpointerenter = () => show(a); a.onfocus = () => show(a); });
show(skills[0]);

/* ---- copy email ---- */
$('#copy').onclick = async function () {
  let ok = true;
  try { await navigator.clipboard.writeText($('.mail').textContent.trim()); } catch { ok = false; }
  if (ok) burst(this);
  this.firstChild.textContent = ok ? 'Copied ' : 'Select it above ';
  $('#status').textContent = ok ? 'Email address copied' : 'Copy failed';
  setTimeout(() => this.firstChild.textContent = 'Copy email ', 1800);
};
