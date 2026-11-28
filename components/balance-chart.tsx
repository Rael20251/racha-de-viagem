import { Avatar } from "./avatar";
import { formatBRL } from "@/lib/money";
import type { Trip } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * Gráfico de saldos: barra verde para a direita = vai receber,
 * barra coral para a esquerda = vai pagar. O tamanho é proporcional ao maior saldo.
 */
export function BalanceChart({ trip, balances, meId }: { trip: Trip; balances: Record<string, number>; meId: string }) {
  const max = Math.max(1, ...trip.people.map((p) => Math.abs(balances[p.id] ?? 0)));
  return (
    <div className="flex flex-col gap-1 rounded-[var(--radius-card)] border border-line bg-card p-3">
      <div className="flex justify-between px-1 pb-1 text-[11px] font-bold tracking-widest text-muted uppercase">
        <span className="text-owe">← paga</span>
        <span className="text-brand">recebe →</span>
      </div>
      {trip.people.map((p, i) => {
        const v = balances[p.id] ?? 0;
        const w = `${(Math.abs(v) / max) * 100}%`;
        return (
          <div key={p.id} className="rise flex items-center gap-2 py-1" style={{ animationDelay: `${i * 50}ms` }}>
            <Avatar name={p.name} index={i} size="sm" />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <span className="truncate font-semibold">
                  {p.name}
                  {p.id === meId && <span className="font-normal text-muted"> (você)</span>}
                </span>
                <span className={cn("font-display font-bold whitespace-nowrap", v > 0 && "text-brand", v < 0 && "text-owe", v === 0 && "text-muted")}>
                  {v === 0 ? "quite ✓" : `${v > 0 ? "+" : "−"} ${formatBRL(Math.abs(v))}`}
                </span>
              </div>
              <div className="grid h-2.5 grid-cols-2 overflow-hidden rounded-full bg-background">
                <div className="flex justify-end">
                  {v < 0 && <div className="grow-left h-full rounded-l-full bg-gradient-to-l from-coral to-[#f08a6c]" style={{ width: w }} />}
                </div>
                <div className="flex border-l-2 border-card">
                  {v > 0 && <div className="grow-right h-full rounded-r-full bg-gradient-to-r from-brand to-[#3aa38a]" style={{ width: w }} />}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
