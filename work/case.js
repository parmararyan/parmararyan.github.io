const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];

/* chapter index */
const links = $$('.index a'), strip = $('.index ol');
const spy = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  links.forEach(a => {
    const on = a.hash === '#' + e.target.id;
    on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
    if (on && strip.scrollWidth > strip.clientWidth) strip.scrollTo({ left: a.offsetLeft - 40 });
  });
}), { rootMargin: '-30% 0px -65% 0px' });
$$('.ch').forEach(c => spy.observe(c));

/* tabs: <div class="tabs" data-tabs="name"> + call tabs(name, labels, render) */
function tabs(name, labels, render) {
  const box = $(`[data-tabs="${name}"]`);
  box.setAttribute('role', 'tablist');
  const btns = labels.map((l, i) => {
    const b = Object.assign(document.createElement('button'), { textContent: l, type: 'button' });
    b.setAttribute('role', 'tab');
    b.onclick = () => pick(i);
    b.onkeydown = e => {
      const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (d) { const n = (i + d + labels.length) % labels.length; pick(n); btns[n].focus(); }
    };
    box.append(b);
    return b;
  });
  function pick(i) {
    btns.forEach((b, j) => { b.setAttribute('aria-selected', i === j); b.tabIndex = i === j ? 0 : -1; });
    render(i);
  }
  pick(0);
}

/* drag-to-scroll screen rails */
$$('.rail').forEach(r => {
  r.tabIndex = 0;
  let x, left, moved;
  r.onpointerdown = e => { moved = false; if (e.pointerType !== 'mouse') return; x = e.clientX; left = r.scrollLeft; };
  r.onpointermove = e => {
    if (x == null) return;
    if (Math.abs(e.clientX - x) > 5) { moved = true; r.classList.add('drag'); r.scrollLeft = left - (e.clientX - x); }
  };
  const stop = () => { x = null; r.classList.remove('drag'); };
  r.onpointerup = stop; r.onpointerleave = stop;
  r.ondragstart = e => e.preventDefault();
  r.addEventListener('click', e => { if (!moved && e.target.tagName === 'IMG') zoom(e.target); });
});

/* lightbox */
const lb = document.createElement('dialog');
lb.className = 'lb';
lb.innerHTML = '<img alt="">';
lb.onclick = () => lb.close();
document.body.append(lb);
function zoom(img) { const big = $('img', lb); big.src = img.src; big.alt = img.alt; lb.showModal(); }
