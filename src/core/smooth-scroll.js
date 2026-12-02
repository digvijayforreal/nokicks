import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

/**
 * Shared scroll state, readable by any section.
 * velocity: raw px moved this tick (signed)
 * smooth:   eased velocity, good for skew / shader effects
 * direction: 1 (down) or -1 (up), last non-zero direction
 */
export const scrollState = {
  velocity: 0,
  smooth: 0,
  direction: 1,
};

let lenis = null;

export function createSmoothScroll({ reducedMotion = false } = {}) {
  if (!reducedMotion) {
    lenis = new Lenis({
      lerp: 0.085,
      smoothWheel: true,
      wheelMultiplier: 1,
      touchMultiplier: 1.4,
      anchors: true,
      autoRaf: false,
    });

    // Keep ScrollTrigger in sync with Lenis and drive Lenis from GSAP's ticker
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  // Velocity sampler works for both Lenis and native scroll.
  // Normalized to px per 60fps frame and clamped so jumps (anchors, back-to-top) don't spike effects.
  let lastY = window.scrollY;
  gsap.ticker.add(() => {
    const dt = Math.max(gsap.ticker.deltaRatio(60), 0.0001);
    const y = window.scrollY;
    const v = gsap.utils.clamp(-120, 120, (y - lastY) / dt);
    lastY = y;
    scrollState.velocity = v;
    scrollState.smooth += (v - scrollState.smooth) * (1 - Math.pow(0.88, dt));
    if (Math.abs(scrollState.smooth) < 0.001) scrollState.smooth = 0;
    if (v !== 0) scrollState.direction = Math.sign(v);
  });

  return lenis;
}

export function stopScroll() {
  lenis?.stop();
  document.body.classList.add('is-loading');
}

export function startScroll() {
  lenis?.start();
  document.body.classList.remove('is-loading');
}

export function scrollToTop() {
  if (lenis) lenis.scrollTo(0, { duration: 2.2, easing: (t) => 1 - Math.pow(1 - t, 4) });
  else window.scrollTo({ top: 0, behavior: 'auto' });
}
