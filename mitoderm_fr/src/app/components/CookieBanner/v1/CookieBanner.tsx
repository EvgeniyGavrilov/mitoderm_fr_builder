import { EditableText } from "@app/versioning/EditableText";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Link } from "react-router";
import { useLang } from "@i18n/i18n";

const KEY = "mito-cookie-consent";

/**
 * Consent gate for the analytics category. The answer lives in localStorage,
 * so the banner asks once; clearing site data brings it back — which is the
 * behaviour the cookie policy documents.
 */
export function CookieBanner() {
  const { t } = useLang();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      if (!localStorage.getItem(KEY)) setOpen(true);
    } catch {
      // Private-mode browsers throw on access; simply stay quiet.
    }
  }, []);

  const answer = (value: "accepted" | "declined") => {
    try {
      localStorage.setItem(KEY, value);
    } catch {
      // Nothing to persist to — the choice still applies to this session.
    }
    setOpen(false);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 30 }}
          transition={{ duration: 0.45 }}
          role="dialog"
          aria-label={t("cookie.title")}
          className="fixed bottom-4 left-1/2 z-[60] w-[calc(100%-2rem)] max-w-[560px] -translate-x-1/2 rounded-2xl p-6"
          style={{
            backgroundColor: "var(--mito-menu)",
            border: "1px solid var(--mito-gold-line)",
            backdropFilter: "blur(14px)",
          }}
        >
          <EditableText as="p" translationKey="cookie.title"
            className="text-[0.72rem] uppercase tracking-[0.22em]"
            style={{ color: "var(--mito-gold)" }}
          />
          <EditableText as="p" translationKey="cookie.body"
            className="mt-3 text-[0.95rem] leading-relaxed"
            style={{ color: "var(--mito-text-body)", fontFamily: "var(--font-body)", fontWeight: 300 }}
          />

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <EditableText as="button" translationKey="cookie.accept"
              type="button"
              onClick={() => answer("accepted")}
              className="focus-ring rounded-full px-6 py-2.5 text-[0.74rem] uppercase tracking-[0.18em]"
              style={{ backgroundColor: "var(--mito-gold)", color: "var(--mito-on-gold)" }}
            />
            <EditableText as="button" translationKey="cookie.decline"
              type="button"
              onClick={() => answer("declined")}
              className="focus-ring rounded-full px-6 py-2.5 text-[0.74rem] uppercase tracking-[0.18em]"
              style={{ border: "1px solid var(--mito-hairline-soft)", color: "var(--mito-text-mid)" }}
            />
            <EditableText as={Link} translationKey="cookie.read"
              to="/privacy"
              onClick={() => setOpen(false)}
              className="focus-ring ms-auto text-[0.74rem] underline"
              style={{ color: "var(--mito-gold-soft)", fontFamily: "var(--font-body)" }}
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
