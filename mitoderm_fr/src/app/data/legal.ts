import { dataText, type KeyedLocalized } from "@i18n/dataTranslations";

/** A paragraph, a bullet list, or a paragraph carrying one outbound link. */
export type LegalBlock =
  | { type: "p"; text: KeyedLocalized }
  | { type: "ul"; items: KeyedLocalized[] }
  | { type: "link"; text: KeyedLocalized; href: string; label: KeyedLocalized };

export type LegalSection = { id: string; title: KeyedLocalized; blocks: LegalBlock[] };

export type LegalDoc = {
  slug: string;
  kicker: KeyedLocalized;
  title: KeyedLocalized;
  updated: KeyedLocalized;
  intro: KeyedLocalized;
  sections: LegalSection[];
};

const privacy: LegalDoc = {
  slug: "privacy",
  kicker: dataText("data.legal.privacy.kicker"),
  title: dataText("data.legal.privacy.title"),
  updated: dataText("data.legal.privacy.updated"),
  intro: dataText("data.legal.privacy.intro"),
  sections: [
    {
      id: "holder",
      title: dataText("data.legal.privacy.sections.holder.title"),
      blocks: [
        {
          type: "p",
          text: dataText("data.legal.privacy.sections.holder.blocks.0.text"),
        },
        {
          type: "p",
          text: dataText("data.legal.privacy.sections.holder.blocks.1.text"),
        },
      ],
    },
    {
      id: "collect",
      title: dataText("data.legal.privacy.sections.collect.title"),
      blocks: [
        {
          type: "p",
          text: dataText("data.legal.privacy.sections.collect.blocks.0.text"),
        },
        {
          type: "ul",
          items: [
            dataText("data.legal.privacy.sections.collect.blocks.1.items.0"),
            dataText("data.legal.privacy.sections.collect.blocks.1.items.1"),
            dataText("data.legal.privacy.sections.collect.blocks.1.items.2"),
            dataText("data.legal.privacy.sections.collect.blocks.1.items.3"),
            dataText("data.legal.privacy.sections.collect.blocks.1.items.4"),
            dataText("data.legal.privacy.sections.collect.blocks.1.items.5"),
          ],
        },
      ],
    },
    {
      id: "purposes",
      title: dataText("data.legal.privacy.sections.purposes.title"),
      blocks: [
        {
          type: "p",
          text: dataText("data.legal.privacy.sections.purposes.blocks.0.text"),
        },
        {
          type: "ul",
          items: [
            dataText("data.legal.privacy.sections.purposes.blocks.1.items.0"),
            dataText("data.legal.privacy.sections.purposes.blocks.1.items.1"),
            dataText("data.legal.privacy.sections.purposes.blocks.1.items.2"),
            dataText("data.legal.privacy.sections.purposes.blocks.1.items.3"),
            dataText("data.legal.privacy.sections.purposes.blocks.1.items.4"),
            dataText("data.legal.privacy.sections.purposes.blocks.1.items.5"),
          ],
        },
      ],
    },
    {
      id: "basis",
      title: dataText("data.legal.privacy.sections.basis.title"),
      blocks: [
        {
          type: "p",
          text: dataText("data.legal.privacy.sections.basis.blocks.0.text"),
        },
      ],
    },
    {
      id: "marketing",
      title: dataText("data.legal.privacy.sections.marketing.title"),
      blocks: [
        {
          type: "p",
          text: dataText("data.legal.privacy.sections.marketing.blocks.0.text"),
        },
      ],
    },
    {
      id: "sharing",
      title: dataText("data.legal.privacy.sections.sharing.title"),
      blocks: [
        {
          type: "p",
          text: dataText("data.legal.privacy.sections.sharing.blocks.0.text"),
        },
        {
          type: "ul",
          items: [
            dataText("data.legal.privacy.sections.sharing.blocks.1.items.0"),
            dataText("data.legal.privacy.sections.sharing.blocks.1.items.1"),
            dataText("data.legal.privacy.sections.sharing.blocks.1.items.2"),
          ],
        },
      ],
    },
    {
      id: "transfers",
      title: dataText("data.legal.privacy.sections.transfers.title"),
      blocks: [
        {
          type: "p",
          text: dataText("data.legal.privacy.sections.transfers.blocks.0.text"),
        },
      ],
    },
    {
      id: "retention",
      title: dataText("data.legal.privacy.sections.retention.title"),
      blocks: [
        {
          type: "p",
          text: dataText("data.legal.privacy.sections.retention.blocks.0.text"),
        },
        {
          type: "ul",
          items: [
            dataText("data.legal.privacy.sections.retention.blocks.1.items.0"),
            dataText("data.legal.privacy.sections.retention.blocks.1.items.1"),
            dataText("data.legal.privacy.sections.retention.blocks.1.items.2"),
            dataText("data.legal.privacy.sections.retention.blocks.1.items.3"),
          ],
        },
      ],
    },
    {
      id: "security",
      title: dataText("data.legal.privacy.sections.security.title"),
      blocks: [
        {
          type: "p",
          text: dataText("data.legal.privacy.sections.security.blocks.0.text"),
        },
      ],
    },
    {
      id: "breach",
      title: dataText("data.legal.privacy.sections.breach.title"),
      blocks: [
        {
          type: "p",
          text: dataText("data.legal.privacy.sections.breach.blocks.0.text"),
        },
      ],
    },
    {
      id: "rights",
      title: dataText("data.legal.privacy.sections.rights.title"),
      blocks: [
        {
          type: "p",
          text: dataText("data.legal.privacy.sections.rights.blocks.0.text"),
        },
        {
          type: "ul",
          items: [
            dataText("data.legal.privacy.sections.rights.blocks.1.items.0"),
            dataText("data.legal.privacy.sections.rights.blocks.1.items.1"),
            dataText("data.legal.privacy.sections.rights.blocks.1.items.2"),
            dataText("data.legal.privacy.sections.rights.blocks.1.items.3"),
            dataText("data.legal.privacy.sections.rights.blocks.1.items.4"),
            dataText("data.legal.privacy.sections.rights.blocks.1.items.5"),
          ],
        },
      ],
    },
    {
      id: "cookies",
      title: dataText("data.legal.privacy.sections.cookies.title"),
      blocks: [
        {
          type: "p",
          text: dataText("data.legal.privacy.sections.cookies.blocks.0.text"),
        },
      ],
    },
    {
      id: "children",
      title: dataText("data.legal.privacy.sections.children.title"),
      blocks: [
        {
          type: "p",
          text: dataText("data.legal.privacy.sections.children.blocks.0.text"),
        },
      ],
    },
    {
      id: "authority",
      title: dataText("data.legal.privacy.sections.authority.title"),
      blocks: [
        {
          type: "link",
          text: dataText("data.legal.privacy.sections.authority.blocks.0.text"),
          href: "https://www.gov.il/en/departments/the_privacy_protection_authority",
          label: dataText("data.legal.privacy.sections.authority.blocks.0.label"),
        },
      ],
    },
    {
      id: "changes",
      title: dataText("data.legal.privacy.sections.changes.title"),
      blocks: [
        {
          type: "p",
          text: dataText("data.legal.privacy.sections.changes.blocks.0.text"),
        },
      ],
    },
    {
      id: "contact",
      title: dataText("data.legal.privacy.sections.contact.title"),
      blocks: [
        {
          type: "link",
          text: dataText("data.legal.privacy.sections.contact.blocks.0.text"),
          href: "mailto:info@mitoderm.com",
          label: dataText("data.legal.privacy.sections.contact.blocks.0.label"),
        },
      ],
    },
  ],
};

const terms: LegalDoc = {
  slug: "terms",
  kicker: dataText("data.legal.terms.kicker"),
  title: dataText("data.legal.terms.title"),
  updated: dataText("data.legal.terms.updated"),
  intro: dataText("data.legal.terms.intro"),
  sections: [
    {
      id: "professional",
      title: dataText("data.legal.terms.sections.professional.title"),
      blocks: [
        {
          type: "p",
          text: dataText("data.legal.terms.sections.professional.blocks.0.text"),
        },
      ],
    },
    {
      id: "content",
      title: dataText("data.legal.terms.sections.content.title"),
      blocks: [
        {
          type: "p",
          text: dataText("data.legal.terms.sections.content.blocks.0.text"),
        },
      ],
    },
    {
      id: "availability",
      title: dataText("data.legal.terms.sections.availability.title"),
      blocks: [
        {
          type: "p",
          text: dataText("data.legal.terms.sections.availability.blocks.0.text"),
        },
      ],
    },
    {
      id: "law",
      title: dataText("data.legal.terms.sections.law.title"),
      blocks: [
        {
          type: "p",
          text: dataText("data.legal.terms.sections.law.blocks.0.text"),
        },
      ],
    },
  ],
};

const cookies: LegalDoc = {
  slug: "cookies",
  kicker: dataText("data.legal.cookies.kicker"),
  title: dataText("data.legal.cookies.title"),
  updated: dataText("data.legal.cookies.updated"),
  intro: dataText("data.legal.cookies.intro"),
  sections: [
    {
      id: "categories",
      title: dataText("data.legal.cookies.sections.categories.title"),
      blocks: [
        {
          type: "ul",
          items: [
            dataText("data.legal.cookies.sections.categories.blocks.0.items.0"),
            dataText("data.legal.cookies.sections.categories.blocks.0.items.1"),
            dataText("data.legal.cookies.sections.categories.blocks.0.items.2"),
          ],
        },
      ],
    },
    {
      id: "control",
      title: dataText("data.legal.cookies.sections.control.title"),
      blocks: [
        {
          type: "p",
          text: dataText("data.legal.cookies.sections.control.blocks.0.text"),
        },
      ],
    },
  ],
};

const accessibility: LegalDoc = {
  slug: "accessibility",
  kicker: dataText("data.legal.accessibility.kicker"),
  title: dataText("data.legal.accessibility.title"),
  updated: dataText("data.legal.accessibility.updated"),
  intro: dataText("data.legal.accessibility.intro"),
  sections: [
    {
      id: "standard",
      title: dataText("data.legal.accessibility.sections.standard.title"),
      blocks: [
        {
          type: "p",
          text: dataText("data.legal.accessibility.sections.standard.blocks.0.text"),
        },
      ],
    },
    {
      id: "limits",
      title: dataText("data.legal.accessibility.sections.limits.title"),
      blocks: [
        {
          type: "p",
          text: dataText("data.legal.accessibility.sections.limits.blocks.0.text"),
        },
      ],
    },
    {
      id: "contact",
      title: dataText("data.legal.accessibility.sections.contact.title"),
      blocks: [
        {
          type: "link",
          text: dataText("data.legal.accessibility.sections.contact.blocks.0.text"),
          href: "mailto:info@mitoderm.com",
          label: dataText("data.legal.accessibility.sections.contact.blocks.0.label"),
        },
      ],
    },
  ],
};

export const legalDocs: LegalDoc[] = [privacy, terms, cookies, accessibility];

export function getLegalDoc(slug?: string) {
  return legalDocs.find((d) => d.slug === slug);
}
