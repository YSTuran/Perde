// Keep the storage key so existing installations migrate in place.
export const DAILY_KEY = "perde.daily.settings.v1";
export const MASK_KEYS = ["names", "avatars", "previews", "headerNames", "headerAvatars", "messageText", "media", "composer", "search", "infoPanels"] as const;
export class InvalidDailySettings extends Error {}
export const DEFAULT_DAILY: DailySettings = {
  schemaVersion: 7, revision: 0, profile: "off",
  masks: { names: true, avatars: true, previews: true, headerNames: false, headerAvatars: false, messageText: false, media: false, composer: false, search: false, infoPanels: false },
};
export function validMasks(value: unknown): value is DailyMasks {
  if (!value || typeof value !== "object") return false;
  return MASK_KEYS.every((key) => typeof (value as DailyMasks)[key] === "boolean");
}
export function validDaily(value: unknown): value is DailySettings {
  if (!value || typeof value !== "object") return false;
  const v = value as Partial<DailySettings>;
  return v.schemaVersion === 7 && Number.isSafeInteger(v.revision) && v.revision! >= 0 &&
    ["off", "shared", "custom", "intensive"].includes(v.profile ?? "") && validMasks(v.masks);
}
export function copyMasks(masks: DailyMasks): DailyMasks {
  return { names: masks.names, avatars: masks.avatars, previews: masks.previews,
    headerNames: masks.headerNames, headerAvatars: masks.headerAvatars, messageText: masks.messageText, media: masks.media, composer: masks.composer, search: masks.search, infoPanels: masks.infoPanels };
}
function nextRevision(revision: number): number {
  const next = Math.max(Date.now(), revision + 1);
  if (!Number.isSafeInteger(next)) throw new Error("Ayar sürümü güncellenemedi.");
  return next;
}
export function migrateDaily(value: unknown): DailySettings {
  if (validDaily(value)) return { schemaVersion: 7, revision: value.revision, profile: value.profile, masks: copyMasks(value.masks) };
  if (value && typeof value === "object") {
    const old = value as { schemaVersion?: unknown; revision?: unknown; profile?: unknown; masks?: Partial<DailyMasks> };
    if ((typeof old.schemaVersion === "number" && Number.isInteger(old.schemaVersion) && old.schemaVersion >= 1 && old.schemaVersion <= 6) && Number.isSafeInteger(old.revision) && (old.revision as number) >= 0 &&
      ["off", "shared", "custom"].includes(old.profile as string) && old.masks &&
      typeof old.masks.names === "boolean" && typeof old.masks.avatars === "boolean" && typeof old.masks.previews === "boolean" &&
      (old.schemaVersion === 1 || (typeof old.masks.headerNames === "boolean" && typeof old.masks.headerAvatars === "boolean")) &&
      (old.schemaVersion < 3 || typeof old.masks.messageText === "boolean") &&
      (old.schemaVersion < 4 || typeof old.masks.media === "boolean") &&
      (old.schemaVersion < 5 || typeof old.masks.composer === "boolean") &&
      (old.schemaVersion < 6 || typeof old.masks.search === "boolean")) {
      return { schemaVersion: 7, revision: nextRevision(old.revision as number), profile: old.profile as DailyProfile,
        masks: { names: old.masks.names, avatars: old.masks.avatars, previews: old.masks.previews,
          headerNames: old.schemaVersion !== 1 ? old.masks.headerNames! : false,
          headerAvatars: old.schemaVersion !== 1 ? old.masks.headerAvatars! : false,
          messageText: old.schemaVersion >= 3 ? old.masks.messageText! : false,
          media: old.schemaVersion >= 4 ? old.masks.media! : false,
          composer: old.schemaVersion >= 5 ? old.masks.composer! : false,
          search: old.schemaVersion >= 6 ? old.masks.search! : false, infoPanels: false } };
    }
  }
  throw new InvalidDailySettings("Günlük ayarlar okunamadı. Profili yeniden seçin.");
}
export function dailyMasks(settings: DailySettings): DailyMasks {
  if (settings.profile === "off") return { names: false, avatars: false, previews: false, headerNames: false, headerAvatars: false, messageText: false, media: false, composer: false, search: false, infoPanels: false };
  if (settings.profile === "intensive") return { names: true, avatars: true, previews: true, headerNames: true, headerAvatars: true, messageText: true, media: true, composer: true, search: true, infoPanels: true };
  return settings.profile === "shared"
    ? { names: true, avatars: true, previews: true, headerNames: true, headerAvatars: true, messageText: false, media: true, composer: false, search: false, infoPanels: false } : settings.masks;
}
export function dailyActive(settings: DailySettings): boolean {
  return Object.values(dailyMasks(settings)).some(Boolean);
}
export function nextDaily(current: DailySettings, profile: unknown, masks?: unknown): DailySettings {
  if (profile !== "off" && profile !== "shared" && profile !== "custom" && profile !== "intensive") throw new Error("Geçersiz profil.");
  if (masks !== undefined && !validMasks(masks)) throw new Error("Geçersiz maske ayarı.");
  return { schemaVersion: 7, revision: nextRevision(current.revision), profile, masks: copyMasks(masks ?? current.masks) };
}
