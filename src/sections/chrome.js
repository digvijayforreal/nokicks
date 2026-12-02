import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { scrollToTop } from '../core/smooth-scroll.js';

/** Nav progress bar + chapter label, footer reveal and back-to-top. */
export function initChrome() {
  // ---- Global progress ----
  const bar = document.querySelector('[data-progress-bar]');
  const label = document.querySelector('[data-progress-label]');
  ScrollTrigger.create({
    start: 0,
    end: 'max',
    onUpdate: (self) => {
      bar.style.transform = `scaleX(${self.progress})`;
      label.textContent = `${String(Math.round(self.progress * 100)).padStart(3, '0')}%`;
    },
  });

  // ---- Chapter label ----
  const chapter = document.querySelector('[data-chapter]');
  const setChapter = (name) => {
    if (chapter.textContent === name) return;
    gsap.to(chapter, {
      yPercent: -100,
      autoAlpha: 0,
      duration: 0.2,
      ease: 'power2.in',
      overwrite: true,
      onComplete: () => {
        chapter.textContent = name;
        gsap.fromTo(chapter, { yPercent: 100, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.35, ease: 'power3.out' });
      },
    });
  };

  document.querySelectorAll('[data-chapter-name]').forEach((section) => {
    // Pinned sections are wrapped in a .pin-spacer whose height includes the pin duration
    const parent = section.parentElement;
    const trigger = parent?.classList.contains('pin-spacer') ? parent : section;
    ScrollTrigger.create({
      trigger,
      start: 'top center',
      end: 'bottom center',
      onToggle: (self) => self.isActive && setChapter(section.dataset.chapterName),
    });
  });

  // ---- Footer title ----
  const title = document.querySelector('[data-footer-title]');
  const split = SplitText.create(title, { type: 'lines,chars', mask: 'lines' });
  gsap.from(split.chars, {
    yPercent: 110,
    duration: 1.1,
    ease: 'expo.out',
    stagger: 0.025,
    scrollTrigger: { trigger: title, start: 'top 85%', once: true },
    // Revert the split afterwards: per-char layers cause hairline seams between tight letters
    onComplete: () => split.revert(),
  });

  document.querySelector('[data-to-top]').addEventListener('click', scrollToTop);
}
