export const DAILY_KEY = "perde.daily.settings.v1";
export const DEFAULT_DAILY: DailySettings = {
  schemaVersion: 1, revision: 0, profile: "off",
  masks: { names: true, avatars: true, previews: true },
};
export function validMasks(value: unknown): value is DailyMasks {
  if (!value || typeof value !== "object") return false;
  const v = value as Partial<DailyMasks>;
  return typeof v.names === "boolean" && typeof v.avatars === "boolean" && typeof v.previews === "boolean";
}
export function validDaily(value: unknown): value is DailySettings {
  if (!value || typeof value !== "object") return false;
  const v = value as Partial<DailySettings>;
  return v.schemaVersion === 1 && Number.isSafeInteger(v.revision) && v.revision! >= 0 &&
    ["off", "shared", "custom"].includes(v.profile ?? "") && validMasks(v.masks);
}
export function dailyMasks(settings: DailySettings): DailyMasks {
  if (settings.profile === "off") return { names: false, avatars: false, previews: false };
  return settings.profile === "shared" ? { names: true, avatars: true, previews: true } : settings.masks;
}
export function dailyActive(settings: DailySettings): boolean {
  return Object.values(dailyMasks(settings)).some(Boolean);
}
export function nextDaily(current: DailySettings, profile: unknown, masks?: unknown): DailySettings {
  if (profile !== "off" && profile !== "shared" && profile !== "custom") throw new Error("Geçersiz veya henüz desteklenmeyen profil.");
  if (masks !== undefined && !validMasks(masks)) throw new Error("Geçersiz maske ayarı.");
  const chosen = masks ?? current.masks;
  return { schemaVersion: 1, revision: Math.max(Date.now(), current.revision + 1), profile,
    masks: { names: chosen.names, avatars: chosen.avatars, previews: chosen.previews } };
}
