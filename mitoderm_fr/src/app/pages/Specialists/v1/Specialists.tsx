import type { DictKey } from "@i18n/dictionary";
import { EditableInput } from "@app/versioning/EditableInput";
import { EditableText } from "@app/versioning/EditableText";
import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { Link } from "react-router";
import { MapPin, BadgeCheck, Search, ArrowUpRight } from "lucide-react";
import { PageHeader } from "@components/PageHeader";
import { ImageWithFallback } from "@components/ImageWithFallback";
import { specialists, professions, countries } from "@data/specialists";
import { useLang } from "@i18n/i18n";
import { useDocumentMeta } from "@hooks/useDocumentMeta";
import type { SpecialistsKey } from "./Specialists.dict";

type SortId = "featured" | "name" | "city";
const sorts: { id: SortId; label: SpecialistsKey }[] = [
  { id: "featured", label: "spec.sort.featured" },
  { id: "name", label: "spec.sort.name" },
  { id: "city", label: "spec.sort.city" },
];

/** One labelled row of single-select filter chips, with a leading "All". */
function ChipRow({
  label,
  allLabel,
  value,
  onChange,
  options,
}: {
  label: DictKey;
  allLabel: DictKey;
  value: string;
  onChange: (v: string) => void;
  options: { id: string; label: DictKey }[];
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
      <EditableText as="span"
        className="text-[0.68rem] uppercase tracking-[0.22em]"
        style={{ color: "var(--mito-text-hush)" }}
       translationKey={label} />
      <div className="flex flex-wrap gap-2">
        {[{ id: "all", label: allLabel }, ...options].map((o) => {
          const on = value === o.id;
          return (
            <EditableText as="button"
              key={o.id}
              type="button"
              onClick={() => onChange(o.id)}
              aria-pressed={on}
              className="focus-ring rounded-full px-4 py-1.5 text-[0.72rem] uppercase tracking-[0.16em]"
              style={{
                backgroundColor: on ? "var(--mito-gold-wash)" : "transparent",
                border: `1px solid ${on ? "var(--mito-gold-rim)" : "var(--mito-hairline)"}`,
                color: on ? "var(--mito-gold-soft)" : "var(--mito-text-mid)",
              }}
             translationKey={o.label} />
          );
        })}
      </div>
    </div>
  );
}

export function Specialists() {
  const { t, tr } = useLang();
  const [query, setQuery] = useState("");
  const [region, setRegion] = useState("all");
  const [profession, setProfession] = useState("all");
  const [sort, setSort] = useState<SortId>("featured");
  useDocumentMeta(t("spec.title"), t("spec.intro"));

  const dirty = query !== "" || region !== "all" || profession !== "all";

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rows = specialists.filter((s) => {
      if (region !== "all" && s.countryId !== region) return false;
      if (profession !== "all" && s.profession !== profession) return false;
      if (!q) return true;
      return [s.name, s.clinic, tr(s.city), tr(s.country)].some((v) =>
        v.toLowerCase().includes(q)
      );
    });

    // Sorting is stable on the roster order, so "certified first" keeps the
    // curated sequence within each group.
    return [...rows].sort((a, b) => {
      if (sort === "name") return a.name.localeCompare(b.name);
      if (sort === "city") return tr(a.city).localeCompare(tr(b.city));
      return Number(b.verified) - Number(a.verified);
    });
  }, [query, region, profession, sort, tr]);

  return (
    <>
      <PageHeader kicker="spec.kicker" title="spec.title" intro="spec.intro" />

      <section className="py-20 lg:py-28" style={{ backgroundColor: "var(--mito-ink)" }}>
        <div className="mx-auto max-w-[1300px] px-6 lg:px-10">
          <div className="mb-14 space-y-6">
            <div
              className="mx-auto flex max-w-xl items-center gap-3 rounded-full px-6 py-3.5"
              style={{ backgroundColor: "var(--mito-charcoal)", border: "1px solid var(--mito-hairline)" }}
            >
              <Search size={18} style={{ color: "var(--mito-gold)" }} />
              <EditableInput
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholderKey="spec.search"
                className="focus-ring w-full bg-transparent outline-none"
                style={{ color: "var(--mito-cream)" }}
              />
            </div>

            <ChipRow
              label="spec.filter.region"
              allLabel="spec.filter.all"
              value={region}
              onChange={setRegion}
              options={countries.map((c) => ({ id: c.id, label: c.label.translationKey }))}
            />
            <ChipRow
              label="spec.filter.profession"
              allLabel="spec.filter.all"
              value={profession}
              onChange={setProfession}
              options={professions.map((p) => ({ id: p.id, label: p.label.translationKey }))}
            />

            <div className="flex flex-wrap items-center justify-between gap-4">
              <p
                className="text-[0.78rem] uppercase tracking-[0.18em]"
                style={{ color: "var(--mito-text-quiet)" }}
              >
                {filtered.length}{" "}
                <EditableText translationKey={filtered.length === 1 ? "spec.count.one" : "spec.count.many"} />
                {dirty && (
                  <EditableText as="button" translationKey="spec.reset"
                    type="button"
                    onClick={() => {
                      setQuery("");
                      setRegion("all");
                      setProfession("all");
                    }}
                    className="focus-ring ms-4 uppercase tracking-[0.18em] underline"
                    style={{ color: "var(--mito-gold)" }}
                  />
                )}
              </p>

              <div className="flex items-center gap-3">
                <EditableText as="span" translationKey="spec.sort.label"
                  className="text-[0.68rem] uppercase tracking-[0.22em]"
                  style={{ color: "var(--mito-text-hush)" }}
                />
                <div
                  className="flex gap-1 rounded-full p-1"
                  style={{ backgroundColor: "var(--mito-charcoal)", border: "1px solid var(--mito-hairline)" }}
                >
                  {sorts.map((s) => {
                    const on = sort === s.id;
                    return (
                      <EditableText as="button" translationKey={s.label}
                        key={s.id}
                        type="button"
                        onClick={() => setSort(s.id)}
                        aria-pressed={on}
                        className="focus-ring rounded-full px-4 py-1.5 text-[0.68rem] uppercase tracking-[0.16em]"
                        style={{
                          backgroundColor: on ? "var(--mito-gold)" : "transparent",
                          color: on ? "var(--mito-on-gold)" : "var(--mito-text-mid)",
                        }}
                      />
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-7 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((s, i) => (
              <motion.div
                key={s.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: (i % 3) * 0.08 }}
              >
                <Link
                  to={`/specialists/${s.id}`}
                  className="group focus-ring block overflow-hidden rounded-2xl"
                  style={{ backgroundColor: "var(--mito-charcoal)", border: "1px solid var(--mito-gold-wash)" }}
                >
                  <div className="relative h-64 overflow-hidden">
                    <ImageWithFallback
                      src={s.image}
                      alt={`${s.name}, ${s.clinic}`}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                    <div
                      className="absolute inset-0"
                      style={{ background: "var(--mito-card-fade)" }}
                    />
                    {s.verified && (
                      <span
                        className="absolute end-4 top-4 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[0.6rem] uppercase tracking-[0.18em]"
                        style={{ backgroundColor: "var(--mito-ink-veil)", color: "var(--mito-gold-soft)", backdropFilter: "blur(6px)" }}
                      >
                        <BadgeCheck size={13} /> <EditableText translationKey="spec.certified" />
                      </span>
                    )}
                  </div>

                  <div className="p-6">
                    <EditableText as="h3"  className="text-[1.35rem]" style={{ color: "var(--mito-cream)", fontWeight: 500 }}>
                      {s.name}
                    </EditableText>
                    <EditableText as="p"
                      className="mt-1 text-[0.9rem]"
                      style={{ color: "var(--mito-text-faint)", fontFamily: "var(--font-body)", fontWeight: 300 }}
                    >
                      {s.clinic}
                    </EditableText>
                    <div className="mt-3 flex items-center gap-2 text-[0.85rem]" style={{ color: "var(--mito-gold-soft)" }}>
                      <MapPin size={14} />
                      <EditableText translationKey={s.city.translationKey} />, <EditableText translationKey={s.country.translationKey} />
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      {s.specialties.map((sp) => (
                        <EditableText as="span"
                          key={sp}
                          className="rounded-full px-3 py-1 text-[0.62rem] uppercase tracking-[0.14em]"
                          style={{ border: "1px solid var(--mito-gold-veil)", color: "var(--mito-text-mid)" }}
                        >
                          {sp}
                        </EditableText>
                      ))}
                    </div>

                    <div
                      className="mt-6 flex items-center gap-2 text-[0.74rem] uppercase tracking-[0.18em]"
                      style={{ color: "var(--mito-gold)" }}
                    >
                      <EditableText translationKey="spec.profile" />
                      <ArrowUpRight size={15} className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" /></div>
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>

          {filtered.length === 0 && (
            <EditableText as="p" translationKey="spec.none"  className="mt-10 text-center" style={{ color: "var(--mito-text-quiet)" }}/>
          )}

          <div
            className="mt-20 flex flex-col items-center gap-4 rounded-3xl px-8 py-14 text-center"
            style={{ background: "var(--mito-gold-sheet)" }}
          >
            <EditableText as="h3" translationKey="spec.join.title"  className="text-[1.9rem]" style={{ color: "var(--mito-cream)", fontWeight: 400 }}/>
            <EditableText as="p" translationKey="spec.join.body"  className="max-w-md" style={{ color: "var(--mito-text-low)", fontFamily: "var(--font-body)", fontWeight: 300 }}/>
            <EditableText as={Link} translationKey="spec.join.cta"
              to="/#contact"
              className="focus-ring mt-2 inline-flex rounded-full px-7 py-3 text-[0.78rem] uppercase tracking-[0.2em]"
              style={{ backgroundColor: "var(--mito-gold)", color: "var(--mito-on-gold)" }}
            />
          </div>
        </div>
      </section>
    </>
  );
}
