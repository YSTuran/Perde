// Keep the storage key so existing installations migrate in place.
export const DAILY_KEY = "perde.daily.settings.v1";
export const MASK_KEYS = ["names", "avatars", "previews", "headerNames", "headerAvatars", "messageText"] as const;
export class InvalidDailySettings extends Error {}
export const DEFAULT_DAILY: DailySettings = {
  schemaVersion: 3, revision: 0, profile: "off",
  masks: { names: true, avatars: true, previews: true, headerNames: false, headerAvatars: false, messageText: false },
};
export function validMasks(value: unknown): value is DailyMasks {
  if (!value || typeof value !== "object") return false;
  return MASK_KEYS.every((key) => typeof (value as DailyMasks)[key] === "boolean");
}
export function validDaily(value: unknown): value is DailySettings {
  if (!value || typeof value !== "object") return false;
  const v = value as Partial<DailySettings>;
  return v.schemaVersion === 3 && Number.isSafeInteger(v.revision) && v.revision! >= 0 &&
    ["off", "shared", "custom"].includes(v.profile ?? "") && validMasks(v.masks);
}
export function copyMasks(masks: DailyMasks): DailyMasks {
  return { names: masks.names, avatars: masks.avatars, previews: masks.previews,
    headerNames: masks.headerNames, headerAvatars: masks.headerAvatars, messageText: masks.messageText };
}
function nextRevision(revision: number): number {
  const next = Math.max(Date.now(), revision + 1);
  if (!Number.isSafeInteger(next)) throw new Error("Ayar sürümü güncellenemedi.");
  return next;
}
export function migrateDaily(value: unknown): DailySettings {
  if (validDaily(value)) return { schemaVersion: 3, revision: value.revision, profile: value.profile, masks: copyMasks(value.masks) };
  if (value && typeof value === "object") {
    const old = value as { schemaVersion?: unknown; revision?: unknown; profile?: unknown; masks?: Partial<DailyMasks> };
    if ((old.schemaVersion === 1 || old.schemaVersion === 2) && Number.isSafeInteger(old.revision) && (old.revision as number) >= 0 &&
      ["off", "shared", "custom"].includes(old.profile as string) && old.masks &&
      typeof old.masks.names === "boolean" && typeof old.masks.avatars === "boolean" && typeof old.masks.previews === "boolean" &&
      (old.schemaVersion === 1 || (typeof old.masks.headerNames === "boolean" && typeof old.masks.headerAvatars === "boolean"))) {
      return { schemaVersion: 3, revision: nextRevision(old.revision as number), profile: old.profile as DailyProfile,
        masks: { names: old.masks.names, avatars: old.masks.avatars, previews: old.masks.previews,
          headerNames: old.schemaVersion === 2 ? old.masks.headerNames! : false,
          headerAvatars: old.schemaVersion === 2 ? old.masks.headerAvatars! : false, messageText: false } };
    }
  }
  throw new InvalidDailySettings("Günlük ayarlar okunamadı. Profili yeniden seçin.");
}
export function dailyMasks(settings: DailySettings): DailyMasks {
  if (settings.profile === "off") return { names: false, avatars: false, previews: false, headerNames: false, headerAvatars: false, messageText: false };
  return settings.profile === "shared"
    ? { names: true, avatars: true, previews: true, headerNames: true, headerAvatars: true, messageText: false } : settings.masks;
}
export function dailyActive(settings: DailySettings): boolean {
  return Object.values(dailyMasks(settings)).some(Boolean);
}
export function nextDaily(current: DailySettings, profile: unknown, masks?: unknown): DailySettings {
  if (profile !== "off" && profile !== "shared" && profile !== "custom") throw new Error("Geçersiz veya henüz desteklenmeyen profil.");
  if (masks !== undefined && !validMasks(masks)) throw new Error("Geçersiz maske ayarı.");
  return { schemaVersion: 3, revision: nextRevision(current.revision), profile, masks: copyMasks(masks ?? current.masks) };
}
