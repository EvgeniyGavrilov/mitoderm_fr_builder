import { L } from "@i18n/localized";
import type { Dictionary } from "@i18n/dictionary";

export const specialistDetailDictionary = {
  "spec.book": L("Book consultation", "Записаться", "קביעת ייעוץ"),
  "spec.specialties": L("Specialties", "Специализации", "תחומי התמחות"),
  "spec.back": L("Back to specialists", "Назад к специалистам", "חזרה למומחים"),
} satisfies Dictionary;

export type SpecialistDetailKey = keyof typeof specialistDetailDictionary;
