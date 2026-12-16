// All credential mutations and unlock authorizations pass through this queue.
// Emergency locks use the separate protection queue and never wait for hashing.
const KEY = "perde.localPin";
const ITERATIONS = 600_000;
let tail = Promise.resolve();

export function withPin<T>(action: () => Promise<T>): Promise<T> {
  const result = tail.then(action);
  tail = result.then(() => undefined, () => undefined);
  return result;
}

interface PinRecord {
  version: 1;
  salt: string;
  pinHash: string;
  recoveryHash: string;
  failures: number;
  retryAt: number;
}

function hex(bytes: Uint8Array): string {
  return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
}

function validHex(value: unknown, length: number): value is string {
  return typeof value === "string" && value.length === length && /^[a-f0-9]+$/.test(value);
}

async function read(): Promise<PinRecord | undefined> {
  const stored = (await chrome.storage.local.get(KEY))[KEY];
  if (stored === undefined) return undefined;
  const r = stored as Partial<PinRecord> | null;
  if (r?.version !== 1 || !validHex(r.salt, 32) || !validHex(r.pinHash, 64) ||
      !validHex(r.recoveryHash, 64) || !Number.isSafeInteger(r.failures) || !(r.failures! >= 0) ||
      !Number.isSafeInteger(r.retryAt) || !(r.retryAt! >= 0)) throw new Error("Yerel PIN kaydı okunamadı.");
  return r as PinRecord;
}

async function derive(secret: string, salt: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256",
    iterations: ITERATIONS, salt: encoder.encode(salt) }, key, 256);
  return hex(new Uint8Array(bits));
}

function validPin(value: unknown): value is string {
  return typeof value === "string" && /^[0-9]{6,12}$/.test(value);
}

export async function pinEnabled(): Promise<boolean> { return !!(await read()); }

export async function enablePin(pin: unknown, recovery: unknown): Promise<void> {
  if (await read()) throw new Error("PIN zaten etkin. Değiştirmek için önce mevcut PIN’i kaldırın.");
  if (!validPin(pin) || !validHex(recovery, 32)) throw new Error("PIN 6–12 rakamdan oluşmalı ve kurtarma kodu kaydedilmelidir.");
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  const [pinHash, recoveryHash] = await Promise.all([derive(pin, salt), derive(recovery, salt)]);
  const record: PinRecord = { version: 1, salt, pinHash, recoveryHash, failures: 0, retryAt: 0 };
  await chrome.storage.local.set({ [KEY]: record });
}

export async function authorizePin(value: unknown, action: "unlock" | "disable" | "recover"): Promise<void> {
  const record = await read();
  if (!record) return;
  const recovery = action === "recover";
  if (typeof value !== "string" || !value.length) throw new Error(recovery ? "Kurtarma kodunu girin." : "PIN’inizi girin.");
  const wait = Math.ceil((record.retryAt - Date.now()) / 1000);
  if (wait > 0) throw new Error(`Tekrar denemek için ${wait} saniye bekleyin.`);
  const valid = recovery ? validHex(value, 32) : validPin(value);
  if (!valid || await derive(value, record.salt) !== (recovery ? record.recoveryHash : record.pinHash)) {
    const failures = Math.min(record.failures + 1, 9);
    const seconds = Math.min(300, 2 ** (failures - 1));
    await chrome.storage.local.set({ [KEY]: { ...record, failures, retryAt: Date.now() + seconds * 1000 } });
    throw new Error(`${recovery ? "Kurtarma kodu" : "PIN"} yanlış. ${seconds} saniye sonra tekrar deneyin.`);
  }
  if (action !== "unlock") await chrome.storage.local.remove(KEY);
  else if (record.failures) await chrome.storage.local.set({ [KEY]: { ...record, failures: 0, retryAt: 0 } });
}
