"use client";

import { useEffect, useState } from "react";

export interface ReceiptReading {
  description?: string;
  amountCents?: number;
  currency?: string;
}

let enabledCache: Promise<boolean> | null = null;

/** A leitura da nota por IA está ligada no servidor? (precisa da chave ANTHROPIC_API_KEY na Vercel) */
export function useAiEnabled() {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    enabledCache ??= fetch("/api/ler-nota")
      .then((r) => (r.ok ? r.json() : { enabled: false }))
      .then((d: { enabled?: boolean }) => !!d.enabled)
      .catch(() => false);
    enabledCache.then(setEnabled);
  }, []);
  return enabled;
}

/** Manda a foto da nota para a IA e devolve o que ela leu (ou null). */
export async function readReceipt(dataUrl: string): Promise<ReceiptReading | null> {
  try {
    const res = await fetch("/api/ler-nota", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image: dataUrl }),
    });
    if (!res.ok) return null;
    return (await res.json()) as ReceiptReading;
  } catch {
    return null;
  }
}
