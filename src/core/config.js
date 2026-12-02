// Frames were extracted from the source video with:
//   ffmpeg -i video.mp4 -c:v libwebp -quality 82 public/frames/frame_%04d.webp
// Update FRAME_COUNT if you re-export with a different video.
export const FRAME_COUNT = 166;

export const frameUrl = (index) =>
  `${import.meta.env.BASE_URL}frames/frame_${String(index + 1).padStart(4, '0')}.webp`;

// Zero-based frame used as the source for the particle logo (logo fully lit).
export const LOGO_FRAME = 150;

// Zero-based frames used as textures in the 3D tunnel (shoe-heavy part of the clip).
export const TUNNEL_FRAMES = [26, 30, 34, 38, 42, 46, 50, 54, 58, 62, 66, 70, 74, 78, 82, 86];

export const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
