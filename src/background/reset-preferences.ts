import { DEFAULT_DAILY } from "../shared/daily.js";
import { IDLE_DEFAULT } from "../shared/idle.js";
import { ACCESS_GROUPS, revokeAccess } from "../shared/optional-access.js";
import { setDailySettings } from "./daily.js";
import type { IdleLock } from "./idle-lock.js";
import { setMeetIntegrationEnabled, setMeetJoinLockEnabled } from "./meet-integration.js";
import { setZoomIntegrationEnabled, setZoomJoinLockEnabled } from "./zoom-integration.js";
import { setTeamsIntegrationEnabled, setTeamsJoinLockEnabled } from "./teams-integration.js";

let pending: Promise<RuntimeReply> | undefined;

export function resetPreferences(idle: IdleLock): Promise<RuntimeReply> {
  pending ??= reset(idle).finally(() => { pending = undefined; });
  return pending;
}

async function reset(idle: IdleLock): Promise<RuntimeReply> {
  const failed: string[] = [];
  async function step(label: string, operation: () => Promise<unknown>): Promise<void> {
    try { await operation(); } catch { failed.push(label); }
  }
  // Disable each observer before clearing its join preference or removing its grant.
  await Promise.all([
    step("Google Meet", async () => { await setMeetIntegrationEnabled(false); await setMeetJoinLockEnabled(false); }),
    step("Zoom Web", async () => { await setZoomIntegrationEnabled(false); await setZoomJoinLockEnabled(false); }),
    step("Teams Web", async () => { await setTeamsIntegrationEnabled(false); await setTeamsJoinLockEnabled(false); }),
    step("Hareketsizlik", () => idle.set(IDLE_DEFAULT)),
    step("Geçici gösterim", () => chrome.storage.local.set({ perdeRevealHover: false })),
  ]);
  await step("İsteğe bağlı izinler", () => revokeAccess(ACCESS_GROUPS));
  let unverifiedTabs = 0;
  await step("Günlük profil", async () => {
    const daily = await setDailySettings(DEFAULT_DAILY.profile, DEFAULT_DAILY.masks);
    unverifiedTabs = daily.totalTabs - daily.verifiedTabs;
  });
  if (failed.length) return { ok: false, error: "Sıfırlama tamamlanamadı. Yeniden denenecek ayarlar: " + failed.join(", ") + "." };
  return { ok: true, resetUnverifiedTabs: unverifiedTabs };
}
