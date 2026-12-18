import { t, errorText } from "../locale/ui.js";
import { PRESENTATION_MAX_LENGTH, deadline } from "../shared/presentation.js";

export function initPresentationPanel(refreshState: () => Promise<boolean>): void {
  const el = <T extends HTMLElement>(id: string): T => {
    const value = document.getElementById(id);
    if (!value) throw new Error("Missing presentation element: " + id);
    return value as T;
  };
  const target = el<HTMLSelectElement>("presentationTarget");
  const draft = el<HTMLTextAreaElement>("presentationDraft");
  const editor = el<HTMLDivElement>("presentationEditor");
  const preview = el<HTMLDivElement>("presentationPreview");
  const previewTarget = el<HTMLParagraphElement>("presentationPreviewTarget");
  const previewText = el<HTMLParagraphElement>("presentationPreviewText");
  const stateText = el<HTMLParagraphElement>("presentationStatus");
  const feedback = el<HTMLParagraphElement>("presentationFeedback");
  const refresh = el<HTMLButtonElement>("refreshPresentationTargets");
  const selection = el<HTMLButtonElement>("readPresentationSelection");
  const prepare = el<HTMLButtonElement>("previewPresentation");
  const approve = el<HTMLButtonElement>("approvePresentation");
  const edit = el<HTMLButtonElement>("editPresentation");
  const remove = el<HTMLButtonElement>("clearPresentation");
  const counter = el<HTMLSpanElement>("presentationCount");
  let targets: PresentationTarget[] = [];
  let status: PresentationStatus | null = null;
  let previewId: string | null = null;
  let busy = false, closed = false, polling = false;
  let generation = 0;
  let pollTimer: ReturnType<typeof setTimeout> | undefined;

  const send = (request: RuntimeRequest): Promise<RuntimeReply> => deadline(chrome.runtime.sendMessage(request), 8000);
  const chosen = (): PresentationTarget | undefined => targets.find((entry) => entry.tabId === Number(target.value));
  function wipe(): void {
    generation++;
    draft.value = ""; previewText.textContent = ""; previewId = null;
  }
  function render(): void {
    const blocked = !status || status.captureBusy;
    editor.hidden = blocked || status?.phase === "showing" || previewId !== null;
    preview.hidden = blocked || !previewId;
    for (const control of [target, draft, refresh, selection, prepare, approve, edit]) control.disabled = busy || blocked;
    selection.disabled ||= !chosen();
    prepare.disabled ||= !chosen() || !draft.value.trim() || draft.value.length > PRESENTATION_MAX_LENGTH;
    approve.disabled ||= !previewId;
    remove.hidden = status?.phase !== "showing" && status?.phase !== "preview" && !status?.unverified;
    remove.textContent = status?.unverified ? t("Boş perdeyi yeniden uygula")
      : status?.phase === "preview" ? t("Önizlemeyi iptal et") : t("Metni kaldır");
    remove.disabled = busy;
    counter.textContent = draft.value.length + " / " + PRESENTATION_MAX_LENGTH;
    stateText.className = "integration__status";
    if (!status) {
      stateText.textContent = t("Metin durumu okunamadı. Yeniden denetleyin.");
      stateText.className += " integration__status--warning";
    } else if (status.unverified) {
      stateText.textContent = t("Koruma doğrulanamadı. WhatsApp sekmelerini kontrol edip boş perdeyi yeniden uygulayın.");
      stateText.className += " integration__status--warning";
    } else if (status.phase === "showing") {
      const remaining = Math.max(0, Math.ceil(((status.expiresAt ?? 0) - Date.now()) / 1000));
      stateText.textContent = t("Seçili metin gösteriliyor. Boş perdeye dönüş: ") +
        Math.floor(remaining / 60) + ":" + String(remaining % 60).padStart(2, "0") + ".";
      stateText.className += " integration__status--success";
    } else if (status.captureBusy) {
      stateText.textContent = t("Paylaşım isteği veya etkin paylaşım algılandı. Metin hazırlama kapalı. Bitiş algılanmazsa toplantı sekmesini kapatın.");
      stateText.className += " integration__status--warning";
    } else {
      stateText.textContent = previewId ? t("Metni ve hedef sekmeyi kontrol edin. Onaydan sonra 5 dakika gösterilir.")
        : t("Metni paylaşım başlamadan önce hazırlayın. En fazla 1000 karakter; onaydan sonra 5 dakika.");
    }
  }
  async function loadStatus(): Promise<void> {
    const reply = await send({ kind: "GET_PRESENTATION_STATUS" });
    if (!reply.ok || !("presentation" in reply)) throw new Error(t("Durum okunamadı."));
    const next = reply.presentation;
    if (next.captureBusy || next.phase === "showing" || (previewId && next.previewId !== previewId)) wipe();
    status = next; render();
  }
  async function loadTargets(): Promise<void> {
    const previous = chosen();
    const reply = await send({ kind: "GET_PRESENTATION_TARGETS" });
    if (!reply.ok || !("targets" in reply)) throw new Error(t("WhatsApp sekmeleri bulunamadı."));
    targets = reply.targets;
    target.replaceChildren();
    if (!targets.length) {
      const option = document.createElement("option");
      option.value = ""; option.textContent = t("WhatsApp sekmesi açın veya yenileyin"); target.append(option);
    }
    targets.forEach((entry, index) => {
      const option = document.createElement("option");
      option.value = String(entry.tabId);
      option.textContent = t("WhatsApp sekmesi ") + (index + 1) + (entry.active ? t(" (penceresinde etkin)") : "");
      target.append(option);
    });
    const same = targets.find((entry) => entry.tabId === previous?.tabId && entry.documentToken === previous.documentToken);
    if (same) target.value = String(same.tabId);
    else if (previous) wipe();
    else if (targets.some((entry) => entry.active)) target.value = String(targets.find((entry) => entry.active)!.tabId);
    render();
  }
  async function act(action: () => Promise<void>): Promise<void> {
    if (busy) return;
    busy = true; feedback.textContent = ""; render();
    try { await action(); }
    catch (error) {
      feedback.textContent = error instanceof Error ? errorText(error.message) : t("İşlem tamamlanamadı.");
      try { await loadStatus(); } catch { status = null; }
    } finally { busy = false; render(); }
  }
  async function clear(): Promise<void> {
    const reply = await send({ kind: "CLEAR_PRESENTATION" });
    if (!reply.ok) throw new Error(reply.error);
    wipe(); await loadStatus(); await refreshState();
    if (status?.unverified) throw new Error(t("Metnin kaldırılması tüm sekmelerde doğrulanamadı."));
  }
  refresh.addEventListener("click", () => { void act(async () => { await loadStatus(); await loadTargets(); }); });
  el<HTMLButtonElement>("checkPresentation").addEventListener("click", () => {
    void act(async () => { await loadStatus(); await loadTargets(); await refreshState(); feedback.textContent = t("Metin durumu denetlendi."); });
  });
  target.addEventListener("change", () => { wipe(); render(); });
  draft.addEventListener("input", render);
  selection.addEventListener("click", () => { void act(async () => {
    const item = chosen(); if (!item) throw new Error(t("Hedef WhatsApp sekmesini seçin."));
    const ticket = generation;
    const reply = await send({ kind: "READ_PRESENTATION_SELECTION", tabId: item.tabId, documentToken: item.documentToken });
    if (!reply.ok) throw new Error(reply.error);
    if ("selection" in reply && generation === ticket) draft.value = reply.selection;
    await loadStatus(); render();
  }); });
  prepare.addEventListener("click", () => { void act(async () => {
    const item = chosen(); if (!item) throw new Error(t("Hedef WhatsApp sekmesini seçin."));
    const text = draft.value.trim(), ticket = generation;
    const reply = await send({ kind: "PREVIEW_PRESENTATION", tabId: item.tabId, documentToken: item.documentToken, text });
    if (!reply.ok) throw new Error(reply.error);
    if ("presentation" in reply && generation === ticket && !reply.presentation.captureBusy) {
      status = reply.presentation; previewId = status.previewId ?? null;
      previewText.textContent = text;
      previewTarget.textContent = t("Hedef: ") + (target.selectedOptions[0]?.textContent ?? "WhatsApp");
      draft.value = ""; render(); approve.focus();
    }
  }); });
  approve.addEventListener("click", () => { void act(async () => {
    if (!previewId) throw new Error(t("Önce metni önizleyin."));
    const reply = await send({ kind: "APPROVE_PRESENTATION", previewId });
    wipe();
    if (!reply.ok) throw new Error(reply.error);
    await loadStatus(); await refreshState();
    feedback.textContent = t("Metin hedef sekmede gösteriliyor. Paylaşıma geçebilirsiniz.");
  }); });
  edit.addEventListener("click", () => { void act(async () => {
    const text = previewText.textContent ?? "", ticket = generation;
    await clear();
    // Recheck sharing after canceling: never restore a draft into an active share.
    if (status && !status.captureBusy && generation === ticket + 1) { draft.value = text; render(); draft.focus(); }
  }); });
  remove.addEventListener("click", () => { void act(async () => { await clear(); feedback.textContent = t("Metin temizlendi. Güncel koruma durumu üstte gösteriliyor."); }); });
  chrome.runtime.onMessage.addListener((message, sender) => {
    if (sender.id === chrome.runtime.id && message?.kind === "PRESENTATION_STATUS_CHANGED") {
      const targetChanged = typeof message.changedTabId === "number" && message.changedTabId === chosen()?.tabId;
      if (message.invalidateDraft === true || targetChanged) {
        wipe(); status = null; render();
      } else if (typeof message.changedTabId === "number") return;
      void poll();
    }
  });
  async function poll(): Promise<void> {
    if (closed || polling || busy) return;
    polling = true;
    const previous = status?.phase;
    try {
      await loadStatus();
      if (previous !== status?.phase) await refreshState();
    } catch { status = null; wipe(); render(); }
    finally { polling = false; }
  }
  function schedule(): void {
    pollTimer = setTimeout(() => { void poll().finally(() => { if (!closed) schedule(); }); }, 1000);
  }
  window.addEventListener("pagehide", () => { closed = true; clearTimeout(pollTimer); wipe(); });
  void act(async () => { await loadStatus(); await loadTargets(); }).then(schedule);
}
