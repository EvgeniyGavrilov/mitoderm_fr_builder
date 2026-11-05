import { dataText, type KeyedLocalized } from "@i18n/dataTranslations";
import { EditableText } from "@app/versioning/EditableText";
import { motion } from "motion/react";
import { Quote, ShieldCheck, FlaskConical, Sparkles, Award } from "lucide-react";
import { ImageWithFallback } from "@components/ImageWithFallback";
import { BeforeAfter } from "@components/BeforeAfter";
import { specialists } from "@data/specialists";


const testimonials: { quote: KeyedLocalized; specialistId: string }[] = [
  {
    specialistId: "elena-vasquez",
    quote: dataText("data.trust.testimonials.elena-vasquez.quote"),
  },
  {
    specialistId: "yael-cohen",
    quote: dataText("data.trust.testimonials.yael-cohen.quote"),
  },
  {
    specialistId: "marco-bellini",
    quote: dataText("data.trust.testimonials.marco-bellini.quote"),
  },
];

const certs: { icon: typeof ShieldCheck; label: KeyedLocalized }[] = [
  { icon: FlaskConical, label: dataText("data.trust.certs.0.label") },
  { icon: ShieldCheck, label: dataText("data.trust.certs.1.label") },
  { icon: Award, label: dataText("data.trust.certs.2.label") },
  { icon: Sparkles, label: dataText("data.trust.certs.3.label") },
];

export function Trust() {

  return (
    <section className="py-28 lg:py-36" style={{ backgroundColor: "var(--mito-black)" }}>
      <div className="mx-auto max-w-[1300px] px-6 lg:px-10">
        <div className="mx-auto max-w-[680px] text-center">
          <EditableText as="span" translationKey="trust.kicker"  className="text-[0.74rem] uppercase tracking-[0.3em]" style={{ color: "var(--mito-gold)" }}/>
          <EditableText as="h2" translationKey="trust.title"
            className="mt-6 text-[clamp(2rem,4.6vw,3.4rem)] leading-[1.1]"
            style={{ color: "var(--mito-cream)", fontWeight: 400 }}
          />
        </div>

        {/* Before / after — one block: copy, draggable reveal and case pager */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7 }}
          className="mt-16"
        >
          <div className="mx-auto mb-10 max-w-[680px] text-center">
            <EditableText as="h3" translationKey="trust.results.title"  className="text-[1.6rem]" style={{ color: "var(--mito-cream)", fontWeight: 500 }}/>
            <EditableText as="p" translationKey="trust.results.body"
              className="mx-auto mt-4 max-w-xl text-[1rem] leading-relaxed"
              style={{ color: "var(--mito-text-muted)", fontFamily: "var(--font-body)", fontWeight: 300 }}
            />
          </div>

          <BeforeAfter />

          <EditableText as="p" translationKey="trust.disclaimer"
            className="mt-5 text-center text-[0.76rem]"
            style={{ color: "var(--mito-text-dim)", fontFamily: "var(--font-body)" }}
          />
        </motion.div>

        {/* Testimonials */}
        <EditableText as="h3" translationKey="trust.testimonials.title"  className="mb-8 mt-24 text-center text-[1.6rem]" style={{ color: "var(--mito-cream)", fontWeight: 400 }}/>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {testimonials.map((tst, i) => {
            const s = specialists.find((x) => x.id === tst.specialistId)!;
            return (
              <motion.div
                key={tst.specialistId}
                data-scene-item={`testimonial:${tst.specialistId}`}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: i * 0.1 }}
                className="flex flex-col rounded-2xl p-8"
                style={{ backgroundColor: "var(--mito-charcoal)", border: "1px solid var(--mito-gold-wash)" }}
              >
                <Quote size={26} style={{ color: "var(--mito-gold)" }} />
                <EditableText as="p"
                  className="mt-4 flex-1 text-[1.02rem] leading-relaxed"
                  style={{ color: "var(--mito-text-soft)", fontFamily: "var(--font-display)", fontStyle: "italic" }}
                 translationKey={tst.quote.translationKey} prefix={<>
                  “</>} suffix={<>”
                </>} />
                <div className="mt-6 flex items-center gap-3">
                  <ImageWithFallback
                    src={s.image}
                    alt={s.name}
                    loading="lazy"
                    className="h-11 w-11 rounded-full object-cover"
                  />
                  <div>
                    <EditableText as="div"  className="text-[0.95rem]" style={{ color: "var(--mito-cream)" }}>{s.name}</EditableText>
                    <EditableText as="div"  className="text-[0.78rem]" style={{ color: "var(--mito-gold-soft)" }}>{s.clinic}</EditableText>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Certifications */}
        <EditableText as="h3" translationKey="trust.certs.title"  className="mb-8 mt-24 text-center text-[1.6rem]" style={{ color: "var(--mito-cream)", fontWeight: 400 }}/>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {certs.map((c) => (
            <div
              key={c.label.en}
              data-scene-item={c.label.translationKey}
              className="flex flex-col items-center gap-3 rounded-2xl px-6 py-8 text-center"
              style={{ border: "1px solid var(--mito-gold-wash)" }}
            >
              <c.icon size={26} style={{ color: "var(--mito-gold-soft)" }} />
              <EditableText as="span" translationKey={c.label.translationKey}  className="text-[0.9rem]" style={{ color: "var(--mito-text-soft)" }}/>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
