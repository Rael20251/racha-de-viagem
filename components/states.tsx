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
          Confira se o link está completo. Se a viagem foi criada antes da atualização, peça para quem criou abrir o app uma vez.
        </p>
        <Button asChild>
          <Link href="/">Voltar ao início</Link>
        </Button>
      </div>
    </PageShell>
  );
}
