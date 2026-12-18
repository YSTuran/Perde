import { browserLanguage, readPreference, type Language } from "./language.js";
import markup from "./en/markup.js";
import everyday from "./en/everyday.js";
import presentation from "./en/presentation.js";
import meetings from "./en/meetings.js";
import reports from "./en/reports.js";
import curtain from "./en/curtain.js";
import errors from "./en/errors.js";
import common from "./en/common.js";

const english: Readonly<Record<string, string>> = { ...markup, ...everyday, ...presentation, ...meetings, ...reports, ...curtain, ...errors, ...common };
let language: Language = "tr";

export function t(source: string): string;
export function t(source: TemplateStringsArray, ...values: unknown[]): string;
export function t(source: string | TemplateStringsArray, ...values: unknown[]): string {
  if (typeof source === "string") return language === "en" && Object.hasOwn(english, source) ? english[source]! : source;
  return source.reduce((result, part, index) => result + (index ? String(values[index - 1]) : "") + t(part), "");
}

export function errorText(message: string): string {
  if (language === "tr") return message;
  const wait = /^Tekrar denemek için (\d+) saniye bekleyin\.$/.exec(message);
  if (wait) return "Try again in " + wait[1] + " seconds.";
  const pin = /^(PIN|Kurtarma kodu) yanlış\. (\d+) saniye sonra tekrar deneyin\.$/.exec(message);
  if (pin) return "Incorrect " + t(pin[1]!) + ". Try again in " + pin[2] + " seconds.";
  const reset = "Sıfırlama tamamlanamadı. Yeniden denenecek ayarlar: ";
  if (message.startsWith(reset)) return t(reset) + message.slice(reset.length, -1).split(", ").map(part => t(part)).join(", ") + ".";
  return t(message);
}

// Run once on the extension's static HTML, before any controller can insert user text.
export async function initializePage(): Promise<void> {
  language = browserLanguage(await readPreference());
  document.documentElement.lang = language;
  if (language === "tr") return;
  const walker = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const raw = node.nodeValue ?? "", key = raw.trim();
    if (key && Object.hasOwn(english, key)) node.nodeValue = raw.replace(key, () => t(key));
  }
  for (const elem of Array.from(document.querySelectorAll("[aria-label],[placeholder],[title]"))) {
    for (const attr of ["aria-label", "placeholder", "title"]) {
      const value = elem.getAttribute(attr);
      if (value) elem.setAttribute(attr, t(value));
    }
  }
}
