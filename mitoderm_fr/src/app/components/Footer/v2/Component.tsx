import type { DictKey } from "@i18n/dictionary";
import { EditableText } from "@app/versioning/EditableText";
import { Link } from "react-router";
import { Logo } from "@components/Logo";
import { Instagram, Linkedin, Facebook } from "lucide-react";
import type { FooterKey } from "./Component.dict";
import { productLines } from "@data/products";
import { BuildVersion } from "../BuildVersion";

type FooterLink = { key: FooterKey; to: string };

/** Brand profiles — swap the handles if the official accounts differ. */
const socials = [
  { Icon: Instagram, label: "Instagram", href: "https://www.instagram.com/mitoderm/" },
  { Icon: Linkedin, label: "LinkedIn", href: "https://www.linkedin.com/company/mitoderm/" },
  { Icon: Facebook, label: "Facebook", href: "https://www.facebook.com/mitoderm/" },
];

/** The legal notices, each on its own page. */
const legal: FooterLink[] = [
  { key: "footer.privacy", to: "/privacy" },
  { key: "footer.terms", to: "/terms" },
  { key: "footer.cookies", to: "/cookies" },
  { key: "footer.accessibility", to: "/accessibility" },
];

export function Component() {

  const groups: { title: FooterKey; links: { to: string; translationKey: DictKey }[] }[] = [
    {
      title: "footer.lines",
      links: productLines
        .filter((l) => !l.comingSoon)
        .map((l) => ({ translationKey: l.name.translationKey, to: `/#line-${l.id}` })),
    },
    {
      title: "footer.explore",
      links: (
        [
          { key: "nav.specialists", to: "/specialists" },
          { key: "nav.journal", to: "/journal" },
          { key: "nav.events", to: "/events" },
          { key: "footer.science", to: "/#science" },
        ] as FooterLink[]
      ).map((l) => ({ translationKey: l.key, to: l.to })),
    },
    {
      title: "footer.company",
      links: (
        [
          { key: "footer.philosophy", to: "/#philosophy" },
          { key: "nav.partner", to: "/#contact" },
          { key: "footer.contact", to: "/#contact" },
        ] as FooterLink[]
      ).map((l) => ({ translationKey: l.key, to: l.to })),
    },
  ];

  return (
    <footer data-version="v2" style={{ backgroundColor: "var(--mito-black)", borderTop: "4px solid var(--mito-gold)" }}>
      <div className="mx-auto max-w-[1300px] px-6 py-10 lg:px-10">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Logo height={44} />
            <EditableText as="p" translationKey="footer.tagline"
              className="mt-6 max-w-xs text-[0.92rem] leading-relaxed"
              style={{ color: "var(--mito-text-quiet)", fontFamily: "var(--font-body)", fontWeight: 300 }}
            />
            <div className="mt-6 flex gap-3">
              {socials.map(({ Icon, label, href }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="focus-ring flex h-9 w-9 items-center justify-center rounded-full transition-colors hover:border-[var(--mito-gold)]"
                  style={{ border: "1px solid var(--mito-hairline-cream)", color: "var(--mito-text-mid)" }}
                  aria-label={`Mitoderm on ${label}`}
                >
                  <Icon size={16} />
                </a>
              ))}
            </div>
          </div>

          {groups.map((g) => (
            <div key={g.title}>
              <EditableText as="h4" translationKey={g.title}
                className="text-[0.72rem] uppercase tracking-[0.24em]"
                style={{ color: "var(--mito-gold)", fontFamily: "var(--font-body)" }}
              />
              <ul className="mt-5 space-y-3">
                {g.links.map((l) => (
                  <li key={l.translationKey ?? l.to}>
                    <EditableText as={Link} translationKey={l.translationKey} to={l.to} className="footer-link focus-ring text-[0.92rem]" />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div
          className="mt-8 flex flex-col items-center justify-between gap-4 pt-8 sm:flex-row"
          style={{ borderTop: "1px solid var(--mito-hairline-soft)" }}
        >
          <EditableText as="p"  className="text-[0.8rem]" style={{ color: "var(--mito-text-hush)" }} translationKey="footer.rights" prefix={<>
            © {new Date().getFullYear()} Mitoderm Ltd. </>} />
          <BuildVersion />
          <div className="flex gap-6">
            {legal.map(({ key, to }) => (
              <EditableText as={Link} translationKey={key}
                key={key}
                to={to}
                className="footer-link focus-ring text-[0.8rem]"
                style={{ color: "var(--mito-text-hush)" }}
              />
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
