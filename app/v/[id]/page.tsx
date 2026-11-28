"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Camera, ChevronRight, Plus, Receipt, Settings, UserPlus } from "lucide-react";
import { Amount } from "@/components/amount";
import { Avatar } from "@/components/avatar";
import { kindMeta } from "@/components/kind";
import { PageShell } from "@/components/page-shell";
import { Loading, TripNotFound } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { personIndex, personName, useTrip } from "@/hooks/use-trip";
import { formatBRL } from "@/lib/money";
import { formatMoney } from "@/lib/currency";
import { balances, totalSpent } from "@/lib/settle";
import { cn } from "@/lib/utils";

function formatDate(iso: string) {
  return new Date(iso + "T12:00:00").toLocaleDateString("pt-BR", { day: "numeric", month: "short" });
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
  const { Icon, label } = kindMeta(trip.kind);
  const me = trip.people.find((p) => p.id === meId);
  const meIdx = personIndex(trip, meId!);
  const dates =
    trip.startDate && trip.endDate
      ? `${formatDate(trip.startDate)} a ${formatDate(trip.endDate)}`
      : trip.startDate
        ? formatDate(trip.startDate)
        : null;
  const empty = trip.expenses.length === 0;

  return (
    <PageShell
      back="/"
      footer={
        <>
          <Button asChild block>
            <Link href={`/v/${trip.id}/gasto/novo`}>
              <Plus aria-hidden /> Adicionar gasto
            </Link>
          </Button>
          {!empty && (
            <Button asChild block variant="outline">
              <Link href={`/v/${trip.id}/fechar`}>{trip.closedAt ? "Ver o acerto" : "Fechar a conta"}</Link>
            </Button>
          )}
        </>
      }
    >
      <section className="flex flex-col gap-1">
        <span className="flex items-center gap-1.5 text-sm font-semibold text-brand">
          <Icon className="size-4" aria-hidden /> {label}
          {dates && <span className="font-normal text-muted">· {dates}</span>}
        </span>
        <h1 className="font-display text-xl font-bold">{trip.name}</h1>
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
          {me && (
            <Link
              href={`/v/${trip.id}/quem-e-voce`}
              className="inline-flex min-h-11 items-center gap-2 rounded-full pr-2 hover:text-ink"
            >
              <Avatar name={me.name} index={meIdx} size="sm" />
              Você é {me.name} <span className="underline">trocar</span>
            </Link>
          )}
          <span className="ml-auto flex items-center gap-1">
            <Link href={`/v/${trip.id}/convite`} className="inline-flex min-h-11 items-center gap-1.5 px-2 font-semibold text-brand">
              <UserPlus className="size-4" aria-hidden /> Convidar
            </Link>
            <Link
              href={`/v/${trip.id}/ajustes`}
              aria-label="Ajustes da viagem"
              className="inline-flex size-11 items-center justify-center rounded-full text-ink hover:bg-brand-soft"
            >
              <Settings className="size-5" aria-hidden />
            </Link>
          </span>
        </div>
      </section>

      <Card className="flex flex-col gap-1 bg-brand-soft border-transparent">
        <span className="text-sm font-semibold text-brand">Total gasto</span>
        <Amount cents={total} size="xl" />
        <span className="text-sm text-muted">
          {trip.expenses.length} {trip.expenses.length === 1 ? "gasto" : "gastos"} · {trip.people.length} pessoas
        </span>
      </Card>

      {empty ? (
        <Card className="flex flex-col items-center gap-2 py-8 text-center">
          <Receipt className="size-10 text-muted" aria-hidden />
          <h2 className="font-display text-lg font-bold">Nenhum gasto ainda</h2>
          <p className="max-w-xs text-muted">Pagou a casa, o mercado ou a gasolina? Lança aqui e o app faz a conta.</p>
        </Card>
      ) : (
        <>
          <section className="flex flex-col gap-2" aria-labelledby="saldos">
            <h2 id="saldos" className="font-display text-lg font-bold">
              Saldos
            </h2>
            <Card className="flex flex-col divide-y divide-line p-0">
              {trip.people.map((p, i) => {
                const v = bal[p.id] ?? 0;
                return (
                  <div key={p.id} className="flex min-h-14 items-center gap-3 px-4 py-2">
                    <Avatar name={p.name} index={i} />
                    <span className="flex-1 font-semibold">
                      {p.name}
                      {p.id === meId && <span className="font-normal text-muted"> (você)</span>}
                    </span>
                    <span
                      className={cn(
                        "rounded-full px-3 py-1 text-sm font-semibold",
                        v > 0 && "bg-brand-soft text-brand",
                        v < 0 && "bg-owe-soft text-owe",
                        v === 0 && "text-muted",
                      )}
                    >
                      {v > 0 ? "recebe " : v < 0 ? "deve " : "quite"}
                      {v !== 0 && <span className="font-display font-bold">{formatBRL(Math.abs(v))}</span>}
                    </span>
                  </div>
                );
              })}
            </Card>
          </section>

          <section className="flex flex-col gap-2" aria-labelledby="gastos">
            <h2 id="gastos" className="font-display text-lg font-bold">
              Gastos
            </h2>
            <Card className="flex flex-col divide-y divide-line p-0">
              {[...trip.expenses].reverse().map((e) => {
                const count =
                  e.split.mode === "equal"
                    ? e.split.participants.length
                    : Object.values(e.split.mode === "exact" ? e.split.shares : e.split.percents).filter((v) => v > 0)
                        .length;
                return (
                  <Link
                    key={e.id}
                    href={`/v/${trip.id}/gasto/${e.id}`}
                    className="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-background"
                  >
                    <Avatar name={personName(trip, e.payerId)} index={personIndex(trip, e.payerId)} />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="flex items-center gap-1.5 truncate font-semibold">
                        {e.description}
                        {e.receipt && <Camera className="size-4 text-muted" aria-label="com foto da nota" />}
                      </span>
                      <span className="text-sm text-muted">
                        {personName(trip, e.payerId)} pagou · {count === trip.people.length ? "todos" : `${count} pessoas`}
                        {e.currency && e.originalCents ? ` · ${formatMoney(e.originalCents, e.currency)}` : ""}
                        {e.createdBy && e.createdBy !== e.payerId ? ` · lançado por ${personName(trip, e.createdBy)}` : ""}
                      </span>
                    </span>
                    <Amount cents={e.amountCents} size="sm" />
                    <ChevronRight className="size-5 text-muted" aria-hidden />
                  </Link>
                );
              })}
            </Card>
          </section>
        </>
      )}
    </PageShell>
  );
}
