import { EditableText } from "@app/versioning/EditableText";
import { useParams, Link, Navigate } from "react-router";
import { motion } from "motion/react";
import { ArrowLeft, MapPin, BadgeCheck, Phone } from "lucide-react";
import { getSpecialist } from "@data/specialists";
import { ImageWithFallback } from "@components/ImageWithFallback";
import { useLang } from "@i18n/i18n";
import { useDocumentMeta } from "@hooks/useDocumentMeta";

export function SpecialistDetail() {
  const { id } = useParams();
  const { tr } = useLang();
  const s = getSpecialist(id ?? "");

  useDocumentMeta(s ? s.name : "", s ? `${s.clinic} — ${tr(s.city)}, ${tr(s.country)}` : undefined);

  if (!s) return <Navigate to="/specialists" replace />;

  return (
    <div style={{ backgroundColor: "var(--mito-ink)" }}>
      <section className="pt-32 lg:pt-40" style={{ backgroundColor: "var(--mito-black)" }}>
        <div className="mx-auto max-w-[1100px] px-6 lg:px-10">
          <Link
            to="/specialists"
            className="focus-ring mb-10 inline-flex items-center gap-2 text-[0.76rem] uppercase tracking-[0.2em]"
            style={{ color: "var(--mito-gold-soft)" }}
          >
            <ArrowLeft size={15} /> <EditableText translationKey="spec.back" />
          </Link>

          <div className="grid grid-cols-1 gap-10 pb-16 md:grid-cols-[0.9fr_1.1fr]">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6 }}
              className="overflow-hidden rounded-3xl"
              style={{ border: "1px solid var(--mito-gold-line)" }}
            >
              <ImageWithFallback src={s.image} alt={s.name} className="h-full max-h-[460px] w-full object-cover" />
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.1 }}
              className="flex flex-col justify-center"
            >
              {s.verified && (
                <span
                  className="mb-4 inline-flex w-fit items-center gap-1.5 rounded-full px-3 py-1 text-[0.62rem] uppercase tracking-[0.18em]"
                  style={{ backgroundColor: "var(--mito-gold-wash)", color: "var(--mito-gold-soft)" }}
                >
                  <BadgeCheck size={13} /> <EditableText translationKey="spec.certified" />
                </span>
              )}
              <EditableText as="h1"  className="text-[clamp(2.2rem,4.5vw,3.4rem)] leading-[1.05]" style={{ color: "var(--mito-cream)", fontWeight: 500 }}>
                {s.name}
              </EditableText>
              <EditableText as="p"  className="mt-2 text-[1.1rem]" style={{ color: "var(--mito-text-low)", fontFamily: "var(--font-body)", fontWeight: 300 }}>
                {s.clinic}
              </EditableText>
              <div className="mt-3 flex items-center gap-2 text-[0.95rem]" style={{ color: "var(--mito-gold-soft)" }}>
                <MapPin size={15} /> <EditableText translationKey={s.city.translationKey} />, <EditableText translationKey={s.country.translationKey} />
              </div>

              <EditableText as="p" translationKey={s.bio.translationKey}
                className="mt-6 max-w-lg text-[1.02rem] leading-relaxed"
                style={{ color: "var(--mito-text-mid)", fontFamily: "var(--font-body)", fontWeight: 300 }}
              />

              <div className="mt-8">
                <EditableText as="div" translationKey="spec.specialties"  className="text-[0.7rem] uppercase tracking-[0.24em]" style={{ color: "var(--mito-gold)" }}/>
                <div className="mt-3 flex flex-wrap gap-2">
                  {s.specialties.map((sp) => (
                    <EditableText as="span"
                      key={sp}
                      className="rounded-full px-4 py-1.5 text-[0.72rem] uppercase tracking-[0.14em]"
                      style={{ border: "1px solid var(--mito-gold-edge)", color: "var(--mito-text-mid)" }}
                    >
                      {sp}
                    </EditableText>
                  ))}
                </div>
              </div>

              <Link
                to="/#contact"
                className="focus-ring mt-9 inline-flex w-fit items-center gap-2 rounded-full px-8 py-3.5 text-[0.8rem] uppercase tracking-[0.2em] transition-transform hover:scale-[1.03]"
                style={{ backgroundColor: "var(--mito-gold)", color: "var(--mito-on-gold)" }}
              >
                <Phone size={15} /> <EditableText translationKey="spec.book" />
              </Link>
            </motion.div>
          </div>
        </div>
      </section>
    </div>
  );
}
