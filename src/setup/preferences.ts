import { t, errorText } from "../locale/ui.js";
import { ACCESS_GROUPS, ACCESS_LABELS, grantState, revokeAccess, type Access } from "../shared/optional-access.js";

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

export function initPreferences(reloadProfile: () => Promise<void>): void {
  const panel = el("preferences"), feedback = el("preferenceFeedback"), confirmation = el("resetConfirmation");
  const start = el<HTMLButtonElement>("startReset"), cancel = el<HTMLButtonElement>("cancelReset");
  const confirm = el<HTMLButtonElement>("confirmReset"), refreshButton = el<HTMLButtonElement>("refreshGrants");
  const rows = new Map<Access, { status: HTMLElement; button: HTMLButtonElement }>();
  let grants: chrome.permissions.Permissions | undefined, reading = false, busy = false, generation = 0;

  for (const key of ACCESS_GROUPS) {
    const row = document.createElement("li"), text = document.createElement("div");
    const title = document.createElement("strong"), status = document.createElement("small"), button = document.createElement("button");
    row.className = "grant-row"; row.dataset.access = key;
    title.textContent = t(ACCESS_LABELS[key]); button.type = "button"; button.textContent = t("Geri al");
    button.setAttribute("aria-label", t(ACCESS_LABELS[key]) + t(" iznini geri al"));
    button.addEventListener("click", () => { void remove(key); });
    rows.set(key, { status, button });
    text.append(title, status); row.append(text, button); el("grantList").append(row);
  }
  function render(): void {
    for (const [key, { status, button }] of rows) {
      const state = grants && grantState(key, grants);
      status.textContent = reading ? t("Okunuyor…") : !state ? t("İzin okunamadı") :
        state === "full" ? t("Verildi") : state === "partial" ? t("Kısmen verildi") : t("İzin yok");
      button.disabled = busy || reading || !state || state === "none";
    }
    start.disabled = confirm.disabled = cancel.disabled = busy;
    refreshButton.disabled = busy || reading;
  }
  async function refresh(): Promise<void> {
    const request = ++generation;
    reading = true; render();
    try {
      const current = await chrome.permissions.getAll();
      if (request === generation) grants = current;
    } catch { if (request === generation) grants = undefined; }
    finally { if (request === generation) { reading = false; render(); } }
  }
  function askReset(ask: boolean): void {
    confirmation.hidden = !ask; start.hidden = ask; start.setAttribute("aria-expanded", String(ask));
  }
  async function remove(key: Access): Promise<void> {
    if (busy) return;
    busy = true; render(); askReset(false);
    feedback.textContent = t(ACCESS_LABELS[key]) + t(" izni geri alınıyor…");
    try {
      await revokeAccess([key]);
      feedback.textContent = t(ACCESS_LABELS[key]) + t(" izni geri alındı.");
    } catch { feedback.textContent = t("İzin geri alma işlemi doğrulanamadı. İzin durumunu yenileyip tekrar dene."); }
    finally { busy = false; await refresh(); }
  }
  async function reset(): Promise<void> {
    if (busy || confirmation.hidden) return;
    busy = true; render(); feedback.textContent = t("Tercihler sıfırlanıyor…");
    try {
      const reply: RuntimeReply = await chrome.runtime.sendMessage({ kind: "RESET_PREFERENCES" } satisfies RuntimeRequest);
      if (!reply?.ok) throw new Error(reply?.error || t("Sıfırlama doğrulanamadı."));
      if (!("resetUnverifiedTabs" in reply)) throw new Error(t("Sıfırlama doğrulanamadı."));
      feedback.textContent = t("Tercihler sıfırlandı.") + (reply.resetUnverifiedTabs
        ? " " + reply.resetUnverifiedTabs + t(" WhatsApp sekmesinden günlük profil onayı alınamadı.") : "");
    } catch (error) {
      feedback.textContent = error instanceof Error ? errorText(error.message) : t("Sıfırlama doğrulanamadı. Tekrar dene.");
    } finally {
      await reloadProfile();
      busy = false; askReset(false); await refresh();
      if (!panel.hidden) start.focus({ preventScroll: true });
    }
  }
  function route(): void {
    const opened = location.hash === "#preferences";
    panel.hidden = !opened; el("onboarding").hidden = opened;
    el("preferencesLink").hidden = opened; el("profileLink").hidden = !opened;
    askReset(false);
    if (opened) { el("preferencesTitle").focus(); void refresh(); }
  }
  start.addEventListener("click", () => { askReset(true); feedback.textContent = ""; cancel.focus(); });
  cancel.addEventListener("click", () => { askReset(false); start.focus(); });
  confirm.addEventListener("click", () => { void reset(); });
  refreshButton.addEventListener("click", () => { void refresh(); });
  const changed = () => { if (!panel.hidden) void refresh(); };
  chrome.permissions.onAdded.addListener(changed);
  chrome.permissions.onRemoved.addListener(changed);
  window.addEventListener("focus", changed);
  window.addEventListener("hashchange", route);
  route();
}
