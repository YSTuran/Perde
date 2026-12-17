import { deadline, isWhatsAppUrl, PRESENTATION_TTL_MS, validPresentationText } from "../shared/presentation.js";
import { deliverProtectionState, type LockDelivery } from "./lock-delivery.js";
import { captureKey, captures, forgetCaptures, trackCapture } from "./presentation-capture.js";
import type { JoinDocument } from "./meet-join-once.js";

export const PRESENTATION_KEY = "perde.presentation.message.v1";
const WARNING_KEY = "perde.presentation.unverified";
export const PRESENTATION_ALARM = "perde.presentation.expire";
interface Record extends ApprovedMessage {
  phase: "preview" | "showing";
  revision?: number;
  binding?: string;
}
interface Operations {
  readState(): Promise<ProtectionState>;
  transition(mode: ProtectionMode, force?: boolean): Promise<ProtectionState>;
}
// The worker serializes these operations together with lock/unlock and meeting events.
export class PresentationController {
  private unsafe = false;
  private quoteUnsafe = false;
  private unverified = false;
  constructor(private readonly operations: Operations) {}

  private async record(): Promise<Record | null> {
    const value = (await chrome.storage.session.get(PRESENTATION_KEY))[PRESENTATION_KEY] as Partial<Record> | undefined;
    if (!value || !validPresentationText(value.text) || typeof value.id !== "string" ||
      !Number.isSafeInteger(value.targetTabId) || typeof value.documentToken !== "string" ||
      typeof value.expiresAt !== "number" || !Number.isFinite(value.expiresAt) ||
      (value.phase !== "preview" && value.phase !== "showing")) return null;
    return value as Record;
  }
  private notify(invalidateDraft = false, changedTabId?: number): void {
    void chrome.runtime.sendMessage({ kind: "PRESENTATION_STATUS_CHANGED", invalidateDraft,
      ...(changedTabId === undefined ? {} : { changedTabId }) } satisfies RuntimeRequest).catch(() => undefined);
  }
  private async save(value: Record): Promise<void> {
    await chrome.storage.session.set({ [PRESENTATION_KEY]: value });
    await chrome.alarms.create(PRESENTATION_ALARM, { when: value.expiresAt });
    this.notify();
  }
  private async noteVerification(delivery: LockDelivery): Promise<LockDelivery> {
    this.unverified = delivery.verification.verifiedTabs !== delivery.verification.totalTabs;
    await chrome.storage.session.set({ [WARNING_KEY]: this.unverified }).catch(() => undefined);
    return delivery;
  }
  async lockEmpty(): Promise<{ state: ProtectionState; verification: VerificationResult }> {
    // A fresh persisted revision invalidates a previously approved quote, even
    // when session cleanup fails and the worker is subsequently restarted.
    const state = await this.operations.transition("locked", true);
    this.quoteUnsafe = true;
    const delivery = await deliverProtectionState(state);
    // Protection has already reached the tabs. Ancillary failures cannot cancel it.
    const cleanup = await Promise.allSettled([
      chrome.storage.session.remove(PRESENTATION_KEY),
      chrome.alarms.clear(PRESENTATION_ALARM),
    ]);
    this.quoteUnsafe = cleanup[0].status !== "fulfilled";
    await this.noteVerification(delivery);
    this.notify(true);
    return { state, verification: delivery.verification };
  }
  async clear(): Promise<LockDelivery | null> {
    const value = await this.record();
    await chrome.storage.session.remove(PRESENTATION_KEY);
    this.quoteUnsafe = false;
    await chrome.alarms.clear(PRESENTATION_ALARM);
    this.notify();
    const warning = this.unverified || (await chrome.storage.session.get(WARNING_KEY))[WARNING_KEY] === true;
    if (value?.phase !== "showing" && !warning) return null;
    // Clearing a quote can never unlock WhatsApp.
    const state = await this.operations.transition("locked", true);
    return this.noteVerification(await deliverProtectionState(state));
  }
  async expire(): Promise<void> {
    const value = await this.record();
    if (value && value.expiresAt <= Date.now()) await this.clear();
    else if (value) await chrome.alarms.create(PRESENTATION_ALARM, { when: value.expiresAt });
  }
  private async document(tabId: number): Promise<PresentationDocument> {
    const tab = await chrome.tabs.get(tabId);
    if (!isWhatsAppUrl(tab.url) || tab.discarded) throw new Error("Hedef WhatsApp sekmesi kullanılamıyor.");
    const reply: RuntimeReply = await deadline(chrome.tabs.sendMessage(tabId,
      { kind: "GET_PRESENTATION_DOCUMENT" } satisfies RuntimeRequest, { frameId: 0 }));
    if (!reply?.ok || !("presentationDocument" in reply) || reply.presentationDocument.version !== 1 ||
      !reply.presentationDocument.documentToken) throw new Error("WhatsApp sekmesini yenileyin.");
    return reply.presentationDocument;
  }
  async targets(): Promise<PresentationTarget[]> {
    const tabs = await chrome.tabs.query({ url: "https://web.whatsapp.com/*" });
    const replies = await Promise.allSettled(tabs.map(async (tab) => {
      if (tab.id === undefined) throw new Error("No tab");
      const doc = await this.document(tab.id);
      return { tabId: tab.id, documentToken: doc.documentToken, active: tab.active };
    }));
    return replies.flatMap((r) => r.status === "fulfilled" ? [r.value] : []);
  }
  async allowsNumberChat(): Promise<boolean> {
    if (this.unsafe || this.quoteUnsafe || (await this.operations.readState()).mode !== "unlocked") return false;
    // Even an unreadable preview record keeps the tool closed until cleanup.
    const session = await chrome.storage.session.get(PRESENTATION_KEY);
    return session[PRESENTATION_KEY] === undefined && (await captures()).length === 0;
  }
  async status(verifyDocument = true): Promise<PresentationStatus> {
    await this.expire();
    let value = await this.record();
    if (value?.phase === "showing") {
      let valid = false;
      try {
        const state = await this.operations.readState();
        valid = state.mode === "locked" && state.revision === value.revision;
        if (valid && verifyDocument) {
          const doc = await this.document(value.targetTabId);
          valid = doc.documentToken === value.documentToken && doc.approvedMessageId === value.id &&
            doc.mode === "locked" && doc.revision === value.revision;
        }
      } catch { valid = false; /* A replaced or unavailable document cannot verify a quote. */ }
      if (!valid) { await this.clear(); value = null; }
    }
    const unverified = this.unverified || (await chrome.storage.session.get(WARNING_KEY))[WARNING_KEY] === true;
    return { phase: value?.phase ?? "empty", unverified, captureBusy: this.unsafe || this.quoteUnsafe || (await captures()).length > 0,
      ...(value ? { expiresAt: value.expiresAt, targetTabId: value.targetTabId,
        ...(value.phase === "preview" ? { previewId: value.id } : {}) } : {}) };
  }
  async inspectStatus(synchronize: <T>(action: () => Promise<T>) => Promise<T>): Promise<PresentationStatus> {
    const snapshot = await synchronize(async () => {
      const status = await this.status(false);
      return { status, value: await this.record() };
    });
    const value = snapshot.value;
    if (value?.phase !== "showing") return snapshot.status;
    let valid = false;
    try {
      const doc = await this.document(value.targetTabId);
      valid = doc.documentToken === value.documentToken && doc.approvedMessageId === value.id &&
        doc.mode === "locked" && doc.revision === value.revision;
    } catch { /* Report a failed probe only if it still belongs to this quote. */ }
    return synchronize(async () => {
      const current = await this.record();
      if (!valid && current?.id === value.id && current.revision === value.revision) await this.clear();
      return this.status(false);
    });
  }
  private async canPrepare(): Promise<void> {
    if (this.unsafe || this.quoteUnsafe || (await captures()).length) throw new Error("Paylaşım sırasında veya metin temizliği doğrulanamadığında önizleme kapalı.");
  }
  async selection(tabId: number, documentToken: string): Promise<string> {
    await this.canPrepare();
    const before = await this.operations.readState();
    const doc = await this.document(tabId);
    if (doc.documentToken !== documentToken) throw new Error("Sekme değişti. Hedef listesini yenileyin.");
    const reply: RuntimeReply = await deadline(chrome.tabs.sendMessage(tabId,
      { kind: "READ_PRESENTATION_SELECTION", documentToken } satisfies RuntimeRequest, { frameId: 0 }));
    if (!reply?.ok || !("selection" in reply) || reply.documentToken !== documentToken ||
      !validPresentationText(reply.selection)) throw new Error("Geçerli metin seçimi bulunamadı. Metni elle yapıştırabilirsiniz.");
    await this.canPrepare();
    if ((await this.operations.readState()).revision !== before.revision)
      throw new Error("Koruma durumu değişti. Metni yeniden seçin.");
    return reply.selection;
  }
  async preview(tabId: number, documentToken: string, text: unknown): Promise<PresentationStatus> {
    await this.canPrepare();
    if (!validPresentationText(text)) throw new Error("1–1000 karakter arasında metin girin.");
    const doc = await this.document(tabId);
    if (doc.documentToken !== documentToken) throw new Error("Sekme yenilenmiş. Hedef listesini yenileyin.");
    await this.clear();
    await this.save({ id: crypto.randomUUID(), targetTabId: tabId, documentToken, text: text.trim(),
      expiresAt: Date.now() + PRESENTATION_TTL_MS, phase: "preview" });
    return this.status();
  }
  async approve(previewId: string): Promise<{ state: ProtectionState; verification: VerificationResult; presentation: PresentationStatus }> {
    await this.canPrepare();
    await this.expire();
    const value = await this.record();
    if (!value || value.phase !== "preview" || value.id !== previewId) throw new Error("Önizleme geçersiz. Yeniden hazırlayın.");
    const doc = await this.document(value.targetTabId);
    if (doc.documentToken !== value.documentToken) { await this.clear(); throw new Error("Hedef sekme değişti. Yeniden önizleyin."); }
    // Verify an empty curtain everywhere before revealing any approved content.
    let state = await this.operations.transition("locked", true);
    const locked = await this.noteVerification(await deliverProtectionState(state));
    if (!locked.verification.totalTabs || locked.verification.verifiedTabs !== locked.verification.totalTabs) {
      await this.clear();
      throw new Error("Tüm WhatsApp sekmeleri perdeyi doğrulamadı. Metin gösterilmedi.");
    }
    state = await this.operations.transition("locked", true);
    const shown: Record = { ...value, phase: "showing", revision: state.revision, expiresAt: Date.now() + PRESENTATION_TTL_MS };
    try {
      await this.save(shown);
      const delivery = await this.noteVerification(await deliverProtectionState(state, 1500, this.payload(shown)));
      if (delivery.verification.verifiedTabs !== delivery.verification.totalTabs ||
        delivery.verification.totalTabs === 0) throw new Error("Quote acknowledgement missing");
      const verified = await this.document(value.targetTabId);
      if (verified.documentToken !== value.documentToken || verified.approvedMessageId !== shown.id)
        throw new Error("Target changed");
      const presentation = await this.status();
      if (presentation.phase !== "showing" || presentation.unverified) throw new Error("Target no longer verified");
      return { state, verification: delivery.verification, presentation };
    } catch {
      await this.clear();
      throw new Error("Metin gösterimi doğrulanamadı. Boş perdeye dönüldü; sekmeleri kontrol edin.");
    }
  }
  private payload(value: Record): ApprovedMessage {
    return { id: value.id, text: value.text, targetTabId: value.targetTabId,
      documentToken: value.documentToken, expiresAt: value.expiresAt };
  }
  async deliver(state: ProtectionState): Promise<LockDelivery> {
    const value = this.unsafe || this.quoteUnsafe ? null : await this.record();
    const message = value?.phase === "showing" && value.expiresAt > Date.now() &&
      value.revision === state.revision && state.mode === "locked" ? this.payload(value) : undefined;
    return this.noteVerification(await deliverProtectionState(state, 1500, message));
  }
  async onSignal(signal: MeetingSignal, doc?: JoinDocument): Promise<void> {
    try {
      await trackCapture(signal, doc);
      await this.expire();
      const value = await this.record();
      if (value) {
        if (signal.type === "capture-requested" || signal.type === "capture-started") {
          const key = captureKey(signal, doc);
          if (value.phase === "preview" || (value.binding && value.binding !== key)) await this.clear();
          else if (!value.binding) await this.save({ ...value, binding: key });
        } else await this.clear();
      }
      this.notify(true);
    } catch {
      // Session failure must not prevent the ordinary lock or reveal an old quote.
      this.unsafe = true;
      this.notify(true);
      await chrome.storage.session.remove(PRESENTATION_KEY).catch(() => undefined);
    }
  }
  async tabChanged(tabId: number): Promise<void> {
    const sourceClosed = await forgetCaptures(tabId), value = await this.record();
    const affected = sourceClosed || value?.targetTabId === tabId;
    if (affected) await this.clear();
    // Only the popup knows the target of an as-yet unsubmitted draft.
    this.notify(affected, tabId);
  }
  async documentClosed(tabId: number, token: string): Promise<void> {
    const value = await this.record();
    if (value?.targetTabId === tabId && value.documentToken === token) await this.clear();
  }
}
