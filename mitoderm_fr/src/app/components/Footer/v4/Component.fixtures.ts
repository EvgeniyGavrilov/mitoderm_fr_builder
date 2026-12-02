/** Preview cases; the current preview UI does not discover these automatically. */
export const footerFixtures = (["en", "ru", "he"] as const).flatMap((locale) =>
  [320, 390, 768, 1024, 1440].map((width) => ({
    id: `footer-${locale}-${width}`,
    props: {},
    locale,
    viewport: { width, height: 900 },
    version: "v4",
    state: "default" as const,
  })),
);
