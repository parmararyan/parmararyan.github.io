const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(pointer: fine)').matches;
const root = document.documentElement;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mouse = { x: innerWidth / 2, y: innerHeight / 2 };
addEventListener('pointermove', e => { mouse.x = e.clientX; mouse.y = e.clientY; }, { passive: true });

/* ---------- loader (once per visit) ---------- */
const loader = $('#loader');
const firstVisit = !root.classList.contains('seen') && !calm;
if (firstVisit) {
  const shots = ['h/home.png', 'e/post.jpg', 'g/quiet.jpg', 't/home.jpg', 'g/thanksgiving.jpg', 'e/banner.jpg', 'h/dhome.png', 'g/caramel.jpg'];
  const frame = $('#lframe'), num = $('#lnum'), bar = $('#lbar');
  shots.forEach(s => new Image().src = 'assets/' + s);
  let start, shown = -1;
  const finish = () => {
    if (loader.classList.contains('done')) return;
    loader.classList.add('done');
    sessionStorage.seen = 1;
    setTimeout(() => loader.remove(), 1000);
  };
  const step = t => {
    start ??= t;
    const p = clamp((t - start) / 1900);
    const i = Math.floor(p * (shots.length - .01));
    if (i !== shown) {
      shown = i;
      const im = new Image(); im.src = 'assets/' + shots[i]; im.alt = '';
      frame.append(im);
      im.animate([{ clipPath: 'inset(100% 0 0)' }, { clipPath: 'inset(0)' }], { duration: 220, easing: 'ease-out' });
    }
    num.textContent = Math.round(p * 100);
    bar.style.transform = `scaleX(${p})`;
    p < 1 ? requestAnimationFrame(step) : finish();
  };
  requestAnimationFrame(step);
  loader.onclick = finish;
  setTimeout(finish, 4000);   // never trap a visitor, even in a background tab
} else loader.remove();

/* ---------- sound: tiny synthesised ticks, off until asked ---------- */
let audio, soundOn = false;
function tick(freq = 520, len = .07) {
  if (!soundOn) return;
  const o = audio.createOscillator(), g = audio.createGain();
  o.type = 'triangle';
  o.frequency.setValueAtTime(freq, audio.currentTime);
  o.frequency.exponentialRampToValueAtTime(freq * 1.5, audio.currentTime + len);
  g.gain.setValueAtTime(.06, audio.currentTime);
  g.gain.exponentialRampToValueAtTime(.001, audio.currentTime + len);
  o.connect(g).connect(audio.destination);
  o.start(); o.stop(audio.currentTime + len);
}
$('#sound').onclick = e => {
  soundOn = !soundOn;
  audio ??= new AudioContext();
  audio.resume();
  e.currentTarget.setAttribute('aria-pressed', soundOn);
  tick(660, .12);
};
$$('[data-sound], .pill a, .tabs button').forEach(el => el.addEventListener('pointerenter', () => tick(440)));
addEventListener('click', e => { if (e.target.closest('a,button')) tick(720); });

/* ---------- cursor ---------- */
if (fine) {
  const cur = $('#cursor'), label = cur.firstElementChild;
  let x = mouse.x, y = mouse.y;
  const follow = () => {
    x += (mouse.x - x) * (calm ? 1 : .22);
    y += (mouse.y - y) * (calm ? 1 : .22);
    cur.style.transform = `translate(${x}px,${y}px)`;
    requestAnimationFrame(follow);
  };
  follow();
  addEventListener('pointerover', e => {
    const tag = e.target.closest('[data-cursor]');
    cur.classList.toggle('label', !!tag);
    cur.classList.toggle('link', !tag && !!e.target.closest('a,button,label,.stickers span,.moves>div'));
    label.textContent = tag ? tag.dataset.cursor : '';
    if (tag) cur.style.setProperty('--w', tag.dataset.cursor.length * 8.2 + 34 + 'px');
    cur.hidden = !!e.target.closest('dialog,#bname');
  });
  document.addEventListener('pointerleave', () => cur.style.opacity = 0);
  document.addEventListener('pointerenter', () => cur.style.opacity = 1);

  /* magnetic buttons */
  if (!calm) $$('.mag').forEach(b => {
    b.addEventListener('pointermove', e => {
      const r = b.getBoundingClientRect();
      b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * .25}px,${(e.clientY - r.top - r.height / 2) * .35}px)`;
    });
    b.addEventListener('pointerleave', () => b.style.transform = '');
  });
}

/* ---------- hero: a name that stretches toward the pointer ---------- */
const lines = $$('.name .line');
let n = 0;
lines.forEach(line => {
  line.innerHTML = [...line.textContent].map(c => `<span class="l" style="--d:${n++};--wait:${firstVisit ? 1.9 : 0}s">${c}</span>`).join('');
});
const letters = $$('.name .l');
const widths = letters.map(() => 80);
function fitName() {
  const hero = $('#hero');
  letters.forEach(l => l.style.fontVariationSettings = '');
  lines.forEach(line => {
    line.style.fontSize = '100px';
    const w = hero.clientWidth - parseFloat(getComputedStyle(hero).paddingLeft) * 2;
    // two lines must also leave room for the header and footer text
    line.style.fontSize = Math.min(100 * w / line.scrollWidth, innerHeight * .34) + 'px';
  });
}
fitName();
document.fonts.ready.then(fitName);
addEventListener('resize', fitName);

let heroSeen = true;
new IntersectionObserver(([e]) => heroSeen = e.isIntersecting).observe($('#hero'));
function stretch() {
  if (heroSeen) lines.forEach(line => {
    const ls = $$('.l', line), box = line.getBoundingClientRect();
    const near = box.width && mouse.y > box.top - 120 && mouse.y < box.bottom + 120;
    // share the width out so the line keeps its overall length while letters trade space
    const pull = ls.map(l => {
      if (!near) return 0;
      const r = l.getBoundingClientRect();
      return Math.exp(-(((mouse.x - r.left - r.width / 2) / (box.width * .12)) ** 2));
    });
    const avg = pull.reduce((a, b) => a + b, 0) / ls.length;
    ls.forEach((l, i) => {
      const k = letters.indexOf(l);
      const target = 80 + (pull[i] - avg) * 52;
      widths[k] += (target - widths[k]) * .12;
      l.style.fontVariationSettings = `'wdth' ${widths[k].toFixed(1)},'wght' 900`;
    });
  });
  requestAnimationFrame(stretch);
}
if (fine && !calm) stretch();

/* the word that changes */
const words = ['screen', 'brand', 'poster', 'event', 'email'], swap = $('#swap');
let wi = 0;
if (!calm) setInterval(() => {
  swap.textContent = words[++wi % words.length];
  swap.classList.remove('flip'); void swap.offsetWidth; swap.classList.add('flip');
}, 1800);

/* work trails behind the pointer */
const trail = $('#trail');
const pool = ['g/quiet', 'e/post', 'g/thanksgiving', 'e/banner', 'g/caramel', 'g/mlk-dl', 'g/columbus', 'e/standee', 'g/budget', 'g/dream', 'g/hattie-1', 'g/shaker-1'].map(s => `assets/${s}.jpg`);
let last = null, pi = 0, z = 0;
function drop(cx, cy) {
  const r = trail.getBoundingClientRect();
  const im = new Image(); im.alt = ''; im.src = pool[pi++ % pool.length];
  im.style.zIndex = ++z;
  trail.append(im);
  const tilt = Math.random() * 20 - 10;
  const at = (dy, s, rot) => `translate(${cx - r.left}px,${cy - r.top + dy}px) translate(-50%,-50%) rotate(${rot}deg) scale(${s})`;
  im.animate([
    { transform: at(0, .3, 0), opacity: 0 },
    { transform: at(0, 1, tilt), opacity: 1, offset: .2 },
    { transform: at(0, 1, tilt), opacity: 1, offset: .65 },
    { transform: at(90, .6, tilt * 2), opacity: 0 }
  ], { duration: 1300, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' }).onfinish = () => im.remove();
}
if (!calm) {
  $('#hero').addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    if (last && Math.hypot(e.clientX - last[0], e.clientY - last[1]) < Math.max(100, innerWidth * .09)) return;
    last = [e.clientX, e.clientY];
    drop(...last);
  });
  $('#hero').addEventListener('click', e => { if (!e.target.closest('a')) drop(e.clientX, e.clientY); });
}

// touch screens have no pointer to chase, so the hero deals cards by itself
if (!calm && !fine) setInterval(() => {
  if (!heroSeen || document.hidden) return;
  const r = trail.getBoundingClientRect();
  drop(r.width * (.2 + Math.random() * .6), r.top + r.height * (.22 + Math.random() * .5));
}, 900);

/* ---------- reel: a wall of work that grows to fill the screen ---------- */
const wall = $('#wall');
const columns = [
  ['h/home.png', 'g/quiet.jpg', 'e/post.jpg', 'm/5.jpg', 'h/booked.png'],
  ['g/thanksgiving.jpg', 't/home.jpg', 'h/dhome.png', 'g/mlk-dl.jpg', 'e/booth-mock.jpg'],
  ['e/banner.jpg', 'g/caramel.jpg', 'm/8.jpg', 'h/myappt.png', 'g/budget.jpg'],
  ['m/1.jpg', 'g/columbus.jpg', 'e/standee.jpg', 't/dest.jpg', 'g/hattie-1.jpg'],
  ['g/shaker-1.jpg', 'h/hhome.png', 'm/6.jpg', 'g/ontime.jpg', 'g/joint-1.jpg']
];
wall.innerHTML = columns.map(c => `<div class="col">${c.map(s => `<img src="assets/${s}" alt="" loading="lazy">`).join('')}</div>`).join('');
const cols = $$('.col', wall);

/* ---------- statement: words light up as you read ---------- */
const say = $('#say');
[...say.childNodes].forEach(node => {
  if (node.nodeType !== 3) return;
  const f = document.createDocumentFragment();
  node.textContent.split(/(\s+)/).forEach(w => {
    if (!w.trim()) return f.append(w);
    f.append(Object.assign(document.createElement('span'), { className: 'w', textContent: w }));
  });
  node.replaceWith(f);
});
const sayWords = $$('.w', say);
if (calm) sayWords.forEach(w => w.classList.add('lit'));

/* ---------- index preview follows the pointer ---------- */
const peek = $('#peek'), peekImg = $('img', peek);
let px = 0, py = 0, peeking = false;
const floatPeek = () => {
  const vx = mouse.x - px;
  px += vx * .12; py += (mouse.y - py) * .12;
  peek.style.transform = `translate(${Math.min(px + 24, innerWidth - 280)}px,${py - 160}px) rotate(${clamp(vx * .04, -12, 12)}deg)`;
  if (peeking) requestAnimationFrame(floatPeek);
};
$$('.index a').forEach(a => {
  a.addEventListener('pointerenter', () => {
    peekImg.src = a.dataset.img;
    peek.classList.add('on');
    if (!peeking) { peeking = true; px = mouse.x; py = mouse.y; floatPeek(); }
  });
  a.addEventListener('pointerleave', () => { peek.classList.remove('on'); peeking = false; });
});

/* ---------- product panels: parallax ---------- */
$$('.proj').forEach(p => p.addEventListener('pointermove', e => {
  if (calm) return;
  const art = $('.p-art', p), r = p.getBoundingClientRect();
  art.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 2 - 1).toFixed(2));
  art.style.setProperty('--my', ((e.clientY - r.top) / r.height * 2 - 1).toFixed(2));
}));

/* ---------- carousels ---------- */
const decks = [
  ['Why this joint holds', 'joint', 5, 'Prime Cabinetry — the mortise and tenon, explained slide by slide.'],
  ['Shaker vs Slim Shaker', 'shaker', 5, 'Prime Cabinetry — a side-by-side that ends the confusion.'],
  ['Same door, two kitchens', 'twins', 5, 'Prime Cabinetry — one construction, two completely different moods.'],
  ['Build a range hood', 'hoods', 7, 'Prime Cabinetry — seven slides, from picking a shape to finished kitchen.'],
  ['Welcome home', 'hattie', 3, 'Prime Cabinetry — introducing the Hattie Hampton collection.']
];
const tabs = $('#tabs'), strip = $('#strip'), meter = $('#meter'), note = $('#note');
const tabBtns = decks.map(([name], i) => {
  const b = Object.assign(document.createElement('button'), { type: 'button', textContent: name });
  b.setAttribute('role', 'tab');
  b.onclick = () => pick(i);
  b.onpointerenter = () => tick(440);
  b.onkeydown = e => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (d) { const k = (i + d + decks.length) % decks.length; pick(k); tabBtns[k].focus(); }
  };
  tabs.append(b);
  return b;
});
function pick(i) {
  const [name, key, count, text] = decks[i];
  tabBtns.forEach((b, j) => { b.setAttribute('aria-selected', i === j); b.tabIndex = i === j ? 0 : -1; });
  strip.innerHTML = Array.from({ length: count }, (_, k) => `<img src="assets/g/${key}-${k + 1}.jpg" alt="${name}, slide ${k + 1} of ${count}" style="--i:${k}" loading="lazy">`).join('');
  strip.scrollLeft = 0;
  note.textContent = text;
  measure();
}
const measure = () => {
  const max = strip.scrollWidth - strip.clientWidth;
  meter.style.transform = `scaleX(${max > 0 ? clamp(strip.scrollLeft / max, .08) : 1})`;
};
strip.addEventListener('scroll', measure, { passive: true });
pick(0);
const slide = d => strip.scrollBy({ left: d * (strip.firstElementChild.offsetWidth), behavior: calm ? 'auto' : 'smooth' });
$('#prev').onclick = () => slide(-1);
$('#next').onclick = () => slide(1);
let grab = null;
strip.addEventListener('pointerdown', e => {
  if (e.pointerType !== 'mouse') return;
  grab = { x: e.clientX, left: strip.scrollLeft, lx: e.clientX, v: 0 };
  strip.setPointerCapture(e.pointerId);
  strip.classList.add('drag');
});
strip.addEventListener('pointermove', e => {
  if (!grab) return;
  grab.v = e.clientX - grab.lx; grab.lx = e.clientX;
  strip.scrollLeft = grab.left - (e.clientX - grab.x);
});
const release = () => {
  if (!grab) return;
  let v = grab.v; grab = null;
  strip.classList.remove('drag');
  const glide = () => { if (grab || Math.abs(v) < .5) return; strip.scrollLeft -= v; v *= .92; requestAnimationFrame(glide); };
  if (!calm) glide();
};
strip.addEventListener('pointerup', release);
strip.addEventListener('pointercancel', release);

/* ---------- poster belts: drift on their own, rush when you scroll ---------- */
const belts = $$('.belt').map(el => {
  const run = $('.run', el);
  const originals = [...run.children];
  for (let k = 0; k < 2; k++) originals.forEach(c => {
    const copy = c.cloneNode(true);
    copy.tabIndex = -1; copy.setAttribute('aria-hidden', 'true');
    run.append(copy);
  });
  const b = { el, run, dir: +el.dataset.dir, pos: 0, count: originals.length, hover: false, seen: false };
  el.onpointerenter = () => b.hover = true;
  el.onpointerleave = () => b.hover = false;
  new IntersectionObserver(([e]) => b.seen = e.isIntersecting).observe(el);
  return b;
});
let boost = 0, lastY = scrollY;
function drift() {
  boost *= .92;
  belts.forEach(b => {
    if (!b.seen) return;
    const period = b.run.children[b.count].offsetLeft - b.run.children[0].offsetLeft;
    b.pos += b.hover ? 0 : (.6 + boost) * b.dir;
    b.pos = ((b.pos % period) + period) % period;
    b.run.style.transform = `translateX(${-b.pos}px)`;
  });
  requestAnimationFrame(drift);
}
if (!calm) drift();

/* ---------- email wall ---------- */
const mails = [
  ['Sand Shaker', 'Prime Cabinetry'], ['Breanna Madison', 'Prime Cabinetry'], ['KBIS 2026 invite', 'Kitchen365'], ['Happy hour reminder', 'Kitchen365'],
  ['Spring sale', 'ROC Cabinetry'], ['Dealer portal', 'ProCraft Cabinetry'], ['Austin showroom', 'DL Cabinetry'], ['Midnight Cove', 'DL Cabinetry']
];
$('#inbox').innerHTML = mails.map(([t, b], i) => `<button type="button" data-zoom="assets/m/${i + 1}.jpg" data-long data-cursor="Read it"><span class="win"><img src="assets/m/${i + 1}.jpg" alt="${b} email: ${t}" loading="lazy"></span><small>${t}<span>${b}</span></small></button>`).join('');

/* ---------- lightbox ---------- */
const lb = $('#lb'), lbImg = $('img', lb);
addEventListener('click', e => {
  const t = e.target.closest('[data-zoom]');
  if (!t) return;
  lbImg.src = t.dataset.zoom;
  lbImg.alt = $('img', t)?.alt || '';
  lb.classList.toggle('long', 'long' in t.dataset);
  lb.showModal();
  lb.firstElementChild.nextElementSibling.scrollTop = 0;
});
lb.addEventListener('click', () => lb.close());

/* ---------- photo booth and certificate ---------- */
const post = $('#bpost'), cert = $('#bcert'), nameIn = $('#bname');
const frameImg = new Image(), certImg = new Image();
let photo = null;
function drawPost() {
  if (!frameImg.complete) return;
  const c = post.getContext('2d');
  c.drawImage(frameImg, 0, 0, 1080, 1512);
  c.save();
  c.beginPath(); c.moveTo(164, 260); c.lineTo(916, 260); c.lineTo(916, 1000); c.quadraticCurveTo(540, 880, 164, 1000); c.closePath(); c.clip();
  if (photo) {
    const k = Math.max(752 / photo.width, 740 / photo.height);
    c.drawImage(photo, 540 - photo.width * k / 2, 630 - photo.height * k / 2, photo.width * k, photo.height * k);
  } else {
    c.fillStyle = '#1b1b1b'; c.fillRect(164, 260, 752, 740);
    c.fillStyle = '#333';
    c.beginPath(); c.arc(540, 520, 140, 0, 7); c.fill();
    c.beginPath(); c.ellipse(540, 920, 270, 220, 0, 0, 7); c.fill();
  }
  const g = c.createLinearGradient(0, 680, 0, 940);
  g.addColorStop(0, '#0000'); g.addColorStop(1, '#000d');
  c.fillStyle = g; c.fillRect(164, 680, 752, 320);
  c.fillStyle = '#fff'; c.textAlign = 'center';
  c.font = '800 66px Archivo, sans-serif';
  c.fillText(nameIn.value.trim() || 'Your name', 540, 880, 700);
  c.restore();
}
function drawCert() {
  if (!certImg.complete) return;
  const c = cert.getContext('2d');
  c.drawImage(certImg, 0, 0, 1600, 1131);
  c.fillStyle = '#f5a623';
  c.font = '80px "Crimson Text", Georgia, serif';
  c.fillText(nameIn.value.trim() || 'Your name', 138, 643, 560);
}
const redraw = () => { drawPost(); drawCert(); };
frameImg.onload = drawPost; certImg.onload = drawCert;
new IntersectionObserver(([e], o) => {
  if (!e.isIntersecting) return;
  o.disconnect();
  frameImg.src = 'assets/e/frame.jpg'; certImg.src = 'assets/e/cert.jpg';
  document.fonts.load('80px "Crimson Text"').then(redraw);
}, { rootMargin: '600px' }).observe($('.booth'));
nameIn.oninput = () => { redraw(); tick(300 + nameIn.value.length * 25, .04); };
$('#bphoto').onchange = e => {
  const file = e.target.files[0];
  if (!file) return;
  const img = new Image();
  img.onload = () => { photo = img; drawPost(); URL.revokeObjectURL(img.src); burst(post); };
  img.src = URL.createObjectURL(file);
};
$('#bsave').onclick = e => {
  const button = e.currentTarget;
  const failed = () => button.firstElementChild.textContent = 'Saving needs the live site';
  try {
    post.toBlob(blob => {
      if (!blob) return failed();
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'innovation-day-post.png' });
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      burst(button);
    });
  } catch { failed(); }   // canvas is locked when the page is opened straight from disk
};
const certBox = $('#cert');
certBox.addEventListener('pointermove', e => {
  if (calm || e.pointerType !== 'mouse') return;
  const r = certBox.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
  certBox.style.setProperty('--rx', (0.5 - y) * 8 + 'deg');
  certBox.style.setProperty('--ry', (x - 0.5) * 10 + 'deg');
  certBox.style.setProperty('--gx', x * 100 + '%');
  certBox.style.setProperty('--gy', y * 100 + '%');
});
certBox.addEventListener('pointerleave', () => { certBox.style.removeProperty('--rx'); certBox.style.removeProperty('--ry'); });

/* ---------- iridescent ribbons behind the event title ---------- */
(() => {
  const cv = $('#flow');
  const gl = cv.getContext('webgl', { antialias: false });
  if (!gl) return;
  const src = (type, code) => { const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, src(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0,1);}'));
  gl.attachShader(prog, src(gl.FRAGMENT_SHADER, `precision highp float;
uniform vec2 r,m;uniform float t;
void main(){
  vec2 uv=(gl_FragCoord.xy*2.-r)/r.y;
  vec2 d=uv-m; uv+=d*.35*exp(-dot(d,d)*3.);
  vec3 col=vec3(0.);
  for(float i=0.;i<4.;i++){
    float side=mod(i,2.)*2.-1.;
    float y=side*(.78-i*.05)+sin(uv.x*(.9+i*.25)+t*(.25+i*.07)+i*2.)*.28+sin(uv.x*2.7-t*.3+i)*.07;
    float w=.03+.16*pow(.5+.5*sin(uv.x*1.3+t*.2+i*1.7),3.);
    float k=(uv.y-y)/w;
    vec3 hue=.5+.5*cos(6.283*(vec3(0.,.33,.67)+k*.45+uv.x*.22+i*.27+t*.04));
    col+=hue*exp(-k*k*2.)*(.35+.65*pow(abs(sin(k*5.+uv.x*3.+t)),2.));
    col+=hue*.006/(abs(uv.y-y-w)+.008);
  }
  gl_FragColor=vec4(col*.85,1.);
}`));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const p = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(p);
  gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
  const [ur, um, ut] = ['r', 'm', 't'].map(n => gl.getUniformLocation(prog, n));
  let seen = false, mx = 9, my = 9, running = false;
  const draw = time => {
    const w = Math.round(cv.clientWidth * .6), h = Math.round(cv.clientHeight * .6);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); }
    const r = cv.getBoundingClientRect();
    mx += (((mouse.x - r.left) * 2 - r.width) / r.height - mx) * .06;
    my += ((r.height - (mouse.y - r.top) * 2) / r.height - my) * .06;
    gl.uniform2f(ur, w, h); gl.uniform2f(um, mx, my); gl.uniform1f(ut, time / 1000);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    running = seen && !calm;
    if (running) requestAnimationFrame(draw);
  };
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen && !running) { running = true; requestAnimationFrame(draw); } }).observe(cv);
})();

/* ---------- stickers ---------- */
$$('.stickers span').forEach(s => {
  let from = null, x = 0, y = 0;
  s.addEventListener('pointerdown', e => { from = [e.clientX - x, e.clientY - y]; s.setPointerCapture(e.pointerId); s.classList.add('drag'); tick(300); });
  s.addEventListener('pointermove', e => {
    if (!from) return;
    x = e.clientX - from[0]; y = e.clientY - from[1];
    s.style.translate = `${x}px ${y}px`;
  });
  const up = () => { from = null; s.classList.remove('drag'); };
  s.addEventListener('pointerup', up);
  s.addEventListener('pointercancel', up);
});

/* ---------- reveals and counters ---------- */
const reveal = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  e.target.classList.add('in');
  reveal.unobserve(e.target);
}), { threshold: .2 });
$$('.rise').forEach(el => reveal.observe(el));
const counter = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  counter.unobserve(e.target);
  const end = +e.target.dataset.count;
  let start;
  const step = t => {
    start ??= t;
    const p = clamp((t - start) / 1200);
    e.target.textContent = Math.round(end * (1 - (1 - p) ** 3));
    if (p < 1) requestAnimationFrame(step);
  };
  if (!calm) requestAnimationFrame(step);
}), { threshold: .6 });
$$('[data-count]').forEach(el => counter.observe(el));

/* ---------- everything that follows the scroll ---------- */
const reel = $('#reel'), titles = $$('.reel-t span'), projects = $$('.proj'), unroll = $('#unroll');
const links = $$('.pill a'), hl = $('.pill .hl');
const targets = links.map(a => $(a.hash));
let current = -2;
function onScroll() {
  const d = scrollY - lastY; lastY = scrollY;
  boost = Math.min(18, boost + Math.abs(d) * .08);

  let on = -1;
  targets.forEach((t, i) => { if (t.getBoundingClientRect().top < innerHeight * .5) on = i; });
  if (on !== current) {
    current = on;
    links.forEach((a, i) => a.classList.toggle('on', i === on));
    hl.style.width = on < 0 ? '0px' : links[on].offsetWidth + 'px';
    if (on >= 0) hl.style.translate = links[on].offsetLeft + 'px 0';
  }
  if (calm) return;

  const r = reel.getBoundingClientRect();
  if (r.bottom > 0 && r.top < innerHeight) {
    const p = clamp(-r.top / (r.height - innerHeight));
    const grow = clamp(p * 1.7);
    wall.style.setProperty('--s', (.42 + .72 * grow).toFixed(3));
    wall.style.setProperty('--p', grow.toFixed(3));
    wall.style.opacity = 1 - clamp((p - .1) * 2.2, 0, .62);
    cols.forEach((c, i) => c.style.transform = `translateY(${i % 2 ? -38 + p * 30 : -4 - p * 36}%)`);
    titles.forEach((t, i) => t.style.transform = `translateX(${(i ? 1 : -1) * (1 - clamp(p * 1.5)) * 18}vw)`);
  }

  const read = say.getBoundingClientRect();
  const lit = clamp((innerHeight * .85 - read.top) / (read.height + innerHeight * .25)) * sayWords.length;
  sayWords.forEach((w, i) => w.classList.toggle('lit', i < lit));

  projects.forEach((p, i) => {
    const next = projects[i + 1];
    if (!next || getComputedStyle(p).position !== 'sticky') { p.style.transform = ''; p.style.filter = ''; return; }
    const covered = clamp(1 - next.getBoundingClientRect().top / innerHeight);
    p.style.transform = covered ? `scale(${1 - covered * .07})` : '';
    p.style.filter = covered ? `brightness(${1 - covered * .45})` : '';
  });

  const u = unroll.getBoundingClientRect();
  unroll.style.setProperty('--u', clamp((innerHeight - u.top) / (innerHeight * .9), .04).toFixed(3));
}
addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', () => { current = -2; onScroll(); });
onScroll();

/* ---------- contact ---------- */
function burst(el) {
  if (calm) return;
  const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  const hues = ['#d4ff3f', '#2b3cff', '#ff5a1f', '#ffc233', '#0c0c0b'];
  for (let i = 0; i < 40; i++) {
    const b = document.createElement('i');
    b.className = 'bit';
    b.style.background = hues[i % hues.length];
    if (i % 3 === 0) b.style.borderRadius = '50%';
    document.body.append(b);
    const a = Math.random() * Math.PI * 2, d = 60 + Math.random() * 180;
    b.animate([
      { transform: `translate(${x}px,${y}px)` },
      { transform: `translate(${x + Math.cos(a) * d}px,${y + Math.sin(a) * d - 80}px) rotate(300deg)`, offset: .55 },
      { transform: `translate(${x + Math.cos(a) * d * 1.3}px,${y + Math.sin(a) * d + 180}px) rotate(600deg)`, opacity: 0 }
    ], { duration: 1000 + Math.random() * 500, easing: 'cubic-bezier(.2,.7,.4,1)' }).onfinish = () => b.remove();
  }
}
$('#copy').onclick = async function () {
  let ok = true;
  try { await navigator.clipboard.writeText('aryanparmar1276@gmail.com'); } catch { ok = false; }
  if (ok) burst(this);
  const label = this.firstElementChild;
  label.textContent = ok ? 'Copied ✓' : 'Use the address →';
  $('#status').textContent = ok ? 'Email address copied' : 'Copy failed';
  setTimeout(() => label.textContent = 'Copy email', 1800);
};

const clock = () => {
  const now = new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' });
  $$('.clock').forEach(c => c.textContent = now);
};
clock(); setInterval(clock, 15000);
$('#year').textContent = new Date().getFullYear();
