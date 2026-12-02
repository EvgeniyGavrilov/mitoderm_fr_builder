import type { ComponentPropsWithoutRef } from "react";
import { useVersionInspection } from "./EditingContext";

/** Exposes hover-only content when its owning component is inspected. */
export function HoverReveal({ style, ...props }: ComponentPropsWithoutRef<"span">) {
  const inspecting = useVersionInspection();
  return <span {...props} data-hover-inspection={inspecting ? "true" : undefined} style={inspecting ? { ...style, opacity: 1, visibility: "visible", pointerEvents: "auto" } : style} />;
}
