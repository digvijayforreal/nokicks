import { gsap } from 'gsap';
import { scrollState } from '../core/smooth-scroll.js';

/**
 * Infinite marquee rows whose speed, direction and skew react to scroll velocity.
 * Each row is built from its data-words attribute and duplicated for a seamless loop.
 */
export function initMarquee({ reducedMotion = false } = {}) {
  const rows = [...document.querySelectorAll('[data-marquee]')].map((row) => {
    const words = row.dataset.words.split(',');
    const track = document.createElement('div');
    track.className = 'marquee__track';
    track.setAttribute('aria-hidden', 'true');

    // Repeat enough copies so a single track is wider than the viewport
    for (let r = 0; r < 4; r++) {
      words.forEach((w) => {
        const span = document.createElement('span');
        span.className = 'marquee__item';
        // Brand words keep the logo styling: thin "no" + heavy rest
        if (/^no[A-Z]/.test(w)) {
          const thin = document.createElement('span');
          thin.className = 'thin';
          thin.textContent = 'no';
          span.append(thin, w.slice(2));
        } else {
          span.textContent = w;
        }
        track.appendChild(span);
      });
    }

    row.appendChild(track);
    row.appendChild(track.cloneNode(true));

    return {
      row,
      tracks: row.querySelectorAll('.marquee__track'),
      dir: Number(row.dataset.marquee) || 1,
      x: 0,
      width: 0,
      setX: null,
    };
  });

  const measure = () => rows.forEach((r) => (r.width = r.tracks[0].offsetWidth));
  measure();
  window.addEventListener('resize', measure);

  rows.forEach((r) => {
    const setters = [...r.tracks].map((t) => gsap.quickSetter(t, 'x', 'px'));
    r.setX = (v) => setters.forEach((s) => s(v));
    r.setSkew = gsap.quickSetter(r.row, 'skewX', 'deg');
  });

  if (reducedMotion) return;

  let visible = false;
  const io = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting));
  io.observe(document.querySelector('.marquee'));

  const BASE_SPEED = 1.2; // px per frame at 60fps
  const wrap = (min, max, v) => {
    const range = max - min;
    return ((((v - min) % range) + range) % range) + min;
  };

  gsap.ticker.add((_time, deltaMs) => {
    if (!visible) return;
    const dt = deltaMs / 16.667;
    const v = scrollState.smooth;
    const boost = Math.min(Math.abs(v) * 0.6, 40);
    const skew = gsap.utils.clamp(-14, 14, v * 0.35);

    rows.forEach((r) => {
      // Scrolling up flips the direction of travel
      r.x -= (BASE_SPEED + boost) * r.dir * scrollState.direction * dt;
      r.x = wrap(-r.width, 0, r.x);
      r.setX(r.x);
      r.setSkew(-skew * r.dir);
    });
  });
}
