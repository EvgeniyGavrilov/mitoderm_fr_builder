/** Preview matrix; confirmed is reached by submitting a local test email. */
export const ctaFixtures = (["en", "ru", "he"] as const).flatMap((locale) =>
  [320, 390, 768, 1024, 1440].flatMap((width) =>
    (["default", "confirmed"] as const).map((state) => ({
      id: `cta-${locale}-${width}-${state}`,
      props: {},
      locale,
      viewport: { width, height: 1000 },
      version: "v2",
      footerVersion: "v4",
      route: "/#contact",
      state,
    })),
  ),
);
