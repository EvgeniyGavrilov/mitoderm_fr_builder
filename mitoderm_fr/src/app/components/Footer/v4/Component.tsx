import "./Component.css";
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
    <footer data-version="v4" className="mito-footer-v4">
      <div className="mito-footer-v4__background" aria-hidden="true">
        <div className="mito-footer-v4__glow mito-footer-v4__glow--gold" />
        <div className="mito-footer-v4__glow mito-footer-v4__glow--aura" />
        <div className="mito-footer-v4__orbits">
          <span /><span /><span />
        </div>
      </div>
      <div className="mito-footer-v4__content mx-auto max-w-[1300px] px-6 py-16 lg:px-10 lg:py-20">
        <div className="mito-footer-v4__grid">
          <div className="mito-footer-v4__brand">
            <Logo height={64} />
            <EditableText as="p" translationKey="footer.tagline"
              className="mito-footer-v4__tagline"
            />
            <div className="mt-7 flex gap-3">
              {socials.map(({ Icon, label, href }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="mito-footer-v4__social focus-ring"
                  aria-label={`Mitoderm on ${label}`}
                >
                  <Icon size={18} aria-hidden="true" />
                </a>
              ))}
            </div>
          </div>

          {groups.map((group) => (
            <div key={group.title} className="mito-footer-v4__group">
              <EditableText as="h4" translationKey={group.title}
                className="mito-footer-v4__heading"
              />
              <ul className="mt-5 space-y-2">
                {group.links.map((link) => (
                  <li key={link.translationKey}>
                    <EditableText as={Link} translationKey={link.translationKey}
                      to={link.to} className="mito-footer-v4__link focus-ring" />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mito-footer-v4__bottom">
          <EditableText as="p" className="mito-footer-v4__copyright"
            translationKey="footer.rights"
            prefix={<>© {new Date().getFullYear()} Mitoderm Ltd. </>}
            suffix={<BuildVersion />}
          />
          <div className="mito-footer-v4__legal">
            {legal.map(({ key, to }) => (
              <EditableText as={Link} translationKey={key}
                key={key} to={to} className="mito-footer-v4__link focus-ring"
              />
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
