# Product Categories: equal cards, expand-to-reveal, Professional / Home use, product links

## Context

`src/app/components/ProductCategories.tsx` sits right after `Intro` on the home
page (`src/app/pages/Home.tsx`) and is the catalogue entry screen. The two
screenshots the user sent show what is wrong with the current state:

- Biospicules and Face span the full row (`const wide = shots.length >= 4`) while
  Hair and Devices are half cards, so the four "buttons" are not the same size.
  The user wants all four equal, two per row.
- The whole card is one `<a href="#line-…">`, so clicking anywhere scrolls to the
  line poster further down the page. The user wants a click to land on the
  **product itself** (`/product/:id`), where the technology and the reasons to
  choose Mitoderm are explained.
- Nothing says which product is for the clinic and which is for home. The user
  wants exactly one terminology used everywhere, and the split shown **after**
  opening one of the four buttons (and on the product page) — not on the
  overview grid.
- Card interaction should be: press a category → its products reveal one after
  another ("раскрывается по очереди").

The correct clinic/home mapping, from the user:

| Line | Professional use | Home use |
| --- | --- | --- |
| Biospicules | Spicule Serum Micro Boost 10% | Cell Renew 1.5%, Cellular Age Defense 2.5%, Derma Recovery Cream |
| Synthetic Exosomes Face | V-Tech System, Exo-NAD, Exocell Mask | Exotech Gel |
| Hair & Scalp | Exosignal Hair | Exosignal Spray Home |
| Devices | Mitoscan, Mitopen | — |

Exotech Gel is already in the `face` line, not `hair` — no data move needed
there; Hair holds only the two Exosignal products, as the user described.

Terminology, one wording everywhere: **Professional use** / **Home use**
(RU «Профессиональное применение» / «Домашний уход», HE «שימוש מקצועי» /
«טיפוח ביתי»).

Per the follow-up answer, "What is a spicule" belongs on the product page rather
than as a standalone home section, with a home-page version allowed at my
discretion — so one line-aware explainer component is built and used in both
places.

## 1. Data: mark each product's use (`src/app/data/products.ts`)

Add to the `Product` type, keeping the existing `Localized` / `L()` idiom:

```ts
/** Who applies it: in the clinic by a professional, or by the client at home. */
use: "professional" | "home";
```

Fill it on all twelve products per the table above. Nothing else in the file
changes — `LineId`, `line` values (Exo-NAD keeps `line: "peeling"`) and
`productsByLine` stay as they are.

Also add a tiny helper next to `productsByLine`, used by both the card and the
product page so the grouping rule lives in one place:

```ts
export function splitByUse(list: Product[]) {
  return {
    professional: list.filter((p) => p.use === "professional"),
    home: list.filter((p) => p.use === "home"),
  };
}
```

## 2. Four equal cards that expand (`src/app/components/ProductCategories.tsx`)

- Delete the derived `wide` flag and the `lg:col-span-2` class: the grid stays
  `grid-cols-1 lg:grid-cols-2`, so all four cards are one size, two per row.
- Replace the single-row `flex` pack strip with a **two-column pack grid** whose
  cells have one fixed height (`clamp(120px, 12vw, 150px)`) and `object-contain`
  `object-bottom` images. In a half-width card each cell is ≈260 px wide, which
  is enough for the widest pack (Exotech Gel, aspect ≈1.9) to fill that height,
  so every pack in every card renders at the same size — the reason the old
  `flexGrow`/`flexBasis: 0` trick existed. `Shot.grow` and `Category.zoom` are
  then dead and come out; `shots` becomes `string[]` of product ids.
- Reserve two pack rows in every card so the four cards are exactly equal in
  height even though Hair and Devices only hold two packs.
- Turn the card from `motion.a` into a `motion.div` whose header is a
  `<button type="button" aria-expanded aria-controls>` toggle. One `useState`
  in `ProductCategories` holds the open category id (`LineId | null`), so opening
  one closes the others.
- The expanded panel, animated with `motion` `AnimatePresence` (`height: 0 → auto`,
  each row `delay: i * 0.06` so products appear in turn):
  - A **Professional use** group and a **Home use** group, rendered only when
    non-empty, each headed by a small uppercase label — gold
    (`--mito-gold`) for professional, quiet (`--mito-text-quiet`) for home, with
    the existing hairline rule under it.
  - Inside each group, one row per product: `<Link to={`/product/${p.id}`}>` with
    the pack thumbnail, `p.name`, `tr(p.subtitle)` and the `ArrowRight` icon —
    this is the "click lands on the product, not the line" requirement.
  - A closing secondary `<a href={`#line-${line}`}>` keeping the existing
    `cats.explore` label, so the line poster is still reachable.
- Collapsed cards keep the pack grid clickable: each pack cell is itself a
  `Link` to that product, so a product can be reached without expanding.
- Card copy loses nothing: title, gold rule and `cats.N.sub` stay; the bottom
  subtitle strip is replaced by the expand affordance (a `ChevronDown` from
  `lucide-react` that rotates when open).

## 3. Line-aware explainer (`src/app/components/TechExplainer.tsx`, new)

One section component, `<TechExplainer line={LineId} />`, that answers "what is
this technology" in the brand voice:

- `biospicules` → "What is a spicule?" — marine micro-needles, micro-channeling
  without a device, why the 10% concentrate is professional and the 1.5% / 2.5%
  serums are home care.
- `face` and `peeling` → "What are synthetic exosomes?"
- `hair` → the same signalling explanation, scalp-focused.
- `devices` → diagnostics and active delivery.

Structure: kicker, `h2`, a lead paragraph and three short steps, all colours from
`--mito-*` and only `var(--font-display)` / `var(--font-body)` — the same shell
as `src/app/components/WhyMitoderm.tsx`, which is the pattern to copy. Text is
descriptive, with no medical or clinical-outcome claims.

## 4. Product page (`src/app/pages/ProductDetail.tsx`)

- Next to the line name and `product.badge`, add a **use pill**: filled gold
  (`--mito-gold` on `--mito-on-gold`) for `professional`, outlined
  (`--mito-gold-faint` border, `--mito-gold-soft` text) for `home`, labelled with
  the shared dictionary keys. This is the accent the user asked for on
  Exosignal Hair (professional) and Exosignal Spray (home).
- Under the existing highlights grid, render `<TechExplainer line={product.line} />`
  followed by the existing `<WhyMitoderm />` — reused as-is, it takes no props —
  so "what is a spicule" and "why we are better" live on the product page exactly
  as requested. `WhyMitoderm` carries `id="why"`; on this page that duplicate id
  is harmless because the home page is a separate route.
- The related-products grid gains the same small use pill on each card.

## 5. Home page (`src/app/pages/Home.tsx`)

Order becomes:

```
Hero · Intro · ProductCategories · TechExplainer line="biospicules" · WhyMitoderm
· Philosophy · ProductShowcase · Science · Trust · CTA
```

`WhyMitoderm` moves up out of its old slot rather than being duplicated. One
explainer instance on the home page (the spicule one, the concept that needs
explaining most) keeps the page from repeating itself.

## 6. Dictionary (`src/app/i18n/dictionary.ts`)

New keys in EN / RU / HE, following the existing `satisfies Record<string, Entry>`
shape:

- `use.professional`, `use.home` — the two labels, used by the card, the product
  page pill and the related cards.
- `cats.open` / `cats.close` — the toggle's accessible label.
- `tech.<line>.kicker` / `.title` / `.lead` / `.1|2|3.title` / `.1|2|3.body` for
  the four explainer variants.

## Styling constraint (standing requirement)

No new colours, sizes or fonts: every value comes from the `--mito-*` custom
properties in `src/styles/theme.css`, and text uses only `var(--font-display)` /
`var(--font-body)`.

## Critical files

- `src/app/data/products.ts` — `use` field, `splitByUse`
- `src/app/components/ProductCategories.tsx` — equal cards, pack grid, expand panel
- `src/app/components/TechExplainer.tsx` — new
- `src/app/pages/ProductDetail.tsx` — use pill, explainer + why blocks
- `src/app/pages/Home.tsx` — section order
- `src/app/i18n/dictionary.ts` — new keys

## Verification

Dev server is already running — check the preview, do not build.

- Home page: four category cards, all the same width and height, two per row at
  ≥1024 px, one column below; every pack renders at the same size.
- Pressing a card expands it with the products appearing one after another,
  grouped **Professional use** / **Home use** per the table above; pressing
  another card closes the first.
- Biospicules shows only Micro Boost 10% as professional; Hair shows Exosignal
  Hair as professional and Exosignal Spray as home; Devices shows a professional
  group only; Face shows V-Tech, Exo-NAD and Exocell Mask professional, Exotech
  Gel home.
- Clicking any product row or pack opens `/product/:id` — not the line anchor —
  and that page shows the use pill, "What is a spicule?" (or the exosome
  variant) and the Why Mitoderm block. The `#line-…` link still works from the
  expanded panel and from the footer.
- Switch EN / RU / HE: labels and explainer text translate, and the Hebrew RTL
  layout keeps the pack grid and the expanded rows aligned.
