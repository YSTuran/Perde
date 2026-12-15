export type IdleMinutes = 1 | 5 | 15;
export interface IdleSettings { enabled: boolean; minutes: IdleMinutes }
export const IDLE_DEFAULT: IdleSettings = { enabled: false, minutes: 5 };
export function validIdleSettings(value: unknown): value is IdleSettings {
  if (!value || typeof value !== "object") return false;
  const v = value as Partial<IdleSettings>;
  return typeof v.enabled === "boolean" && (v.minutes === 1 || v.minutes === 5 || v.minutes === 15);
}
