import { t, errorText } from "../locale/ui.js";
export function initPinPanel(onStatus: (enabled: boolean) => void): void {
  const element = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
  const details = element<HTMLDetailsElement>("pinSettings");
  const setup = element<HTMLFormElement>("pinSetup");
  const disable = element<HTMLFormElement>("pinDisable");
  const recover = element<HTMLFormElement>("pinRecover");
  const code = element<HTMLInputElement>("recoveryCode");
  const feedback = element("pinFeedback");
  const input = (id: string) => element<HTMLInputElement>(id);
  let busy = false;
  let enabled: boolean | undefined;

  function prepareSetup(): void {
    if (enabled === false && details.open && !code.value) {
      code.value = crypto.randomUUID().replaceAll("-", "").match(/.{4}/g)!.join("-");
    }
  }
  function clearForms(): void {
    setup.reset();
    disable.reset();
    recover.reset();
    code.value = "";
  }
  async function send(message: RuntimeRequest): Promise<void> {
    if (busy) return;
    busy = true;
    const buttons = details.querySelectorAll("button");
    buttons.forEach(button => { button.disabled = true; });
    try {
      const reply: RuntimeReply = await chrome.runtime.sendMessage(message);
      if (!reply.ok) throw new Error(reply.error);
      if (!("pinEnabled" in reply)) throw new Error(t("PIN durumu okunamadı."));
      enabled = reply.pinEnabled;
      clearForms();
      prepareSetup();
      element("pinState").textContent = enabled ? t("Açık") : t("Kapalı");
      setup.hidden = enabled;
      element("pinManagement").hidden = !enabled;
      feedback.textContent = message.kind === "GET_PIN_STATUS" ? ""
        : enabled ? t("PIN etkinleştirildi.") : t("Yerel PIN kaldırıldı.");
      onStatus(enabled);
    } catch (error) {
      feedback.textContent = error instanceof Error ? errorText(error.message) : t("PIN işlemi tamamlanamadı.");
    } finally {
      busy = false;
      buttons.forEach(button => { button.disabled = false; });
    }
  }
  details.addEventListener("toggle", () => {
    if (!details.open) { clearForms(); return; }
    if (enabled === undefined) void send({ kind: "GET_PIN_STATUS" });
    else prepareSetup();
  });
  setup.addEventListener("submit", event => {
    event.preventDefault();
    if (input("newPin").value !== input("repeatPin").value) {
      feedback.textContent = t("Girdiğiniz iki PIN eşleşmiyor.");
      input("repeatPin").select();
      return;
    }
    void send({ kind: "ENABLE_PIN", pin: input("newPin").value, recovery: code.value.replaceAll("-", "") });
  });
  disable.addEventListener("submit", event => {
    event.preventDefault();
    void send({ kind: "DISABLE_PIN", pin: input("currentPin").value });
    input("currentPin").value = "";
  });
  recover.addEventListener("submit", event => {
    event.preventDefault();
    void send({ kind: "RECOVER_PIN", recovery: input("savedCode").value.trim().replaceAll("-", "").toLowerCase() });
    input("savedCode").value = "";
  });
  void send({ kind: "GET_PIN_STATUS" });
}
