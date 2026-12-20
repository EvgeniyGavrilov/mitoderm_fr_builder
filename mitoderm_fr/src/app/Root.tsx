import "./SharedLighting.css";
import { RoutingMapLauncher } from "@app/routing/RoutingMap";
import { useLayoutEffect } from "react";
import { Outlet, useLocation } from "react-router";
import { Navbar } from "@components/Navbar";
import { Footer } from "@components/Footer";
import { CookieBanner } from "@components/CookieBanner";

export function Root() {
  const { pathname, hash } = useLocation();

  // Reset before passive scene initialization and the first animation frame:
  // a new scene must not sample the previous page's scroll position.
  useLayoutEffect(() => {
    if (hash) {
      const el = document.getElementById(hash.slice(1));
      if (el) {
        el.scrollIntoView({ behavior: "smooth" });
        return;
      }
    }
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [pathname, hash]);

  return (
    <div className="mito-site min-h-screen w-full" style={{ backgroundColor: "var(--mito-black)" }}>
      <div className="mito-site__light" aria-hidden="true" />
      {/* A normal-flow marker preserves the header's origin while Navbar is fixed. */}
      <div data-scene-anchor="site-header" aria-hidden="true" />
      <Navbar />
      <main>
        <Outlet />
      </main>
      <Footer />
      <CookieBanner />
      {import.meta.env.DEV && import.meta.env.MODE === "versions" && <RoutingMapLauncher />}
    </div>
  );
}
