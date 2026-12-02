import 'lenis/dist/lenis.css';
import './style.css';

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

import { FRAME_COUNT, LOGO_FRAME, TUNNEL_FRAMES, frameUrl, prefersReducedMotion } from './core/config.js';
import { createSmoothScroll, startScroll, stopScroll } from './core/smooth-scroll.js';
import { preloadFrames } from './core/preload.js';
import { createLoader } from './core/loader.js';

import { initSequence } from './sections/sequence.js';
import { initManifesto } from './sections/manifesto.js';
import { initMarquee } from './sections/marquee.js';
import { initTunnel } from './sections/tunnel.js';
import { initSpotlight } from './sections/spotlight.js';
import { initGallery } from './sections/gallery.js';
import { initAssemble } from './sections/assemble.js';
import { initChrome } from './sections/chrome.js';

gsap.registerPlugin(ScrollTrigger, SplitText);

// Mobile browsers fire resize when the address bar shows/hides; don't re-layout pins for that
ScrollTrigger.config({ ignoreMobileResize: true });

async function boot() {
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.scrollTo(0, 0);

  createSmoothScroll({ reducedMotion: prefersReducedMotion });
  stopScroll();

  const loader = createLoader();
  const [frames] = await Promise.all([
    preloadFrames(FRAME_COUNT, frameUrl, loader.setProgress),
    document.fonts.ready, // SplitText needs final font metrics
  ]);

  // Init in page order so pinned sections calculate their spacing correctly
  const sequence = initSequence(frames);
  initManifesto();
  initMarquee({ reducedMotion: prefersReducedMotion });
  initTunnel(frames, TUNNEL_FRAMES);
  initSpotlight();
  initGallery({ reducedMotion: prefersReducedMotion });
  initAssemble(frames[LOGO_FRAME]);
  initChrome();

  ScrollTrigger.refresh();

  await loader.hide();
  startScroll();
  sequence.intro();
}

boot();
