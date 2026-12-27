/* Shared playful layer. Wrapped so it never collides with page scripts. */
(() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const all = s => [...document.querySelectorAll(s)];

  /* ---- giant titles split into letters that hop when touched ---- */
  function split(el) {
    el.setAttribute('aria-label', el.textContent.trim());
    const walk = node => [...node.childNodes].forEach(n => {
      if (n.nodeType === 1) {
        if (n.tagName === 'I') poke(n); else walk(n);
        return;
      }
      const frag = document.createDocumentFragment();
      n.textContent.split(/(\s+)/).forEach(part => {
        if (!part) return;
        if (/^\s+$/.test(part)) return frag.append(' ');
        const word = Object.assign(document.createElement('span'), { className: 'word' });
        word.setAttribute('aria-hidden', 'true');
        [...part].forEach(ch => {
          const l = Object.assign(document.createElement('span'), { className: 'ltr', textContent: ch });
          poke(l); word.append(l);
        });
        frag.append(word);
      });
      n.replaceWith(frag);
    });
    walk(el);
  }
  function poke(l) {
    l.addEventListener('pointerenter', () => {
      if (calm || l.classList.contains('hop')) return;
      l.style.setProperty('--r', (Math.random() * 24 - 12).toFixed(1) + 'deg');
      l.classList.add('hop');
    });
    l.addEventListener('animationend', () => l.classList.remove('hop'));
  }
  all('.case h2, .cover h1, .end h2, .next strong, .hero h1').forEach(split);

  /* ---- confetti made of tiny screens ---- */
  window.burst = el => {
    if (calm) return;
    const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    const hues = ['#ff4d14', '#2838e0', '#ffc933', '#0f0f0d'];
    for (let i = 0; i < 34; i++) {
      const b = document.createElement('i');
      b.className = 'bit';
      b.style.background = hues[i % 4];
      if (i % 3 === 0) { b.style.width = '9px'; b.style.height = '18px'; }
      if (i % 5 === 0) b.style.borderRadius = '50%';
      document.body.append(b);
      const a = Math.random() * Math.PI * 2, d = 60 + Math.random() * 170, spin = Math.random() * 720 - 360;
      b.animate([
        { transform: `translate(${x}px,${y}px)`, opacity: 1 },
        { transform: `translate(${x + Math.cos(a) * d}px,${y + Math.sin(a) * d - 80}px) rotate(${spin}deg)`, opacity: 1, offset: .55 },
        { transform: `translate(${x + Math.cos(a) * d * 1.25}px,${y + Math.sin(a) * d + 160}px) rotate(${spin * 1.6}deg)`, opacity: 0 }
      ], { duration: 900 + Math.random() * 500, easing: 'cubic-bezier(.2,.7,.4,1)' }).onfinish = () => b.remove();
    }
  };
  all('.sw button').forEach(b => b.addEventListener('click', () => burst(b)));

  /* ---- pointer label ---- */
  if (matchMedia('(pointer: fine)').matches && !calm) {
    const tag = Object.assign(document.createElement('div'), { className: 'follow' });
    tag.setAttribute('aria-hidden', 'true');
    document.body.append(tag);
    const rules = [
      ['.pc', () => document.body.classList.contains('tidied') ? 'Open →' : 'Drag or throw me'],
      ['.stage', () => 'Open case study →'],
      ['.rail img', () => 'Zoom in'],
      ['.rail', () => '← Drag →'],
      ['.next', () => 'Keep going →'],
      ['.sw button', () => 'Copy hex'],
      ['.ltr, .messy i', () => null],
      ['.end .mail', () => 'Write to me']
    ];
    let x = 0, y = 0, over = null, queued = false;
    const paint = () => {
      queued = false;
      let text = null;
      for (const [sel, label] of rules) if (over && over.closest(sel)) { text = label(); break; }
      if (text) tag.textContent = text;
      tag.classList.toggle('on', !!text);
      tag.style.translate = `${Math.min(x + 16, innerWidth - tag.offsetWidth - 8)}px ${y + 18}px`;
    };
    const queue = () => { if (!queued) { queued = true; requestAnimationFrame(paint); } };
    addEventListener('pointermove', e => { x = e.clientX; y = e.clientY; over = e.target; queue(); }, { passive: true });
    addEventListener('scroll', () => { over = document.elementFromPoint(x, y); queue(); }, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => tag.classList.remove('on'));
  }

  /* ---- reading progress on case studies ---- */
  if (document.querySelector('.layout')) {
    const bar = Object.assign(document.createElement('div'), { className: 'progress' });
    document.body.append(bar);
    const move = () => { bar.style.scale = `${scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)} 1`; };
    addEventListener('scroll', move, { passive: true });
    move();
  }

  /* ---- tape: runs by itself, speeds up and turns with your scroll ---- */
  const tape = document.querySelector('.tape .run');
  if (tape && !calm) {
    tape.append(...[...tape.children].map(c => { const k = c.cloneNode(true); k.setAttribute('aria-hidden', 'true'); return k; }));
    let pos = 0, speed = 1, dir = 1, last = scrollY, seen = false, frame;
    const tick = () => {
      const half = tape.scrollWidth / 2;
      speed += (1 - speed) * .05;
      pos = (pos + speed * dir + half) % half;
      tape.style.transform = `translateX(${-pos}px)`;
      if (seen) frame = requestAnimationFrame(tick);
    };
    addEventListener('scroll', () => {
      const d = scrollY - last; last = scrollY;
      if (d) { dir = Math.sign(d); speed = Math.min(14, 1 + Math.abs(d) * .25); }
    }, { passive: true });
    new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      cancelAnimationFrame(frame);
      if (seen) tick();
    }).observe(tape.parentElement);
  }
})();
