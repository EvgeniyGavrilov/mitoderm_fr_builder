/**
 * Hover regions mapped onto the wide "family shot" hero image
 * (`src/imports/111.png` base / `112.png` glow, 1920 × 819).
 *
 * All coordinates are PERCENTAGES of the IMAGE box — `ProductSpotlight` renders
 * the photograph inside a wrapper that keeps the image's aspect ratio, so these
 * stay accurate at any viewport size. `points` is fed to `clip-path: polygon()`
 * and defines the invisible hit area; `label` anchors the naming chip and the
 * mobile tap marker.
 *
 * Ordered left-to-right as they appear in the photograph. Note the shot contains
 * no Biospicules product, and the "V-Tech Care" box seen in the older render was
 * an error — it is absent here.
 */
export type Hotspot = {
  /** Must match an `id` in `products` (src/app/data/products.ts). */
  productId: string;
  /** Percentage polygon: "x% y%, x% y%, …" */
  points: string;
  /** Chip / marker anchor, in percent. */
  label: { x: number; y: number };
};

export const hotspots: Hotspot[] = [
  {
    // Mitopen microchanneling pen, far left
    productId: "mitopen",
    points: "3.2% 28%, 7.6% 28%, 7.6% 87%, 3.2% 87%",
    label: { x: 5.4, y: 30 },
  },
  {
    // Mitoscan tablet, handpiece and wand
    productId: "mitoscan",
    points: "8% 50%, 23.6% 50%, 23.6% 89%, 8% 89%",
    label: { x: 15.8, y: 52 },
  },
  {
    // V-Tech System gold box + amber vial
    productId: "v-tech-system",
    points: "23.9% 43%, 33.2% 43%, 33.2% 88%, 23.9% 88%",
    label: { x: 28.5, y: 44 },
  },
  {
    // Exosignal Hair box + ampoules
    productId: "exosignal-hair",
    points: "33.6% 50%, 54% 50%, 54% 87%, 33.6% 87%",
    label: { x: 43.8, y: 51 },
  },
  {
    // Exosignal Spray Home: black carton + white bottle
    productId: "exosignal-spray",
    points: "54.3% 44%, 61% 44%, 61% 87%, 54.3% 87%",
    label: { x: 57.6, y: 45 },
  },
  {
    // Exocell Mask box + the mask itself
    productId: "exocell-mask",
    points: "61.4% 47%, 82.2% 47%, 82.2% 88%, 61.4% 88%",
    label: { x: 71.8, y: 48 },
  },
  {
    // Exotech Gel gold sphere, low and to the right
    productId: "exotech-gel",
    points: "82.5% 73%, 87% 73%, 87% 87%, 82.5% 87%",
    label: { x: 84.7, y: 74 },
  },
  {
    // Exo-NAD peeling box, vials and serum bottle, far right
    productId: "exonad",
    points: "87.3% 47%, 98% 47%, 98% 87%, 87.3% 87%",
    label: { x: 92.6, y: 48 },
  },
];

/**
 * The same map for the PORTRAIT mobile frame
 * (`hero-mobile-base.png` / `hero-mobile-glow.png`, 853 × 1844), where the
 * products are stacked on tiered plinths instead of a single row. The "V-Tech
 * Care" pouch and the warped "V-Tech Gel" sachet on the lower right are an
 * error in the render: no hotspot covers them, and `ProductSpotlight` veils
 * that corner so the spotlight cannot light them either.
 */
export const hotspotsMobile: Hotspot[] = [
  {
    // Mitopen pen, standing far left on the upper plinth
    productId: "mitopen",
    points: "2.5% 34%, 11% 34%, 11% 58%, 2.5% 58%",
    label: { x: 6.5, y: 41 },
  },
  {
    // Mitoscan screen, cradle and handpiece
    productId: "mitoscan",
    points: "11% 40%, 43% 40%, 43% 58%, 11% 58%",
    label: { x: 24, y: 46 },
  },
  {
    // V-Tech System gold cylinder + the row of serum vials
    productId: "v-tech-system",
    points: "43% 31%, 62% 31%, 62% 58%, 43% 58%",
    label: { x: 52, y: 38 },
  },
  {
    // Exosignal Hair carton + ampoules
    productId: "exosignal-hair",
    points: "62% 37%, 83% 37%, 83% 58%, 62% 58%",
    label: { x: 71, y: 43 },
  },
  {
    // Exosignal Spray Home: gold bottle + black carton, right edge
    productId: "exosignal-spray",
    points: "83% 45%, 99% 45%, 99% 58%, 83% 58%",
    label: { x: 91, y: 50 },
  },
  {
    // Exocell Mask box + the lit mask, lower left
    productId: "exocell-mask",
    points: "6% 60%, 34% 60%, 34% 79%, 6% 79%",
    label: { x: 20, y: 66 },
  },
  {
    // Exo-NAD peeling box, PH vials and serum bottle
    productId: "exonad",
    points: "34% 58%, 64% 58%, 64% 82%, 34% 82%",
    label: { x: 49, y: 65 },
  },
  {
    // Exotech Gel box + gold sphere, front and centre
    productId: "exotech-gel",
    points: "16% 82%, 53% 82%, 53% 90%, 16% 90%",
    label: { x: 34, y: 85 },
  },
];
