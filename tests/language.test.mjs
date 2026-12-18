import test from "node:test";
import assert from "node:assert/strict";
import { preference, resolveLanguage } from "../dist/locale/language.js";

test("automatic language uses the explicit region first, then the primary language", () => {
  for (const locale of ["en-TR", "tr", "tr_TR", "tr-Latn-TR"]) assert.equal(resolveLanguage("auto", locale), "tr");
  for (const locale of ["tr-DE", "en-US", "de", "invalid!", ""]) assert.equal(resolveLanguage("auto", locale), "en");
  assert.equal(resolveLanguage("tr", "en-US"), "tr");
  assert.equal(resolveLanguage("en", "tr-TR"), "en");
  assert.equal(preference("invalid"), "auto");
});
