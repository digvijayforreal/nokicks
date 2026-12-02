import { gsap } from 'gsap';
import { SplitText } from 'gsap/SplitText';

/**
 * Frame-per-scroll: the section is pinned and scroll progress scrubs through
 * the preloaded video frames, drawn onto a <canvas>. Text "beats" fade in/out
 * at fixed points of the same timeline.
 */
export function initSequence(frames) {
  const section = document.querySelector('.sequence');
  const canvas = section.querySelector('.sequence__canvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  const beats = [...section.querySelectorAll('[data-beat]')];
  const frameLabel = section.querySelector('[data-frame]');
  const hudBar = section.querySelector('[data-hud-bar]');
  const last = frames.length - 1;

  section.querySelector('[data-frame-total]').textContent = String(last).padStart(3, '0');

  // frame: current frame index (float), fit: 0 = cover, 1 = contain (used on portrait screens)
  const state = { frame: 0, fit: 0 };
  let drawnKey = '';

  const nearestFrame = (i) => {
    for (let d = 0; d <= last; d++) {
      if (frames[i - d]) return frames[i - d];
      if (frames[i + d]) return frames[i + d];
    }
    return null;
  };

  function render(force = false) {
    const index = Math.round(state.frame);
    const key = `${index}|${state.fit.toFixed(3)}`;
    if (!force && key === drawnKey) return;
    drawnKey = key;

    const img = nearestFrame(index);
    if (!img) return;

    const cw = canvas.width;
    const ch = canvas.height;
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const cover = Math.max(cw / iw, ch / ih);
    const contain = Math.min(cw / iw, ch / ih);
    // Blend from "cover" to "contain" for the logo part so it's never cropped (matters most on portrait)
    const scale = cover + (contain - cover) * state.fit;
    const dw = iw * scale;
    const dh = ih * scale;

    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, cw, ch);
    ctx.drawImage(img, (cw - dw) / 2, (ch - dh) / 2, dw, dh);

    frameLabel.textContent = String(index).padStart(3, '0');
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(canvas.clientWidth * dpr);
    const h = Math.round(canvas.clientHeight * dpr);
    // Mobile address-bar show/hide fires resize without changing our size: skip the realloc
    if (w === canvas.width && h === canvas.height) return;
    canvas.width = w;
    canvas.height = h;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    render(true);
  }

  window.addEventListener('resize', resize);
  resize();

  // ---- Master timeline: total duration = 1, so positions read as scroll progress ----
  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: section,
      start: 'top top',
      end: '+=500%',
      pin: true,
      scrub: true,
      anticipatePin: 1,
      onUpdate: (self) => {
        hudBar.style.transform = `scaleX(${self.progress})`;
      },
    },
  });

  tl.to(state, { frame: last, duration: 1, onUpdate: render }, 0);
  // The clip is fully black only for frames ~98–105 (progress 0.6–0.635); the logo fades in from 106.
  // Switch cover → contain inside that window so the zoom-out is invisible.
  tl.to(state, { fit: 1, duration: 0.035, onUpdate: render }, 0.6);
  tl.fromTo(canvas, { scale: 1.18 }, { scale: 1, duration: 0.6 }, 0);

  const fade = 0.05;
  const beat = (el, start, end) => {
    if (start > 0) {
      tl.fromTo(el, { autoAlpha: 0, y: 60 }, { autoAlpha: 1, y: 0, duration: fade, ease: 'power2.out' }, start);
    }
    if (end < 1) {
      tl.to(el, { autoAlpha: 0, y: -60, duration: fade, ease: 'power2.in' }, end - fade);
    }
  };

  const [intro, left, right, center, final] = beats;
  // Timed to the clip: shoes 0.15–0.55, fade to black 0.55–0.63, logo from 0.64
  beat(intro, 0, 0.12);
  beat(left, 0.17, 0.36);
  beat(right, 0.39, 0.53);
  beat(center, 0.54, 0.65);
  beat(final, 0.86, 1);

  // ---- Intro reveal (plays once after the loader) ----
  const title = section.querySelector('[data-hero-title]');
  const split = SplitText.create(title, { type: 'lines,chars', mask: 'lines' });
  const introBits = intro.querySelectorAll('.eyebrow, .scroll-cue');
  gsap.set(split.chars, { yPercent: 110 });
  gsap.set(introBits, { autoAlpha: 0, y: 20 });

  return {
    intro() {
      return gsap
        .timeline()
        // Revert the split afterwards: per-char layers cause hairline seams between tight letters
        .to(split.chars, { yPercent: 0, duration: 1.2, ease: 'expo.out', stagger: 0.025, onComplete: () => split.revert() })
        .to(introBits, { autoAlpha: 1, y: 0, duration: 0.8, ease: 'power3.out', stagger: 0.1 }, 0.4);
    },
  };
}
