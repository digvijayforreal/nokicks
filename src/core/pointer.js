/**
 * Normalized pointer position (-1..1), shared across 3D scenes.
 * Mouse only: on touch screens a finger drag is a scroll, so parallax stays centered.
 */
export const pointer = { x: 0, y: 0 };

window.addEventListener(
  'pointermove',
  (e) => {
    if (e.pointerType !== 'mouse') return;
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = -((e.clientY / window.innerHeight) * 2 - 1);
  },
  { passive: true }
);
