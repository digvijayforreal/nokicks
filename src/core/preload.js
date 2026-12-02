/**
 * Loads and decodes every frame of the image sequence.
 * Resolves with an array of HTMLImageElements (null for frames that failed).
 */
export function preloadFrames(count, urlFor, onProgress) {
  const images = new Array(count).fill(null);
  let settled = 0;

  const loadOne = (i) =>
    new Promise((resolve) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = urlFor(i);

      const finish = (ok) => {
        images[i] = ok ? img : null;
        settled += 1;
        onProgress?.(settled / count);
        resolve();
      };

      img.decode().then(() => finish(true), () => finish(false));
    });

  return Promise.all(Array.from({ length: count }, (_, i) => loadOne(i))).then(() => images);
}
