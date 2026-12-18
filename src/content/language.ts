import { LANGUAGE_KEY, browserLanguage, preference, readPreference } from "../locale/language.js";
import curtain from "../locale/en/curtain.js";

const labels: Readonly<Record<string, string>> = curtain;
const listeners = new Set<() => void>();
let language = browserLanguage("auto");
let changed = false;
globalThis.perdeLanguage = {
  text: source => language === "en" && Object.hasOwn(labels, source) ? labels[source]! : source,
  onChange: listener => { listeners.add(listener); },
};
function apply(value: unknown): void {
  const next = browserLanguage(preference(value));
  if (next === language && document.documentElement.dataset.perdeLang === next) return;
  language = next;
  document.documentElement.dataset.perdeLang = language;
  for (const listener of listeners) listener();
}
apply("auto");
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && LANGUAGE_KEY in changes) { changed = true; apply(changes[LANGUAGE_KEY].newValue); }
});
void readPreference().then(value => { if (!changed) apply(value); });
