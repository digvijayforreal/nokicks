import * as THREE from 'three';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { scrollState } from '../core/smooth-scroll.js';
import { pointer } from '../core/pointer.js';

const vertexShader = /* glsl */ `
  attribute vec3 aTarget;
  attribute vec3 aScatter;
  attribute float aSeed;
  attribute float aLum;

  uniform float uProgress;
  uniform float uTime;
  uniform float uSize;
  uniform float uVelocity;

  varying float vAlpha;

  mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

  void main() {
    // Each particle starts its journey at a slightly different time
    float delay = aSeed * 0.45;
    float t = clamp((uProgress - delay) / 0.55, 0.0, 1.0);
    t = t * t * (3.0 - 2.0 * t);

    vec3 p = mix(aScatter, aTarget, t);

    // Swirl around the Y axis while scattered, settles to zero once assembled
    float swirl = 1.0 - t;
    p.xz = rot(swirl * (uTime * 0.15 + aSeed * 6.2831)) * p.xz;

    // Idle shimmer + velocity push along Z
    p += vec3(
      sin(uTime * 1.1 + aSeed * 50.0),
      cos(uTime * 0.9 + aSeed * 31.0),
      sin(uTime * 0.7 + aSeed * 17.0)
    ) * (0.012 + swirl * 0.05);
    p.z += uVelocity * (aSeed - 0.5) * 0.45;

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * (1.0 / -mv.z) * mix(1.8, 1.0, t);
    vAlpha = mix(0.35, 1.0, t) * aLum;
  }
`;

const fragmentShader = /* glsl */ `
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = 1.0 - smoothstep(0.0, 0.5, d);
    gl_FragColor = vec4(vec3(1.0), a * vAlpha);
  }
`;

/**
 * Pinned Three.js scene: particles sampled from the logo frame of the video
 * fly in from a swirling cloud and assemble the mark as you scroll.
 */
export function initAssemble(logoImage) {
  const section = document.querySelector('.assemble');
  const canvas = section.querySelector('.assemble__canvas');
  const caption = section.querySelector('[data-assemble-caption]');
  if (!logoImage) return;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 1);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  camera.position.z = 9;

  // ---- Sample bright pixels from the logo frame ----
  // Fewer particles on small / touch screens: the logo is smaller there, so density stays similar
  const small = window.matchMedia('(max-width: 720px), (pointer: coarse)').matches;
  const { positions, lums, worldWidth } = sampleImage(logoImage, {
    threshold: 120,
    worldWidth: 9,
    maxPoints: small ? 22000 : 36000,
  });
  const count = lums.length;

  const scatter = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const r = 4 + Math.random() * 7;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    scatter[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    scatter[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta) * 0.6;
    scatter[i * 3 + 2] = r * Math.cos(phi) - 2;
    seeds[i] = Math.random();
  }

  const geometry = new THREE.BufferGeometry();
  // "position" is required by three.js for bounds; the shader uses aTarget/aScatter
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aTarget', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aScatter', new THREE.BufferAttribute(scatter, 3));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  geometry.setAttribute('aLum', new THREE.BufferAttribute(lums, 1));

  const uniforms = {
    uProgress: { value: 0 },
    uTime: { value: 0 },
    uSize: { value: 22 },
    uVelocity: { value: 0 },
  };

  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  const group = new THREE.Group();
  group.add(points);
  scene.add(group);

  const CAM_FAR = 9.5;
  const CAM_NEAR = 8.3; // camera dollies in to this z by the end of the section
  let baseSize = 22;
  let lastSize = '';
  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const key = `${w}x${h}@${dpr}`;
    if (key === lastSize || !w || !h) return;
    lastSize = key;

    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();

    // Fit the logo to ~86% of the visible width at the closest camera position, so it never clips
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const visibleW = 2 * CAM_NEAR * tanHalf * camera.aspect;
    const s = Math.min(1, (visibleW * 0.86) / worldWidth);
    group.scale.setScalar(s);
    baseSize = 22 * dpr * Math.max(0.55, s) * gsap.utils.clamp(0.6, 1.4, h / 900);
  }
  window.addEventListener('resize', resize);
  resize();

  // ---- Scroll ----
  const state = { progress: 0, dolly: 0 };
  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: section,
      start: 'top top',
      end: '+=250%',
      pin: true,
      scrub: true,
      anticipatePin: 1,
    },
  });
  tl.to(state, { progress: 1, duration: 0.75 }, 0)
    .to(state, { dolly: 1, duration: 1 }, 0)
    .fromTo(caption, { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 0.12, ease: 'power2.out' }, 0.78);

  let visible = false;
  new IntersectionObserver(([entry]) => (visible = entry.isIntersecting)).observe(section);

  renderer.compile(scene, camera);

  gsap.ticker.add((t) => {
    if (!visible) return;
    uniforms.uTime.value = t;
    uniforms.uProgress.value = state.progress;
    uniforms.uSize.value = baseSize;

    const targetVel = gsap.utils.clamp(-2, 2, scrollState.smooth / 20);
    uniforms.uVelocity.value += (targetVel - uniforms.uVelocity.value) * 0.1;

    group.rotation.y += (pointer.x * 0.25 - group.rotation.y) * 0.05;
    group.rotation.x += (-pointer.y * 0.15 - group.rotation.x) * 0.05;
    camera.position.z = CAM_FAR - state.dolly * (CAM_FAR - CAM_NEAR);

    renderer.render(scene, camera);
  });
}

/** Reads an image's pixels and returns centered world-space points for bright pixels. */
function sampleImage(img, { threshold, worldWidth, maxPoints }) {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, w, h).data;

  const pixels = [];
  let minX = w, maxX = 0, minY = h, maxY = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const lum = (data[i] + data[i + 1] + data[i + 2]) / 3;
      if (lum < threshold) continue;
      // Skip the tiny corner overlay text so it doesn't skew the logo's bounding box
      if (x > w * 0.955 && y > h * 0.93) continue;
      pixels.push(x, y, lum / 255);
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }

  const found = pixels.length / 3;
  // Several particles per pixel (jittered) for density, capped for performance
  const perPixel = Math.max(1, Math.min(3, Math.floor(maxPoints / Math.max(1, found))));
  const total = Math.min(maxPoints, found * perPixel);
  const scale = worldWidth / Math.max(1, maxX - minX);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;

  const positions = new Float32Array(total * 3);
  const lums = new Float32Array(total);
  for (let n = 0; n < total; n++) {
    // Evenly stride through pixels when capped, otherwise repeat each pixel perPixel times
    const src = found >= total ? Math.floor((n * found) / total) : n % found;
    const p = src * 3;
    positions[n * 3] = (pixels[p] - cx + Math.random() - 0.5) * scale;
    positions[n * 3 + 1] = -(pixels[p + 1] - cy + Math.random() - 0.5) * scale;
    positions[n * 3 + 2] = (Math.random() - 0.5) * 0.06;
    lums[n] = pixels[p + 2];
  }

  return { positions, lums, worldWidth };
}
