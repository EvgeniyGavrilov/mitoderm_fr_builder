import { EditableText } from "@app/versioning/EditableText";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { Link, useLocation } from "react-router";
import { Logo } from "@components/Logo";
import { LanguageSwitcher } from "@components/LanguageSwitcher";
import type { NavbarKey } from "./Component.dict";

const links: { key: NavbarKey; to: string }[] = [
  // The catalogue lives inside the collection section, so it has no own entry.
  { key: "nav.collection", to: "/#collection" },
  { key: "nav.specialists", to: "/specialists" },
  { key: "nav.journal", to: "/journal" },
  { key: "nav.events", to: "/events" },
  { key: "nav.mitocard", to: "/mitocard" },
];

export function Component() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const isHome = pathname === "/";

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Inner pages always need a readable bar; home is transparent until scrolled.
  const solid = scrolled || !isHome;

  return (
    <header
      data-scene-scroll-anchor="site-header"
      className="fixed top-0 left-0 right-0 z-50 transition-all duration-500"
      style={{
        backgroundColor: solid ? "var(--mito-bar)" : "transparent",
        backdropFilter: solid ? "blur(18px)" : "none",
        borderBottom: solid ? "1px solid var(--mito-hairline)" : "1px solid transparent",
      }}
    >
      <div className="mx-auto max-w-[1400px] px-6 lg:px-10">
        <div className="flex h-[76px] items-center justify-between">
          <Link  to="/" className="focus-ring flex items-center"><Logo height={44} /></Link>

          <nav className="hidden items-center gap-8 lg:flex">
            {links.map((l) => (
              <EditableText as={Link} translationKey={l.key}
                key={l.key}
                to={l.to}
                className="nav-link text-[0.82rem] tracking-[0.18em] uppercase focus-ring"
              />
            ))}
          </nav>

          <div className="hidden items-center gap-4 lg:flex">
            <LanguageSwitcher />
            <EditableText as={Link} translationKey="nav.partner"
              to="/#contact"
              className="btn-outline-gold inline-flex items-center rounded-full px-6 py-2.5 text-[0.78rem] tracking-[0.18em] uppercase focus-ring"
            />
          </div>

          <div className="flex items-center gap-3 lg:hidden">
            <LanguageSwitcher />
            <EditableText as="button"
              style={{ color: "var(--mito-cream)" }}
              onClick={() => setOpen((o) => !o)}
              aria-label="Toggle menu"
              className="focus-ring"
            >
              {open ? <X size={24} /> : <Menu size={24} />}
            </EditableText>
          </div>
        </div>
      </div>

      {open && (
        <div
          className="lg:hidden"
          style={{ backgroundColor: "var(--mito-drawer)", borderTop: "1px solid var(--mito-hairline)" }}
        >
          <div className="flex flex-col px-6 py-6">
            {links.map((l) => (
              <EditableText as={Link} translationKey={l.key}
                key={l.key}
                to={l.to}
                onClick={() => setOpen(false)}
                className="py-3 text-[0.95rem] tracking-[0.14em] uppercase"
                style={{ color: "var(--mito-text-soft)" }}
              />
            ))}
            <EditableText as={Link} translationKey="nav.partner"
              to="/#contact"
              onClick={() => setOpen(false)}
              className="focus-ring mt-4 inline-flex items-center justify-center rounded-full px-6 py-3 text-[0.8rem] tracking-[0.18em] uppercase"
              style={{
                backgroundColor: "var(--mito-gold)",
                color: "var(--mito-on-gold)",
                fontFamily: "var(--font-body)",
              }}
            />
          </div>
        </div>
      )}
    </header>
  );
}
