import { IDLE_DEFAULT, validIdleSettings, type IdleSettings } from "../shared/idle.js";

const SETTINGS = "perdeIdleSettings", EPISODE = "perdeIdleEpisode";
type Lock = () => Promise<unknown>;

// Chrome can restart the worker between idle and active events.
export class IdleLock {
  private tail: Promise<unknown> = Promise.resolve();
  constructor(private readonly lock: Lock) {}

  private queue<T>(action: () => Promise<T>): Promise<T> {
    const next = this.tail.then(action);
    this.tail = next.catch(() => undefined);
    return next;
  }
  private async read(): Promise<IdleSettings> {
    const value: unknown = (await chrome.storage.local.get(SETTINGS))[SETTINGS];
    return validIdleSettings(value) ? value : { ...IDLE_DEFAULT };
  }
  private permission(): Promise<boolean> {
    return chrome.permissions.contains({ permissions: ["idle"] });
  }
  private async applyState(state: `${chrome.idle.IdleState}`, settings: IdleSettings): Promise<void> {
    if (!settings.enabled) return;
    const episode = (await chrome.storage.session.get(EPISODE))[EPISODE] === true;
    if (state === "active") {
      if (episode) await chrome.storage.session.remove(EPISODE);
    } else if (!episode && (state === "idle" || state === "locked")) {
      await this.lock();
      await chrome.storage.session.set({ [EPISODE]: true });
    }
  }
  private async configure(settings: IdleSettings): Promise<IdleSettings> {
    if (!settings.enabled || !(await this.permission())) {
      const off = { ...settings, enabled: false };
      if (settings.enabled) await chrome.storage.local.set({ [SETTINGS]: off });
      await chrome.storage.session.remove(EPISODE);
      return off;
    }
    chrome.idle.setDetectionInterval(settings.minutes * 60);
    await this.applyState(await chrome.idle.queryState(settings.minutes * 60), settings);
    return settings;
  }
  reconcile(): Promise<IdleSettings> {
    return this.queue(async () => this.configure(await this.read()));
  }
  get(): Promise<IdleSettings> { return this.queue(async () => this.configure(await this.read())); }
  set(value: unknown): Promise<IdleSettings> {
    return this.queue(async () => {
      if (!validIdleSettings(value)) throw new Error("Geçersiz hareketsizlik ayarı.");
      if (value.enabled && !(await this.permission())) throw new Error("Chrome hareketsizlik izni gerekli.");
      const previous = await this.read();
      if (!previous.enabled && value.enabled) await chrome.storage.session.remove(EPISODE);
      await chrome.storage.local.set({ [SETTINGS]: value });
      try { return await this.configure(value); }
      catch (error) {
        await chrome.storage.local.set({ [SETTINGS]: previous }).catch(() => undefined);
        throw error;
      }
    });
  }
  changed(state: `${chrome.idle.IdleState}`): Promise<void> {
    return this.queue(async () => {
      const settings = await this.read();
      if (settings.enabled && await this.permission()) await this.applyState(state, settings);
    });
  }
}
