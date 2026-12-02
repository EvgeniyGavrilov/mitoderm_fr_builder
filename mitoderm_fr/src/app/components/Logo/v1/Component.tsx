import logo from "@imports/Logo_white_copy_3-1.png";

type LogoProps = {
  /** Rendered height of the lockup itself, in pixels. */
  height?: number;
  className?: string;
};

/**
 * The official Mitoderm lockup: diamond mark, the MITODERM wordmark with the DNA
 * helix standing in for the "I", and the tagline underneath.
 *
 * The source PNG is a 1600 × 1600 canvas with wide transparent margins, so the
 * artwork is windowed rather than stretched: the fractions below are the
 * lockup's bounding box inside that canvas, and the image is sized and offset so
 * exactly that box fills the frame. This keeps the mark's own proportions —
 * fitting it to a guessed ratio is what clipped the diamond and the tagline.
 */
const BOX = { x: 0.02, y: 0.31, w: 0.96, h: 0.34 };

export function Component({ height = 52, className = "" }: LogoProps) {
  // Full-canvas size needed for the window to come out `height` px tall.
  const canvas = height / BOX.h;

  return (
    <span
      className={`relative inline-block shrink-0 overflow-hidden align-middle ${className}`}
      style={{ height, width: canvas * BOX.w }}
      role="img"
      aria-label="Mitoderm — Where Science Meets Beauty"
    >
      <img
        src={logo}
        alt=""
        aria-hidden="true"
        className="absolute"
        style={{
          width: canvas,
          height: canvas,
          left: -canvas * BOX.x,
          top: -canvas * BOX.y,
          maxWidth: "none",
        }}
      />
    </span>
  );
}
