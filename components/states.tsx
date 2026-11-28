import Link from "next/link";
import { Button } from "./ui/button";
import { PageShell } from "./page-shell";

/** Carregando: o esqueleto da tela, para não piscar */
export function Loading() {
  return (
    <PageShell>
      <div className="flex flex-col gap-4 pt-4" role="status" aria-label="Carregando">
        <div className="skeleton h-5 w-32" />
        <div className="skeleton h-44 w-full rounded-[var(--radius-card)]" />
        <div className="skeleton h-5 w-24" />
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex items-center gap-3">
            <div className="skeleton size-11 rounded-2xl" />
            <div className="flex flex-1 flex-col gap-2">
              <div className="skeleton h-4 w-2/3" />
              <div className="skeleton h-3 w-1/3" />
            </div>
            <div className="skeleton h-5 w-16" />
          </div>
        ))}
      </div>
    </PageShell>
  );
}

/** Desenho leve: estrada com um alfinete no fim */
export function RoadArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 220 110" className={className} aria-hidden>
      <circle cx="176" cy="30" r="16" fill="var(--color-sun)" />
      <path d="M0 92 Q60 70 110 84 T220 72 V110 H0Z" fill="var(--color-brand-soft)" />
      <path
        d="M18 96 C60 60 110 104 150 66 S196 40 196 40"
        fill="none"
        stroke="var(--color-brand)"
        strokeWidth="3"
        strokeDasharray="2 9"
        strokeLinecap="round"
      />
      <circle cx="18" cy="96" r="6" fill="var(--color-brand)" />
      <path d="M196 22 a10 10 0 0 1 10 10 c0 8 -10 18 -10 18 s-10 -10 -10 -18 a10 10 0 0 1 10 -10z" fill="var(--color-coral)" />
      <circle cx="196" cy="32" r="3.5" fill="#fff" />
    </svg>
  );
}

export function TripNotFound() {
  return (
    <PageShell back="/">
      <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
        <RoadArt className="w-48" />
        <h1 className="font-display text-2xl font-extrabold">Essa viagem sumiu do mapa</h1>
        <p className="max-w-xs text-muted">
          Confira se o link está completo. Se a viagem foi apagada, peça um link novo para quem organizou.
        </p>
        <Button asChild>
          <Link href="/">Voltar ao início</Link>
        </Button>
      </div>
    </PageShell>
  );
}
