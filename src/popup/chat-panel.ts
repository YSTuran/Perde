import { t, errorText } from "../locale/ui.js";
import { chatDigits } from "../shared/chat-number.js";

const toggle = document.querySelector<HTMLButtonElement>("#chatToggle")!;
const panel = document.querySelector<HTMLElement>("#chatNumberPanel")!;
const input = document.querySelector<HTMLInputElement>("#chatNumber")!;
const confirm = document.querySelector<HTMLButtonElement>("#chatConfirm")!;
const cancel = document.querySelector<HTMLButtonElement>("#chatCancel")!;
const feedback = document.querySelector<HTMLElement>("#chatFeedback")!;
let available = false;
let opening = false;
let generation = 0;

function closePanel(): void {
  input.value = "";
  feedback.textContent = "";
  input.removeAttribute("aria-invalid");
  panel.hidden = true;
  toggle.setAttribute("aria-expanded", "false");
}
function setAvailable(value: boolean): void {
  available = value;
  if (!available) closePanel();
  toggle.disabled = !available || opening;
  toggle.title = available ? "" : t("Kilit, önizleme veya ekran paylaşımı sırasında sohbet açılamaz.");
}
async function refreshAvailability(): Promise<void> {
  const ticket = ++generation;
  try {
    const reply: RuntimeReply = await chrome.runtime.sendMessage({ kind: "GET_CHAT_AVAILABILITY" } satisfies RuntimeRequest);
    if (ticket === generation) setAvailable(reply?.ok && "chatAvailable" in reply && reply.chatAvailable);
  } catch { if (ticket === generation) setAvailable(false); }
}

toggle.addEventListener("click", () => {
  if (!panel.hidden) { closePanel(); return; }
  if (!available || opening) return;
  panel.hidden = false;
  toggle.setAttribute("aria-expanded", "true");
  input.focus();
});
function cancelEntry(): void { closePanel(); toggle.focus(); }
cancel.addEventListener("click", cancelEntry);
panel.addEventListener("keydown", event => { if (event.key === "Escape" && !opening) cancelEntry(); });
input.addEventListener("input", () => { feedback.textContent = ""; input.removeAttribute("aria-invalid"); });

confirm.addEventListener("click", async () => {
  if (!available || opening || panel.hidden) return;
  const digits = chatDigits(input.value);
  if (!digits) {
    feedback.textContent = t("Numarayı + ve ülke koduyla yazın. Rakamların arasında boşluk kullanabilirsiniz.");
    input.setAttribute("aria-invalid", "true");
    input.focus();
    return;
  }
  opening = true;
  toggle.disabled = confirm.disabled = cancel.disabled = input.disabled = true;
  try {
    const reply: RuntimeReply = await chrome.runtime.sendMessage({
      kind: "OPEN_NUMBER_CHAT", number: "+" + digits,
    } satisfies RuntimeRequest);
    if (!reply?.ok || !("chatOpened" in reply) || !reply.chatOpened)
      throw new Error(reply && !reply.ok ? reply.error : t("Sohbet bağlantısı açılamadı."));
    closePanel();
  } catch (error) {
    feedback.textContent = error instanceof Error ? errorText(error.message) : t("Sohbet bağlantısı açılamadı.");
  } finally {
    opening = false;
    confirm.disabled = cancel.disabled = input.disabled = false;
    await refreshAvailability();
  }
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && "perde.protectionState" in changes) {
    const state = changes["perde.protectionState"].newValue;
    if (!state || typeof state !== "object" || !("mode" in state) || state.mode !== "unlocked") setAvailable(false);
  } else if (area === "session" && "perde.presentation.message.v1" in changes) {
    if (changes["perde.presentation.message.v1"].newValue) setAvailable(false);
  } else if (area === "session" && "perde.presentation.captures.v1" in changes) {
    const captures = changes["perde.presentation.captures.v1"].newValue;
    if (Array.isArray(captures) && captures.length) setAvailable(false);
  } else return;
  void refreshAvailability();
});
window.addEventListener("pagehide", closePanel);
void refreshAvailability();
