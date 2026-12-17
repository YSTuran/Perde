import { parsePhoneNumberFromString } from "libphonenumber-js/max";

// Require an explicit international number. Never infer a country or silently
// remove a national trunk prefix. Spaces are for readability in the popup.
export function chatDigits(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 40) return null;
  const formatted = value.trim();
  if (!/^\+[1-9][0-9]*(?: [0-9]+)*$/.test(formatted)) return null;
  const international = formatted.replaceAll(" ", "");
  if (international.length > 16) return null;
  const parsed = parsePhoneNumberFromString(international, { extract: false });
  return parsed?.number === international && parsed.isValid() ? international.slice(1) : null;
}
