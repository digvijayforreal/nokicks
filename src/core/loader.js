import { gsap } from 'gsap';

export function createLoader() {
  const el = document.querySelector('.loader');
  const countEl = el.querySelector('[data-loader-count]');
  const barEl = el.querySelector('[data-loader-bar]');
  const srEl = el.querySelector('[data-loader-sr]');
  const display = { value: 0 };

  const paint = () => {
    const v = Math.round(display.value);
    countEl.textContent = String(v).padStart(3, '0');
    barEl.style.transform = `scaleX(${display.value / 100})`;
  };

  return {
    setProgress(p) {
      gsap.to(display, { value: p * 100, duration: 0.6, ease: 'power2.out', overwrite: true, onUpdate: paint });
    },

    /** Finishes the counter, then wipes the loader away. Resolves when the wipe starts revealing the page. */
    async hide() {
      await gsap.to(display, { value: 100, duration: 0.5, ease: 'power2.out', overwrite: true, onUpdate: paint });
      srEl.textContent = 'Loaded';

      return new Promise((resolve) => {
        gsap
          .timeline({ onComplete: () => el.remove() })
          .to([countEl, el.querySelector('.loader__brand'), el.querySelector('.loader__bar')], {
            yPercent: -120,
            autoAlpha: 0,
            duration: 0.6,
            ease: 'power3.in',
            stagger: 0.05,
          })
          .to(el, { clipPath: 'inset(0 0 100% 0)', duration: 1.1, ease: 'expo.inOut' }, '-=0.15')
          .call(resolve, null, '-=0.7');
      });
    },
  };
}
