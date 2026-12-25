// Scroll-in headline reveals and magnetic buttons. Loaded after the page is
// idle, never with reduced motion. Everything here is decoration: without it
// the headings and buttons simply sit still.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);
// The phone address bar sliding in and out must never re-measure the page.
ScrollTrigger.config({ ignoreMobileResize: true });

export function initMotion() {
  initHeadlines();
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) initMagnetic();
}

// Section headings slide up line by line as they come into view. The hero
// headline is left alone: it's the largest thing on first paint and must not wait.
function initHeadlines() {
  const heads = document.querySelectorAll('.sec-head h2, .about h2, .contact h2, .check h2, .cs-body h2');
  for (const el of heads) {
    // Skip anything already on screen, so nothing visible disappears and re-animates.
    if (el.getBoundingClientRect().top < innerHeight * 0.92) continue;
    SplitText.create(el, {
      type: 'lines',
      mask: 'lines',
      linesClass: 'hl',
      autoSplit: true,
      onSplit: (self) =>
        gsap.from(self.lines, {
          yPercent: 135,
          duration: 0.9,
          ease: 'expo.out',
          stagger: 0.08,
          scrollTrigger: { trigger: el, start: 'top 90%', once: true },
          // Back to a plain heading, so no mask is left around the letters.
          onComplete: () => self.revert(),
        }),
    });
  }
}

// Buttons lean toward the pointer while it's over them, then spring back.
function initMagnetic() {
  for (const btn of document.querySelectorAll('[data-magnetic]')) {
    const to = {
      x: gsap.quickTo(btn, 'x', { duration: 0.4, ease: 'power3.out' }),
      y: gsap.quickTo(btn, 'y', { duration: 0.4, ease: 'power3.out' }),
    };
    btn.classList.add('is-magnetic');
    let back = null;
    const pull = (axis, value) => {
      // Coming back mid-spring: carry on from where the button is now.
      if (back) to[axis](value, gsap.getProperty(btn, axis));
      else to[axis](value);
    };
    btn.addEventListener('pointermove', (e) => {
      back?.pause();
      // Where the button rests, without its own lean, so it never chases itself.
      const r = btn.getBoundingClientRect();
      const left = r.left - gsap.getProperty(btn, 'x');
      const top = r.top - gsap.getProperty(btn, 'y');
      pull('x', ((e.clientX - left) / r.width - 0.5) * Math.min(14, r.width * 0.12));
      pull('y', ((e.clientY - top) / r.height - 0.5) * 10 - 2);
      back = null;
    });
    btn.addEventListener('pointerleave', () => {
      to.x.tween.pause();
      to.y.tween.pause();
      back = gsap.to(btn, { x: 0, y: 0, duration: 0.7, ease: 'elastic.out(1, 0.45)', overwrite: false });
    });
  }
}
