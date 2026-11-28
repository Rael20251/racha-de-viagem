import Link from "next/link";
import { SearchX } from "lucide-react";
import { Button } from "./ui/button";
import { PageShell } from "./page-shell";

export function Loading() {
  return (
    <PageShell>
      <div className="flex flex-1 items-center justify-center text-muted" role="status">
        Carregando...
      </div>
    </PageShell>
  );
}

export function TripNotFound() {
  return (
    <PageShell back="/">
      <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
        <SearchX className="size-10 text-muted" aria-hidden />
        <h1 className="font-display text-xl font-bold">Não achamos essa viagem</h1>
        <p className="max-w-xs text-muted">
          Nesta versão, a viagem fica guardada só no aparelho de quem criou.
        </p>
        <Button asChild>
          <Link href="/">Voltar ao início</Link>
        </Button>
      </div>
    </PageShell>
  );
}
