import * as THREE from 'three';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { scrollState } from '../core/smooth-scroll.js';
import { pointer } from '../core/pointer.js';

const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uVelocity;
  varying vec2 vUv;
  varying float vDepth;

  void main() {
    vUv = uv;
    vec3 p = position;
    // Bend the plane like a sheet of paper when scrolling fast
    p.z += sin(uv.x * 3.14159) * uVelocity * 0.45;
    // Gentle idle wave
    p.z += sin(uv.y * 3.14159 + uTime * 1.4) * 0.035;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D uTex;
  uniform float uVelocity;
  varying vec2 vUv;
  varying float vDepth;

  void main() {
    // RGB split driven by scroll speed
    float shift = uVelocity * 0.006;
    vec3 col;
    col.r = texture2D(uTex, vUv + vec2(shift, 0.0)).r;
    col.g = texture2D(uTex, vUv).g;
    col.b = texture2D(uTex, vUv - vec2(shift, 0.0)).b;

    // Fade with distance (far) and when passing the camera (near)
    float far = 1.0 - smoothstep(6.0, 17.0, vDepth);
    float near = smoothstep(0.25, 1.4, vDepth);
    // Soft edges
    vec2 e = smoothstep(0.0, 0.035, vUv) * smoothstep(0.0, 0.035, 1.0 - vUv);

    col *= far * near * e.x * e.y;
    gl_FragColor = vec4(col, 1.0);
  }
`;

/**
 * Pinned Three.js scene: the camera flies down a corridor of floating frames.
 * Scroll drives the camera, scroll velocity bends the planes, pointer adds parallax.
 */
export function initTunnel(frames, frameIndices) {
  const section = document.querySelector('.tunnel');
  const canvas = section.querySelector('.tunnel__canvas');
  const countEl = section.querySelector('[data-tunnel-count]');
  section.querySelector('[data-tunnel-total]').textContent = String(frameIndices.length).padStart(2, '0');

  // MSAA is wasted on high-DPR (phone) screens and costs fill-rate there
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: (window.devicePixelRatio || 1) < 2,
    powerPreference: 'high-performance',
  });
  renderer.setClearColor(0x000000, 1);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 60);

  const shared = {
    uTime: { value: 0 },
    uVelocity: { value: 0 },
  };

  // ---- Floating frame planes ----
  const SPACING = 2.4;
  const geometry = new THREE.PlaneGeometry(1.6, 0.9, 32, 16);
  const rand = mulberry32(7);
  const planes = frameIndices
    .map((fi) => frames[fi])
    .filter(Boolean)
    .map((img, i) => {
      const tex = new THREE.Texture(img);
      tex.needsUpdate = true;
      tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

      const material = new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: { uTex: { value: tex }, uTime: shared.uTime, uVelocity: shared.uVelocity },
      });

      const mesh = new THREE.Mesh(geometry, material);
      const side = i % 2 === 0 ? -1 : 1;
      mesh.userData = {
        side,
        baseX: side * (1.05 + rand() * 0.45),
        baseY: (rand() - 0.5) * 1.1,
        phase: rand() * Math.PI * 2,
      };
      mesh.userData.restY = mesh.userData.baseY;
      mesh.position.set(mesh.userData.baseX, mesh.userData.baseY, -i * SPACING);
      mesh.rotation.y = -side * 0.32;
      scene.add(mesh);
      return mesh;
    });

  // ---- Dust particles for depth ----
  const DUST = 900;
  const depth = planes.length * SPACING + 10;
  const dustPos = new Float32Array(DUST * 3);
  for (let i = 0; i < DUST; i++) {
    dustPos[i * 3] = (rand() - 0.5) * 8;
    dustPos[i * 3 + 1] = (rand() - 0.5) * 5;
    dustPos[i * 3 + 2] = 4 - rand() * depth;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(
    dustGeo,
    new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.018,
      map: createDotTexture(),
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    })
  );
  scene.add(dust);

  // ---- Camera path ----
  const startZ = 3.2;
  const endZ = -(planes.length - 1) * SPACING - 0.5;
  const progress = { value: 0 };
  const look = new THREE.Vector3();
  const cam = { x: 0, y: 0 };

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
    // Wider field of view on portrait screens so the corridor doesn't feel cramped
    camera.fov = camera.aspect < 1 ? 68 : 55;
    camera.updateProjectionMatrix();
    // Landscape: frames alternate left / right of the camera path.
    // Portrait: there's no room at the sides, so they alternate above / below instead.
    const portrait = camera.aspect < 1;
    const spread = gsap.utils.clamp(0.6, 1, camera.aspect);
    planes.forEach((m) => {
      const { side, baseX, baseY } = m.userData;
      if (portrait) {
        m.position.x = baseY * 0.3;
        m.userData.restY = side * (0.72 + Math.abs(baseY) * 0.3);
        m.rotation.set(side * 0.3, 0, 0);
        m.scale.setScalar(1.05);
      } else {
        m.position.x = baseX * spread;
        m.userData.restY = baseY;
        m.rotation.set(0, -side * 0.32, 0);
        m.scale.setScalar(1);
      }
      m.position.y = m.userData.restY;
    });
  }
  window.addEventListener('resize', resize);
  resize();

  ScrollTrigger.create({
    trigger: section,
    start: 'top top',
    end: '+=400%',
    pin: true,
    scrub: true,
    anticipatePin: 1,
    onUpdate: (self) => {
      progress.value = self.progress;
      const n = Math.min(planes.length, Math.floor(self.progress * planes.length) + 1);
      countEl.textContent = String(n).padStart(2, '0');
    },
  });

  // Only render while the section is on screen
  let visible = false;
  new IntersectionObserver(([entry]) => (visible = entry.isIntersecting)).observe(section);

  // Upload textures and compile shaders now (behind the loader) so entering the section doesn't hitch
  planes.forEach((m) => renderer.initTexture(m.material.uniforms.uTex.value));
  renderer.compile(scene, camera);

  gsap.ticker.add((t) => {
    if (!visible) return;
    shared.uTime.value = t;

    const targetVel = gsap.utils.clamp(-1.6, 1.6, scrollState.smooth / 25);
    shared.uVelocity.value += (targetVel - shared.uVelocity.value) * 0.12;

    cam.x += (pointer.x * 0.35 - cam.x) * 0.05;
    cam.y += (pointer.y * 0.2 - cam.y) * 0.05;

    const z = startZ + (endZ - startZ) * progress.value;
    camera.position.set(cam.x, cam.y, z);
    look.set(cam.x * 0.3, cam.y * 0.3, z - 5);
    camera.lookAt(look);
    camera.rotation.z = shared.uVelocity.value * -0.04;

    planes.forEach((m) => {
      const { restY, phase } = m.userData;
      m.position.y = restY + Math.sin(t * 0.6 + phase) * 0.08;
    });

    renderer.render(scene, camera);
  });
}

/** Soft round sprite so dust points aren't rendered as squares. */
function createDotTexture() {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.4, 'rgba(255,255,255,0.6)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

/** Small deterministic PRNG so the layout is stable between reloads. */
function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
