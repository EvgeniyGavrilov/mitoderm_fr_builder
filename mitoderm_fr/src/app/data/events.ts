import { dataText, type KeyedLocalized } from "@i18n/dataTranslations";

export type EventStatus = "open" | "soldout";

export type MitoEvent = {
  id: string;
  title: KeyedLocalized;
  type: KeyedLocalized;
  date: KeyedLocalized;
  location: KeyedLocalized;
  description: KeyedLocalized;
  image: string;
  status: EventStatus;
};

const img = (id: string) =>
  `https://images.unsplash.com/photo-${id}?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1200`;

export const events: MitoEvent[] = [
  {
    id: "vtech-masterclass-london",
    title: dataText("data.events.events.vtech-masterclass-london.title"),
    type: dataText("data.events.events.vtech-masterclass-london.type"),
    date: dataText("data.events.events.vtech-masterclass-london.date"),
    location: dataText("data.events.events.vtech-masterclass-london.location"),
    description: dataText("data.events.events.vtech-masterclass-london.description"),
    image: img("1561489404-42f13a2f09a2"),
    status: "open",
  },
  {
    id: "skin-longevity-summit",
    title: dataText("data.events.events.skin-longevity-summit.title"),
    type: dataText("data.events.events.skin-longevity-summit.type"),
    date: dataText("data.events.events.skin-longevity-summit.date"),
    location: dataText("data.events.events.skin-longevity-summit.location"),
    description: dataText("data.events.events.skin-longevity-summit.description"),
    image: img("1730134322176-862f1cf9bc9f"),
    status: "open",
  },
  {
    id: "exosignal-hair-certification",
    title: dataText("data.events.events.exosignal-hair-certification.title"),
    type: dataText("data.events.events.exosignal-hair-certification.type"),
    date: dataText("data.events.events.exosignal-hair-certification.date"),
    location: dataText("data.events.events.exosignal-hair-certification.location"),
    description: dataText("data.events.events.exosignal-hair-certification.description"),
    image: img("1695866648612-5beb05a42ee5"),
    status: "soldout",
  },
];

export const pastEvents: { id: string; title: KeyedLocalized; date: KeyedLocalized; location: KeyedLocalized }[] = [
  {
    id: "launch-gala",
    title: dataText("data.events.pastEvents.launch-gala.title"),
    date: dataText("data.events.pastEvents.launch-gala.date"),
    location: dataText("data.events.pastEvents.launch-gala.location"),
  },
  {
    id: "innovation-forum",
    title: dataText("data.events.pastEvents.innovation-forum.title"),
    date: dataText("data.events.pastEvents.innovation-forum.date"),
    location: dataText("data.events.pastEvents.innovation-forum.location"),
  },
  {
    id: "exosome-roundtable",
    title: dataText("data.events.pastEvents.exosome-roundtable.title"),
    date: dataText("data.events.pastEvents.exosome-roundtable.date"),
    location: dataText("data.events.pastEvents.exosome-roundtable.location"),
  },
];

export function getEvent(id: string) {
  return events.find((e) => e.id === id);
}
