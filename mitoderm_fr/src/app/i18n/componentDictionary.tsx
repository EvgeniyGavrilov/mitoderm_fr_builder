import { createContext } from "react";
import type { Dictionary } from "./dictionary";

// Отдельный контекст сохраняет переводы выбранной версии для конкретного вхождения.
export const ComponentDictionaryContext = createContext<Dictionary | undefined>(undefined);
