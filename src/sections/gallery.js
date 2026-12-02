import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { scrollState } from '../core/smooth-scroll.js';

/**
 * Pinned horizontal scroll. Vertical scroll distance equals the track overflow,
 * cards get inner-image parallax and a velocity-based skew.
 */
export function initGallery({ reducedMotion = false } = {}) {
  const section = document.querySelector('.gallery');
  const track = section.querySelector('.gallery__track');
  const cards = [...section.querySelectorAll('.card')];

  const distance = () => Math.max(0, track.scrollWidth - window.innerWidth);

  const horizontal = gsap.to(track, {
    x: () => -distance(),
    ease: 'none',
    scrollTrigger: {
      trigger: section,
      start: 'top top',
      end: () => `+=${distance()}`,
      pin: true,
      scrub: true,
      anticipatePin: 1,
      invalidateOnRefresh: true,
    },
  });

  cards.forEach((card) => {
    const img = card.querySelector('img');

    // Photo goes from monochrome to full colour while the card is near the middle
    ScrollTrigger.create({
      trigger: card,
      containerAnimation: horizontal,
      start: 'left 72%',
      end: 'right 28%',
      toggleClass: 'is-active',
    });

    // Parallax of the image inside its frame, tied to the horizontal tween
    gsap.fromTo(
      img,
      { xPercent: -6 },
      {
        xPercent: 6,
        ease: 'none',
        scrollTrigger: {
          trigger: card,
          containerAnimation: horizontal,
          start: 'left right',
          end: 'right left',
          scrub: true,
        },
      }
    );

    // Entrance: cards rise and unclip as they come in from the right
    gsap.fromTo(
      card.querySelector('.card__media'),
      { clipPath: 'inset(100% 0% 0% 0%)' },
      {
        clipPath: 'inset(0% 0% 0% 0%)',
        ease: 'none',
        scrollTrigger: {
          trigger: card,
          containerAnimation: horizontal,
          start: 'left 100%',
          end: 'left 70%',
          scrub: true,
        },
      }
    );
  });

  if (reducedMotion) return;

  // Velocity skew while the section is on screen
  let visible = false;
  new IntersectionObserver(([entry]) => (visible = entry.isIntersecting)).observe(section);
  const setters = cards.map((c) => gsap.quickSetter(c, 'skewX', 'deg'));
  let skew = 0;

  gsap.ticker.add(() => {
    if (!visible && Math.abs(skew) < 0.01) return;
    const target = visible ? gsap.utils.clamp(-10, 10, -scrollState.smooth * 0.3) : 0;
    skew += (target - skew) * 0.1;
    setters.forEach((set) => set(skew));
  });
}
