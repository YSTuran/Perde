export const LANGUAGE_KEY = "perde.language";
export type Preference = "auto" | "tr" | "en";
export type Language = "tr" | "en";

export function preference(value: unknown): Preference {
  return value === "tr" || value === "en" ? value : "auto";
}

export function resolveLanguage(choice: Preference, locale: string): Language {
  if (choice !== "auto") return choice;
  try {
    const tag = new Intl.Locale(locale.replaceAll("_", "-"));
    return (tag.region ? tag.region === "TR" : tag.language === "tr") ? "tr" : "en";
  } catch { return "en"; }
}

export function browserLanguage(choice: Preference): Language {
  return resolveLanguage(choice, chrome.i18n.getUILanguage());
}

export async function readPreference(): Promise<Preference> {
  try { return preference((await chrome.storage.local.get(LANGUAGE_KEY))[LANGUAGE_KEY]); }
  catch { return "auto"; }
}
