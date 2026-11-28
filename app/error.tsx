"use client";

import { useEffect } from "react";
import { reportError } from "@/components/error-reporter";
import { PageShell } from "@/components/page-shell";
import { RoadArt } from "@/components/states";
import { Button } from "@/components/ui/button";

/** Quando uma tela quebra: mensagem amiga e o erro vai para nós. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    reportError(`tela: ${error.message}\n${error.stack ?? ""}${error.digest ? ` (${error.digest})` : ""}`);
  }, [error]);
  return (
    <PageShell back="/">
      <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
        <RoadArt className="w-48" />
        <h1 className="font-display text-2xl font-extrabold">Ops, um buraco na estrada</h1>
        <p className="max-w-xs text-muted">Algo deu errado nesta tela. Já fomos avisados. Tente de novo.</p>
        <Button onClick={reset}>Tentar de novo</Button>
      </div>
    </PageShell>
  );
}
