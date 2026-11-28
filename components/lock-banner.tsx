"use client";

import { useState } from "react";
import { Lock } from "lucide-react";
import { Button } from "./ui/button";
import { useToast } from "./ui/toast";
import { reopenTrip } from "@/lib/store";

/** Aviso de "conta no acerto": gastos travados, com botão para reabrir (dois toques). */
export function LockBanner({ tripId, closed }: { tripId: string; closed: boolean }) {
  const toast = useToast();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  async function reopen() {
    if (!confirm) {
      setConfirm(true);
      setTimeout(() => setConfirm(false), 4000);
      return;
    }
    setBusy(true);
    try {
      await reopenTrip(tripId);
      toast("Conta reaberta. Os gastos podem ser mudados de novo");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Não deu. Tente de novo");
    } finally {
      setBusy(false);
      setConfirm(false);
    }
  }

  return (
    <div className="rise flex flex-col gap-3 rounded-[var(--radius-card)] border border-sun bg-sun-soft p-4">
      <p className="flex items-start gap-2 text-sm">
        <Lock className="mt-0.5 size-4 shrink-0 text-[#6E4A00]" aria-hidden />
        <span>
          <span className="font-bold">{closed ? "Conta fechada." : "Acerto em andamento."}</span> Os gastos estão travados para
          ninguém mudar um valor no meio dos Pix.
        </span>
      </p>
      <Button size="sm" variant="outline" onClick={reopen} disabled={busy}>
        {confirm ? "Toque de novo: os \"pago\" voltam a zero" : "Reabrir a conta"}
      </Button>
    </div>
  );
}
