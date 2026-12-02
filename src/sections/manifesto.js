import { gsap } from 'gsap';
import { SplitText } from 'gsap/SplitText';

/** Words light up one by one as the paragraph scrolls through the viewport. */
export function initManifesto() {
  const el = document.querySelector('[data-manifesto]');
  const split = SplitText.create(el, { type: 'words' });

  gsap.fromTo(
    split.words,
    { opacity: 0.12 },
    {
      opacity: 1,
      ease: 'none',
      stagger: 0.1,
      scrollTrigger: {
        trigger: el,
        start: 'top 80%',
        end: 'bottom 45%',
        scrub: true,
      },
    }
  );
}
