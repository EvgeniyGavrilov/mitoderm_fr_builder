import { dataText, type KeyedLocalized } from "@i18n/dataTranslations";

export type ArticleCategory = "science" | "protocols" | "business" | "longevity";

/** A rich body block, for articles that need subheads and lists. */
export type ArticleBlock =
  | { type: "p"; text: KeyedLocalized }
  | { type: "h2"; text: KeyedLocalized }
  | { type: "ul"; items: KeyedLocalized[] };

export type Article = {
  id: string;
  category: ArticleCategory;
  /** Overrides the category label in the eyebrow, e.g. "Patient guide · Timeline". */
  kicker?: KeyedLocalized;
  readMinutes: number;
  date: KeyedLocalized;
  image: string;
  title: KeyedLocalized;
  excerpt: KeyedLocalized;
  /** Plain paragraphs; used when `blocks` is absent. */
  body: KeyedLocalized[];
  /** Structured body, preferred when present. */
  blocks?: ArticleBlock[];
  byline?: KeyedLocalized;
  /** Product ids surfaced as "featured in this protocol". */
  products?: string[];
  featured?: boolean;
};

const img = (id: string) =>
  `https://images.unsplash.com/photo-${id}?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1200`;

export const articles: Article[] = [
  {
    id: "exosome-results-timeline",
    category: "protocols",
    kicker: dataText("data.articles.articles.exosome-results-timeline.kicker"),
    readMinutes: 5,
    date: dataText("data.articles.articles.exosome-results-timeline.date"),
    image: img("1616394584738-fc6e612e71b9"),
    featured: true,
    byline: dataText("data.articles.articles.exosome-results-timeline.byline"),
    products: ["v-tech-system", "exosignal-hair", "exocell-mask"],
    title: dataText("data.articles.articles.exosome-results-timeline.title"),
    excerpt: dataText("data.articles.articles.exosome-results-timeline.excerpt"),
    body: [],
    blocks: [
      {
        type: "p",
        text: dataText("data.articles.articles.exosome-results-timeline.blocks.0.text"),
      },
      {
        type: "h2",
        text: dataText("data.articles.articles.exosome-results-timeline.blocks.1.text"),
      },
      {
        type: "ul",
        items: [
          dataText("data.articles.articles.exosome-results-timeline.blocks.2.items.0"),
          dataText("data.articles.articles.exosome-results-timeline.blocks.2.items.1"),
          dataText("data.articles.articles.exosome-results-timeline.blocks.2.items.2"),
          dataText("data.articles.articles.exosome-results-timeline.blocks.2.items.3"),
        ],
      },
      {
        type: "h2",
        text: dataText("data.articles.articles.exosome-results-timeline.blocks.3.text"),
      },
      {
        type: "ul",
        items: [
          dataText("data.articles.articles.exosome-results-timeline.blocks.4.items.0"),
          dataText("data.articles.articles.exosome-results-timeline.blocks.4.items.1"),
          dataText("data.articles.articles.exosome-results-timeline.blocks.4.items.2"),
        ],
      },
      {
        type: "h2",
        text: dataText("data.articles.articles.exosome-results-timeline.blocks.5.text"),
      },
      {
        type: "p",
        text: dataText("data.articles.articles.exosome-results-timeline.blocks.6.text"),
      },
      {
        type: "h2",
        text: dataText("data.articles.articles.exosome-results-timeline.blocks.7.text"),
      },
      {
        type: "p",
        text: dataText("data.articles.articles.exosome-results-timeline.blocks.8.text"),
      },
      {
        type: "h2",
        text: dataText("data.articles.articles.exosome-results-timeline.blocks.9.text"),
      },
      {
        type: "p",
        text: dataText("data.articles.articles.exosome-results-timeline.blocks.10.text"),
      },
    ],
  },
  {
    id: "exosomes-in-aesthetic-medicine",
    category: "science",
    readMinutes: 8,
    date: dataText("data.articles.articles.exosomes-in-aesthetic-medicine.date"),
    image: img("1748543669178-efd3de4e64e0"),
    title: dataText("data.articles.articles.exosomes-in-aesthetic-medicine.title"),
    excerpt: dataText("data.articles.articles.exosomes-in-aesthetic-medicine.excerpt"),
    body: [
      dataText("data.articles.articles.exosomes-in-aesthetic-medicine.body.0"),
      dataText("data.articles.articles.exosomes-in-aesthetic-medicine.body.1"),
    ],
  },
  {
    id: "v-tech-protocol-mature-skin",
    category: "protocols",
    readMinutes: 6,
    date: dataText("data.articles.articles.v-tech-protocol-mature-skin.date"),
    image: img("1745159338135-39f6b462b382"),
    title: dataText("data.articles.articles.v-tech-protocol-mature-skin.title"),
    excerpt: dataText("data.articles.articles.v-tech-protocol-mature-skin.excerpt"),
    body: [
      dataText("data.articles.articles.v-tech-protocol-mature-skin.body.0"),
      dataText("data.articles.articles.v-tech-protocol-mature-skin.body.1"),
    ],
  },
  {
    id: "nad-cellular-longevity",
    category: "longevity",
    readMinutes: 10,
    date: dataText("data.articles.articles.nad-cellular-longevity.date"),
    image: img("1775526634433-9108351b38c9"),
    title: dataText("data.articles.articles.nad-cellular-longevity.title"),
    excerpt: dataText("data.articles.articles.nad-cellular-longevity.excerpt"),
    body: [
      dataText("data.articles.articles.nad-cellular-longevity.body.0"),
      dataText("data.articles.articles.nad-cellular-longevity.body.1"),
    ],
  },
  {
    id: "pricing-premium-treatments",
    category: "business",
    readMinutes: 7,
    date: dataText("data.articles.articles.pricing-premium-treatments.date"),
    image: img("1778584396250-93044daeeefe"),
    title: dataText("data.articles.articles.pricing-premium-treatments.title"),
    excerpt: dataText("data.articles.articles.pricing-premium-treatments.excerpt"),
    body: [
      dataText("data.articles.articles.pricing-premium-treatments.body.0"),
      dataText("data.articles.articles.pricing-premium-treatments.body.1"),
    ],
  },
  {
    id: "scalp-health-exosignal",
    category: "protocols",
    readMinutes: 5,
    date: dataText("data.articles.articles.scalp-health-exosignal.date"),
    image: img("1748543668646-e81cda0890f3"),
    title: dataText("data.articles.articles.scalp-health-exosignal.title"),
    excerpt: dataText("data.articles.articles.scalp-health-exosignal.excerpt"),
    body: [
      dataText("data.articles.articles.scalp-health-exosignal.body.0"),
      dataText("data.articles.articles.scalp-health-exosignal.body.1"),
    ],
  },
  {
    id: "mitoscan-consultations",
    category: "science",
    readMinutes: 9,
    date: dataText("data.articles.articles.mitoscan-consultations.date"),
    image: img("1745159338135-39f6b462b382"),
    title: dataText("data.articles.articles.mitoscan-consultations.title"),
    excerpt: dataText("data.articles.articles.mitoscan-consultations.excerpt"),
    body: [
      dataText("data.articles.articles.mitoscan-consultations.body.0"),
      dataText("data.articles.articles.mitoscan-consultations.body.1"),
    ],
  },
];

export function getArticle(id: string) {
  return articles.find((a) => a.id === id);
}
