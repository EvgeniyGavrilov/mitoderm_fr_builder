import { L } from "@i18n/localized";
import type { Dictionary } from "@i18n/dictionary";

export const beforeAfterDictionary = {
  "trust.before": L("Before", "До", "לפני"),
  "trust.after": L("After", "После", "אחרי"),
  "trust.drag": L("Drag to compare", "Потяните для сравнения", "גררו להשוואה"),
  "trust.prev": L("Previous case", "Предыдущий кейс", "מקרה קודם"),
  "trust.next": L("Next case", "Следующий кейс", "מקרה הבא"),
} satisfies Dictionary;

export type BeforeAfterKey = keyof typeof beforeAfterDictionary;
