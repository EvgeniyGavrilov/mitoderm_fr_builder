import type { getDictionary,  } from "@i18n/dictionaries";
import type { Localized } from "@i18n/i18n"

export type Dictionary = Record<string, Localized>;
export type DictKey = keyof ReturnType<typeof getDictionary>;
