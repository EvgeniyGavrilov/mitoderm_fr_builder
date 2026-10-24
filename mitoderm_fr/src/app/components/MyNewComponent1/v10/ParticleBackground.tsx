import { useEffect, useRef } from "react";

export function ParticleBackground() {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    let dispose: (() => void) | undefined;
    const element = host.current;
    if (!element) return;
    // Keep three.js out of the initial bundle and the v1 rendering path.
    void import("./particleScene").then(({ mountParticleScene }) => {
      if (!cancelled) dispose = mountParticleScene(element);
    }).catch(() => {
      // The CSS scene remains visible when WebGL or the chunk is unavailable.
    });
    return () => { cancelled = true; dispose?.(); };
  }, []);

  return <div ref={host} className="MyNewComponent1-v10__particles" aria-hidden="true" />;
}
