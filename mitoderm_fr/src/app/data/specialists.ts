import { dataText, type KeyedLocalized } from "@i18n/dataTranslations";

/** Practice type, used by the directory's profession filter. */
export type ProfessionId = "doctor" | "cosmetologist" | "trichologist" | "clinic";

export type Specialist = {
  id: string;
  name: string;
  clinic: string;
  city: KeyedLocalized;
  /** Stable country key for the region filter; `country` holds the label. */
  countryId: string;
  country: KeyedLocalized;
  profession: ProfessionId;
  specialties: string[];
  image: string;
  verified: boolean;
  bio: KeyedLocalized;
};

const img = (id: string) =>
  `https://images.unsplash.com/photo-${id}?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=800`;

export const specialists: Specialist[] = [
  {
    id: "elena-vasquez",
    name: "Dr. Elena Vasquez",
    clinic: "Lumière Aesthetic Clinic",
    city: dataText("data.specialists.specialists.elena-vasquez.city"),
    countryId: "uk",
    country: dataText("data.specialists.specialists.elena-vasquez.country"),
    profession: "doctor",
    specialties: ["V-Tech System", "Exonad"],
    image: img("1659353888906-adb3e0041693"),
    verified: true,
    bio: dataText("data.specialists.specialists.elena-vasquez.bio"),
  },
  {
    id: "marco-bellini",
    name: "Dr. Marco Bellini",
    clinic: "Bellini Dermatology",
    city: dataText("data.specialists.specialists.marco-bellini.city"),
    countryId: "it",
    country: dataText("data.specialists.specialists.marco-bellini.country"),
    profession: "trichologist",
    specialties: ["Exosignal Hair", "Mitopen"],
    image: img("1767175620484-1ed37931a0d1"),
    verified: true,
    bio: dataText("data.specialists.specialists.marco-bellini.bio"),
  },
  {
    id: "sofia-andersson",
    name: "Sofia Andersson",
    clinic: "Nordic Skin Studio",
    city: dataText("data.specialists.specialists.sofia-andersson.city"),
    countryId: "se",
    country: dataText("data.specialists.specialists.sofia-andersson.country"),
    profession: "cosmetologist",
    specialties: ["Exocell Mask", "V-Tech System"],
    image: img("1594824476967-48c8b964273f"),
    verified: true,
    bio: dataText("data.specialists.specialists.sofia-andersson.bio"),
  },
  {
    id: "yael-cohen",
    name: "Dr. Yael Cohen",
    clinic: "TLV Longevity Center",
    city: dataText("data.specialists.specialists.yael-cohen.city"),
    countryId: "il",
    country: dataText("data.specialists.specialists.yael-cohen.country"),
    profession: "doctor",
    specialties: ["Exonad", "V-Tech System"],
    image: img("1673865641073-4479f93a7776"),
    verified: true,
    bio: dataText("data.specialists.specialists.yael-cohen.bio"),
  },
  {
    id: "anton-weber",
    name: "Dr. Anton Weber",
    clinic: "Weber Ästhetik",
    city: dataText("data.specialists.specialists.anton-weber.city"),
    countryId: "de",
    country: dataText("data.specialists.specialists.anton-weber.country"),
    profession: "clinic",
    specialties: ["Mitoscan", "Mitopen"],
    image: img("1764546899196-b53061b1b609"),
    verified: true,
    bio: dataText("data.specialists.specialists.anton-weber.bio"),
  },
  {
    id: "camille-laurent",
    name: "Camille Laurent",
    clinic: "Maison de la Peau",
    city: dataText("data.specialists.specialists.camille-laurent.city"),
    countryId: "fr",
    country: dataText("data.specialists.specialists.camille-laurent.country"),
    profession: "cosmetologist",
    specialties: ["V-Tech System", "Exocell Mask"],
    image: img("1706565029539-d09af5896340"),
    verified: true,
    bio: dataText("data.specialists.specialists.camille-laurent.bio"),
  },
];

/** Profession filter chips, in the order the directory shows them. */
export const professions: { id: ProfessionId; label: KeyedLocalized }[] = [
  { id: "doctor", label: dataText("data.specialists.professions.doctor.label") },
  { id: "cosmetologist", label: dataText("data.specialists.professions.cosmetologist.label") },
  { id: "trichologist", label: dataText("data.specialists.professions.trichologist.label") },
  { id: "clinic", label: dataText("data.specialists.professions.clinic.label") },
];

/** Country filter chips, derived from the roster so they can never drift. */
export const countries = specialists
  .map((s) => ({ id: s.countryId, label: s.country }))
  .filter((c, i, all) => all.findIndex((o) => o.id === c.id) === i)
  .sort((a, b) => a.label.en.localeCompare(b.label.en));

export function getSpecialist(id: string) {
  return specialists.find((s) => s.id === id);
}
