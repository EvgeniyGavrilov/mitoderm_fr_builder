import { useState } from "react";
import { EditableText } from "@app/versioning/EditableText";
import { HoverReveal } from "@app/versioning/HoverReveal";
import { EditableArea, type AreaBounds } from "./EditableArea";
import { Link } from "react-router";
import { products } from "@data/products";
import desktopImage from "./assets/collection-desktop.webp";
import mobileImage from "./assets/collection-mobile.webp";
import "./Component.css";

export interface SpotlightImageMaskProps {
  imgBottomSrc: string;
  imgTopSrc: string;
  radius?: number;
  followDelay?: number;
  className?: string;
  mobileSources?: { imgBottomSrc: string; imgTopSrc: string };
}

type Bounds = AreaBounds;
const hotspots: { id: string; desktop: Bounds; mobile: Bounds }[] = [
  { id: "v-tech-system", desktop: [51.136, 65.887, 9.33, 31.881], mobile: [49.047, 28.5, 20.305, 26.333] },
  { id: "exonad", desktop: [10.616, 43.518, 12.141, 23.273], mobile: [20.305, 33.033, 23.642, 16.333] },
  { id: "exocell-mask", desktop: [24.193, 45.484, 12.859, 19.341], mobile: [81.554, 33.433, 28.885, 15.267] },
  { id: "exotech-gel", desktop: [36.364, 43.889, 10.646, 22.529], mobile: [19.638, 49.9, 18.875, 15.0] },
  { id: "exosignal-hair", desktop: [10.377, 70.67, 14.653, 20.616], mobile: [24.738, 65.667, 33.842, 14.0] },
  { id: "exosignal-spray", desktop: [21.262, 70.191, 6.519, 22.423], mobile: [53.098, 65.2, 14.299, 14.8] },
  { id: "biospicule-serum-renew", desktop: [68.331, 43.464, 5.682, 28.268], mobile: [18.684, 82.7, 14.49, 18.733] },
  { id: "biospicule-serum-defense", desktop: [75.209, 43.252, 5.682, 28.693], mobile: [38.99, 82.733, 14.299, 18.8] },
  { id: "spicule-serum-micro-boost", desktop: [82.297, 42.88, 5.742, 29.437], mobile: [59.771, 82.833, 14.299, 18.733] },
  { id: "derma-recovery-cream", desktop: [90.73, 45.696, 9.928, 23.804], mobile: [79.838, 83.667, 18.78, 17.2] },
  { id: "mitoscan", desktop: [74.073, 73.379, 18.122, 23.273], mobile: [78.551, 65.867, 30.315, 14.4] },
  { id: "mitopen", desktop: [89.922, 71.626, 8.792, 26.78], mobile: [81.888, 49.4, 16.969, 15.733] },
];

function Collection({ mobile, fallback }: { mobile: boolean; fallback: string }) {
  const [areas, setAreas] = useState<Record<string, Bounds>>({});
  return (
    <div className={`SpotlightImageMask-v3__art ${mobile ? "SpotlightImageMask-v3__art--mobile" : "SpotlightImageMask-v3__art--desktop"}`}>
      <img src={mobile ? mobileImage : desktopImage} alt="" onError={(event) => { if (event.currentTarget.src !== fallback) event.currentTarget.src = fallback; }} />
      <nav aria-label="Mitoderm products">
        {hotspots.map(({ id, desktop, mobile: portrait }) => {
          const product = products.find((item) => item.id === id);
          if (!product) return null;
          const bounds = areas[id] ?? (mobile ? portrait : desktop);
          return <EditableArea key={id} bounds={bounds} label={product.name} onChange={(next) => setAreas((current) => ({ ...current, [id]: next }))}>
            <Link to={`/product/${id}`} className="SpotlightImageMask-v3__hotspot" aria-label={product.name}>
              <HoverReveal className="SpotlightImageMask-v3__tooltip"><EditableText>{product.name}</EditableText> <span aria-hidden="true">↗</span></HoverReveal>
            </Link>
          </EditableArea>;
        })}
      </nav>
    </div>
  );
}

export function Component({ imgTopSrc, className = "", mobileSources }: SpotlightImageMaskProps) {
  return <section className={`SpotlightImageMask-v3 ${className}`}>
    <Collection mobile={false} fallback={imgTopSrc} />
    <Collection mobile fallback={mobileSources?.imgTopSrc ?? imgTopSrc} />
  </section>;
}
export { Component as SpotlightImageMask };
