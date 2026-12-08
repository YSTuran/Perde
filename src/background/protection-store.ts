import { DEFAULT_PROTECTION_STATE, isProtectionState, nextProtectionState } from "../shared/state.js";

export const PROTECTION_KEY = "perde.protectionState";

export class ProtectionStore {
  private tail: Promise<void> = Promise.resolve();
  private lastValid: ProtectionState | undefined;

  private serialize<T>(action: () => Promise<T>): Promise<T> {
    const next = this.tail.then(action);
    this.tail = next.then(() => undefined, () => undefined);
    return next;
  }
  private async persist(state: ProtectionState): Promise<ProtectionState> {
    await chrome.storage.local.set({ [PROTECTION_KEY]: state });
    this.lastValid = state;
    return state;
  }
  private async readStored(): Promise<ProtectionState> {
    const candidate: unknown = (await chrome.storage.local.get(PROTECTION_KEY))[PROTECTION_KEY];
    if (isProtectionState(candidate)) {
      this.lastValid = candidate;
      return candidate;
    }
    // A genuinely absent initial record keeps the first-install default.
    // Malformed records (or deletion after a successful read) must never unlock.
    if (candidate === undefined && !this.lastValid) return this.persist({ ...DEFAULT_PROTECTION_STATE });
    const hint = candidate && typeof candidate === "object" && "revision" in candidate ? candidate.revision : undefined;
    const revision = Math.max(this.lastValid?.revision ?? 0,
      typeof hint === "number" && Number.isSafeInteger(hint) && hint >= 0 ? hint : 0);
    // Advance the revision so a stale approved message cannot be replayed.
    const recovered = nextProtectionState({ ...DEFAULT_PROTECTION_STATE, revision }, "locked");
    return this.persist(recovered);
  }
  read(): Promise<ProtectionState> {
    return this.serialize(() => this.readStored());
  }
  transition(mode: ProtectionMode, force = false): Promise<ProtectionState> {
    return this.serialize(async () => {
      const current = await this.readStored();
      const next = nextProtectionState(current, mode, Date.now(), force);
      return next === current ? current : this.persist(next);
    });
  }
}
