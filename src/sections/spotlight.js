import { gsap } from 'gsap';

/**
 * Pinned photo spotlight.
 * Panel 1 (Jordan) opens from a small rounded window to its full frame,
 * then panel 2 (Nike) wipes up over it. Copy staggers in for each panel.
 */
export function initSpotlight() {
  const section = document.querySelector('.spotlight');
  if (!section) return;

  const [first, second] = section.querySelectorAll('[data-spot]');
  const indexEl = section.querySelector('[data-spot-index]');
  const parts = (panel) => ({
    media: panel.querySelector('.spotlight__media'),
    img: panel.querySelector('img'),
    copy: panel.querySelector('.spotlight__copy'),
    lines: panel.querySelectorAll('.spotlight__copy > *'),
  });
  const a = parts(first);
  const b = parts(second);

  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: section,
      start: 'top top',
      end: '+=300%',
      pin: true,
      scrub: true,
      anticipatePin: 1,
      onUpdate: (self) => {
        const n = self.progress < 0.55 ? '01' : '02';
        if (indexEl.textContent !== n) indexEl.textContent = n;
      },
    },
  });

  // ---- Panel 1: open the window ----
  tl.fromTo(
    a.media,
    { clipPath: 'inset(18% 22% 18% 22% round 18px)' },
    { clipPath: 'inset(0% 0% 0% 0% round 0px)', duration: 0.32 },
    0
  )
    .fromTo(a.img, { scale: 1.35 }, { scale: 1, duration: 0.32 }, 0)
    .fromTo(a.lines, { autoAlpha: 0, y: 40 }, { autoAlpha: 1, y: 0, duration: 0.08, stagger: 0.03, ease: 'power2.out' }, 0.18);

  // ---- Panel 2: wipe up over panel 1 ----
  tl.to(a.copy, { autoAlpha: 0, y: -40, duration: 0.08, ease: 'power2.in' }, 0.46)
    .to(a.img, { scale: 1.12, yPercent: -4, duration: 0.3 }, 0.5)
    .fromTo(second, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.3 }, 0.5)
    .fromTo(b.img, { scale: 1.3, yPercent: 8 }, { scale: 1, yPercent: 0, duration: 0.34 }, 0.5)
    .fromTo(b.lines, { autoAlpha: 0, y: 40 }, { autoAlpha: 1, y: 0, duration: 0.08, stagger: 0.03, ease: 'power2.out' }, 0.72)
    // Hold the final state for the last stretch of the pin
    .to({}, { duration: 0.1 }, 0.9);
}
