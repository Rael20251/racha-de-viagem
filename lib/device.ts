// Segredo deste aparelho: prova que foi este celular que cadastrou a chave Pix
// ou que criou a viagem. Fica só aqui; o banco guarda apenas um resumo (hash).

const DEVICE_KEY = "racha:device";
const CREATED_PREFIX = "racha:created:";
const PIX_KEY = "racha:pix";

function ls(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function deviceSecret(): string {
  const s = ls();
  let v = s?.getItem(DEVICE_KEY);
  if (!v) {
    const bytes = new Uint8Array(24);
    crypto.getRandomValues(bytes);
    v = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    s?.setItem(DEVICE_KEY, v);
  }
  return v;
}

export function markCreated(tripId: string) {
  ls()?.setItem(CREATED_PREFIX + tripId, "1");
}

export function isCreator(tripId: string): boolean {
  return ls()?.getItem(CREATED_PREFIX + tripId) === "1";
}

export function forgetCreated(tripId: string) {
  ls()?.removeItem(CREATED_PREFIX + tripId);
}

/** A última chave Pix que você usou, para não digitar de novo em cada viagem. */
export function rememberedPix(): { key: string; type: string } | null {
  try {
    const raw = ls()?.getItem(PIX_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function rememberPix(key: string, type: string) {
  try {
    if (key) ls()?.setItem(PIX_KEY, JSON.stringify({ key, type }));
  } catch {}
}
