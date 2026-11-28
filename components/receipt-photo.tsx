"use client";

import { useRef, useState } from "react";
import { Camera, X } from "lucide-react";
import { Button } from "./ui/button";
import { compressImage } from "@/lib/image";

/** "Foto da nota": abre a câmera e anexa a imagem. A leitura com IA vem na Fase 3. */
export function ReceiptPhoto({ value, onChange }: { value?: string; onChange: (v?: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  return (
    <div className="flex flex-col gap-2">
      <input
        ref={input}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          setBusy(true);
          try {
            onChange(await compressImage(file));
          } finally {
            setBusy(false);
          }
        }}
      />
      {value ? (
        <div className="relative w-fit">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={value} alt="Foto da nota" className="max-h-48 rounded-[var(--radius-btn)] border border-line" />
          <Button
            type="button"
            size="icon"
            variant="outline"
            aria-label="Tirar a foto"
            className="absolute -top-3 -right-3 rounded-full"
            onClick={() => onChange(undefined)}
          >
            <X />
          </Button>
        </div>
      ) : (
        <Button type="button" variant="outline" onClick={() => input.current?.click()} disabled={busy}>
          <Camera aria-hidden /> {busy ? "Anexando..." : "Foto da nota"}
        </Button>
      )}
    </div>
  );
}
