import { L } from "@i18n/localized";

export const navigationLabel = L("Explore Exocell Mask", "Об Exocell Mask", "גלו את Exocell Mask");

// Stable IDs also identify future tab-specific blocks in components-list.json.
export const tabs = [
  { id: "meet", label: L("Meet", "Знакомство", "הכירו") },
  { id: "why", label: L("Why?", "Почему?", "למה?") },
  { id: "inside", label: L("What's inside", "Что внутри", "מה בפנים") },
  { id: "feel", label: L("Feel", "Ощущения", "הרגישו") },
  { id: "protocol", label: L("Protocol", "Протокол", "פרוטוקול") },
  { id: "kit", label: L("Kit & facts", "Набор и факты", "ערכה ועובדות") },
  { id: "offer", label: L("Offer", "Предложение", "הצעה") },
  { id: "experts", label: L("Experts", "Эксперты", "מומחים") },
] as const;
