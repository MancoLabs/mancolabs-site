// Subtle 3D tilt, a soft highlight, and a green light on the border, all easing
// after the pointer. Mouse and trackpad only, never with reduced motion.
// Everything here moves by transform, so nothing is repainted as it follows.
export function initTilt(cards) {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  for (const card of cards) {
    const box = card.parentElement; // same size as the card, but never tilted
    const shine = light('shine');
    const edge = light('edge');
    card.append(shine, edge);
    const dots = [shine.firstChild, edge.firstChild];

    const now = { x: 0.5, y: 0.5, on: 0 };
    const goal = { x: 0.5, y: 0.5, on: 0 };
    let size = null;
    let frame = 0;
    let last = 0;

    const draw = () => {
      const { x, y, on } = now;
      card.style.transform = `perspective(900px) rotateX(${((0.5 - y) * 6 * on).toFixed(3)}deg) rotateY(${((x - 0.5) * 8 * on).toFixed(3)}deg) translateY(${(-4 * on).toFixed(2)}px)`;
      for (const dot of dots) dot.style.transform = `translate(${(x * size.width).toFixed(1)}px, ${(y * size.height).toFixed(1)}px)`;
    };
    const tick = (t) => {
      const k = 1 - Math.exp(-Math.min(0.05, (t - last) / 1000) * 12);
      last = t;
      let left = 0;
      for (const key of ['x', 'y', 'on']) {
        const d = goal[key] - now[key];
        now[key] += d * k;
        left = Math.max(left, Math.abs(d));
      }
      draw();
      if (left > 0.001) {
        frame = requestAnimationFrame(tick);
        return;
      }
      frame = 0;
      if (goal.on) return; // settled under a still pointer
      card.classList.remove('is-tilting');
      card.style.transform = '';
    };
    const aim = (e) => {
      size = box.getBoundingClientRect(); // fresh each time: the page may have scrolled
      goal.x = Math.min(1, Math.max(0, (e.clientX - size.left) / size.width));
      goal.y = Math.min(1, Math.max(0, (e.clientY - size.top) / size.height));
      goal.on = 1;
      if (now.on < 0.05) { now.x = goal.x; now.y = goal.y; } // light up under the pointer
      card.classList.add('is-tilting', 'is-lit');
      if (!frame) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    };
    card.addEventListener('pointerenter', aim);
    card.addEventListener('pointermove', aim);
    card.addEventListener('pointerleave', () => {
      goal.on = 0; // level out, while the light fades where it is
      card.classList.remove('is-lit');
      if (!frame && size) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    });
  }
}

// Page transitions: only the card being opened, or returned from, moves.
export function initCardTransitions(cards) {
  const only = (url) => {
    const path = url ? new URL(url).pathname : '';
    for (const card of cards) card.classList.toggle('vt-off', card.querySelector('h3 a')?.pathname !== path);
  };
  addEventListener('pageswap', (e) => { if (e.viewTransition) only(e.activation?.entry?.url); });
  addEventListener('pagereveal', (e) => { if (e.viewTransition) only(window.navigation?.activation?.from?.url); });
}

function light(name) {
  const el = document.createElement('span');
  el.className = name;
  el.setAttribute('aria-hidden', 'true');
  el.append(document.createElement('i'));
  return el;
}
