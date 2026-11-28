"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Camera, ChevronRight, CloudOff, History, Plus, Settings, UserPlus } from "lucide-react";
import { LockBanner } from "@/components/lock-banner";
import { isLocked } from "@/lib/trip-ops";
import { Amount } from "@/components/amount";
import { Avatar } from "@/components/avatar";
import { ExpenseIcon } from "@/components/expense-icon";
import { CountUp } from "@/components/count-up";
import { BalanceChart } from "@/components/balance-chart";
import { TripScene, tripTheme } from "@/components/trip-theme";
import { kindMeta } from "@/components/kind";
import { PageShell } from "@/components/page-shell";
import { Loading, RoadArt, TripNotFound } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { personIndex, personName, useTrip } from "@/hooks/use-trip";
import { formatBRL } from "@/lib/money";
import { formatMoney } from "@/lib/currency";
import { balances, totalSpent } from "@/lib/settle";
import { expenseShares } from "@/lib/split";
import type { Expense } from "@/lib/types";
import { cn } from "@/lib/utils";

function formatDate(iso: string) {
  return new Date(iso + "T12:00:00").toLocaleDateString("pt-BR", { day: "numeric", month: "short" }).replace(".", "");
}

function dayLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Hoje";
  if (d.toDateString() === yesterday.toDateString()) return "Ontem";
  return d.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "short" }).replace(".", "");
}

/** Gastos do mais novo para o mais antigo, agrupados por dia */
function byDay(expenses: Expense[]) {
  const groups: { label: string; items: Expense[] }[] = [];
  for (const e of [...expenses].reverse()) {
    const label = dayLabel(e.createdAt);
    const last = groups[groups.length - 1];
    if (last?.label === label) last.items.push(e);
    else groups.push({ label, items: [e] });
  }
  return groups;
}

export default function TripPanel() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { loading, trip, meId } = useTrip(id);

  // quem abre o link pela primeira vez escolhe o próprio nome
  useEffect(() => {
    if (!loading && trip && !meId) router.replace(`/v/${trip.id}/quem-e-voce`);
  }, [loading, trip, meId, router]);

  if (loading || (trip && !meId)) return <Loading />;
  if (!trip) return <TripNotFound />;

  const total = totalSpent(trip);
  const bal = balances(trip);
  const { Icon } = kindMeta(trip.kind);
  const theme = tripTheme(trip.kind);
  const me = trip.people.find((p) => p.id === meId);
  const meIdx = personIndex(trip, meId!);
  const myBalance = bal[meId!] ?? 0;
  const order = trip.people.map((p) => p.id);
  const empty = trip.expenses.length === 0;
  const locked = isLocked(trip);

  return (
    <PageShell
      back="/"
      actions={
        <>
          <Link
            href={`/v/${trip.id}/convite`}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-bold text-brand hover:bg-brand-soft"
          >
            <UserPlus className="size-4" aria-hidden /> Convidar
          </Link>
          <Link
            href={`/v/${trip.id}/historico`}
            aria-label="Histórico de mudanças"
            className="inline-flex size-11 items-center justify-center rounded-full text-ink hover:bg-brand-soft"
          >
            <History className="size-5" aria-hidden />
          </Link>
          <Link
            href={`/v/${trip.id}/ajustes`}
            aria-label="Ajustes da viagem"
            className="inline-flex size-11 items-center justify-center rounded-full text-ink hover:bg-brand-soft"
          >
            <Settings className="size-5" aria-hidden />
          </Link>
        </>
      }
      footer={
        <div className="flex gap-2">
          {!empty && !locked && (
            <Button asChild variant="outline" className="flex-1">
              <Link href={`/v/${trip.id}/fechar`}>{trip.closedAt ? "Ver o acerto" : "Fechar a conta"}</Link>
            </Button>
          )}
          {locked ? (
            <Button asChild variant="coral" className="flex-[1.4]">
              <Link href={`/v/${trip.id}/fechar`}>{trip.closedAt ? "Ver o acerto" : "Continuar o acerto"}</Link>
            </Button>
          ) : (
            <Button asChild variant="coral" className="flex-[1.4]">
              <Link href={`/v/${trip.id}/gasto/novo`}>
                <Plus aria-hidden /> Novo gasto
              </Link>
            </Button>
          )}
        </div>
      }
    >
      {/* Cartão de embarque da viagem */}
      <section
        className="ticket relative overflow-hidden rounded-[var(--radius-card)] text-white"
        style={{ ["--ticket-cut" as string]: "64%", background: theme.bg }}
      >
        <TripScene kind={trip.kind} className="pointer-events-none absolute -top-2 -right-4 w-48 opacity-90" />
        <div className="relative flex flex-col gap-3 px-5 pt-5 pb-4">
          <span className="flex items-center gap-1.5 text-xs font-bold tracking-[0.14em] text-white/70 uppercase">
            <Icon className="size-3.5" aria-hidden /> Racha da Viagem
          </span>
          <h1 className="font-display text-[28px] leading-tight font-extrabold">{trip.name}</h1>
          {(trip.startDate || trip.endDate) && (
            <div className="flex items-center gap-3 text-sm">
              {trip.startDate && (
                <span className="flex flex-col">
                  <span className="text-[11px] font-bold tracking-widest text-white/60 uppercase">Ida</span>
                  <span className="font-semibold">{formatDate(trip.startDate)}</span>
                </span>
              )}
              {trip.startDate && trip.endDate && <span className="h-px flex-1 border-t-2 border-dotted border-white/40" />}
              {trip.endDate && (
                <span className="flex flex-col text-right">
                  <span className="text-[11px] font-bold tracking-widest text-white/60 uppercase">Volta</span>
                  <span className="font-semibold">{formatDate(trip.endDate)}</span>
                </span>
              )}
            </div>
          )}
          <div className="flex -space-x-2">
            {trip.people.slice(0, 8).map((p, i) => (
              <Avatar key={p.id} name={p.name} index={i} size="sm" className="ring-2" style={{ ["--tw-ring-color" as string]: theme.ring }} />
            ))}
            {trip.people.length > 8 && (
              <span className="inline-flex size-8 items-center justify-center rounded-full bg-white/15 text-xs font-bold">
                +{trip.people.length - 8}
              </span>
            )}
          </div>
        </div>
        <div className="perforation mx-4 text-white" />
        <div className="grid grid-cols-2 gap-3 px-5 pt-4 pb-5">
          <div className="flex flex-col">
            <span className="text-xs font-bold tracking-widest text-white/60 uppercase">Total gasto</span>
            <CountUp cents={total} className="font-display text-[26px] font-bold whitespace-nowrap tracking-tight" />
          </div>
          <div className="flex flex-col">
            <span className="text-xs font-bold tracking-widest text-white/60 uppercase">Seu saldo</span>
            <span
              className={cn("font-display text-[26px] font-bold whitespace-nowrap tracking-tight", myBalance < 0 && "text-[#ffc2b3]")}
              style={myBalance > 0 ? { color: theme.accent } : undefined}
            >
              {myBalance === 0 ? "quite ✓" : <CountUp cents={Math.abs(myBalance)} />}
            </span>
            {myBalance !== 0 && (
              <span className="text-xs font-semibold text-white/75">{myBalance > 0 ? "para receber" : "para pagar"}</span>
            )}
          </div>
        </div>
      </section>

      {me && (
        <Link
          href={`/v/${trip.id}/quem-e-voce`}
          className="-mt-1 inline-flex min-h-11 items-center gap-2 self-start rounded-full pr-3 text-sm text-muted hover:text-ink"
        >
          <Avatar name={me.name} index={meIdx} size="sm" />
          Você é <span className="font-semibold text-ink">{me.name}</span>
          <span className="underline">trocar</span>
        </Link>
      )}

      {locked && <LockBanner tripId={trip.id} closed={!!trip.closedAt} />}

      {empty ? (
        <Card className="flex flex-col items-center gap-2 py-7 text-center">
          <RoadArt className="w-44" />
          <h2 className="font-display text-xl font-extrabold">A estrada está livre</h2>
          <p className="max-w-xs text-muted">Pagou a casa, o mercado ou a gasolina? Lança o primeiro gasto e o app faz a conta.</p>
          <Button asChild variant="coral" className="mt-2">
            <Link href={`/v/${trip.id}/gasto/novo`}>
              <Plus aria-hidden /> Lançar o primeiro gasto
            </Link>
          </Button>
        </Card>
      ) : (
        <>
          <section className="flex flex-col gap-2" aria-labelledby="saldos">
            <h2 id="saldos" className="font-display text-lg font-extrabold">
              Quem deve, quem recebe
            </h2>
            <BalanceChart trip={trip} balances={bal} meId={meId!} />
          </section>

          <section className="flex flex-col gap-2" aria-labelledby="gastos">
            <h2 id="gastos" className="font-display text-lg font-extrabold">
              Gastos
            </h2>
            {byDay(trip.expenses).map((g) => (
              <div key={g.label} className="flex flex-col gap-2">
                <span className="pt-1 text-xs font-bold tracking-widest text-muted uppercase">{g.label}</span>
                {g.items.map((e, i) => {
                  const mine = expenseShares(e, order)[meId!] ?? 0;
                  return (
                    <Link key={e.id} href={`/v/${trip.id}/gasto/${e.id}`} className="rise block" style={{ animationDelay: `${Math.min(i, 8) * 45}ms` }}>
                      <Card className="flex items-center gap-3 p-3 transition-colors hover:border-brand">
                        <ExpenseIcon description={e.description} />
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="flex items-center gap-1.5 truncate font-semibold">
                            {e.description}
                            {e.receipt && <Camera className="size-4 shrink-0 text-muted" aria-label="com foto da nota" />}
                            {e.pending && <CloudOff className="size-4 shrink-0 text-[#6E4A00]" aria-label="esperando internet" />}
                          </span>
                          <span className="truncate text-sm text-muted">
                            {e.payerId === meId ? "Você" : personName(trip, e.payerId)} pagou
                            {e.currency && e.originalCents ? ` · ${formatMoney(e.originalCents, e.currency)}` : ""}
                            {e.createdBy && e.createdBy !== e.payerId ? ` · lançado por ${personName(trip, e.createdBy)}` : ""}
                          </span>
                        </span>
                        <span className="flex flex-col items-end">
                          <Amount cents={e.amountCents} size="sm" />
                          <span className="text-xs text-muted">{mine > 0 ? `sua parte ${formatBRL(mine)}` : "fora"}</span>
                        </span>
                        <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
                      </Card>
                    </Link>
                  );
                })}
              </div>
            ))}
          </section>
        </>
      )}
    </PageShell>
  );
}
