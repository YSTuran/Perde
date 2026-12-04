export const PRESENTATION_TTL_MS = 5 * 60 * 1000;
export const PRESENTATION_MAX_LENGTH = 1000;

export function isWhatsAppUrl(value: string | undefined): boolean {
  try {
    const url = new URL(value ?? "");
    return url.origin === "https://web.whatsapp.com" && !url.username && !url.password;
  } catch { return false; }
}

export function validPresentationText(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0 &&
    value.length <= PRESENTATION_MAX_LENGTH;
}

export async function deadline<T>(work: Promise<T>, ms = 1500): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([work, new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("Belge yanıt vermedi. Sekmeyi yenileyin.")), ms);
    })]);
  } finally { clearTimeout(timer); }
}
