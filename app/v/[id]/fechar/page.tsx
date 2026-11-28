"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { CircleCheck } from "lucide-react";
import { PageShell } from "@/components/page-shell";
import { Loading, TripNotFound } from "@/components/states";
import { TransferCard } from "@/components/transfer-card";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/components/ui/toast";
import { personIndex, useTrip } from "@/hooks/use-trip";
import { settle, transferKey } from "@/lib/settle";
import { closeTrip, setPaid } from "@/lib/store";

export default function CloseBill() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { loading, trip, meId } = useTrip(id);
  const toast = useToast();
  const fail = (err: unknown) => toast(err instanceof Error ? err.message : "Não deu. Tente de novo");

  if (loading) return <Loading />;
  if (!trip) return <TripNotFound />;

  const transfers = settle(trip);
  const paidCount = transfers.filter((t) => trip.paid[transferKey(t)]).length;
  const allPaid = paidCount === transfers.length;
  const n = transfers.length;

  async function finish() {
    if (!trip) return;
    try {
      await closeTrip(trip.id);
      router.push(`/v/${trip.id}/fechada`);
    } catch (err) {
      fail(err);
    }
  }

  return (
    <PageShell
      back={`/v/${trip.id}`}
      title="Fechar a conta"
      footer={
        n === 0 ? (
          <Button block asChild>
            <Link href={`/v/${trip.id}`}>Voltar para a viagem</Link>
          </Button>
        ) : (
          <Button block onClick={finish} disabled={!allPaid}>
            {allPaid ? "Conta fechada!" : `${n - paidCount === 1 ? "Falta" : "Faltam"} ${n - paidCount} Pix`}
          </Button>
        )
      }
    >
      {n === 0 ? (
        <Card className="flex flex-col items-center gap-2 py-8 text-center">
          <CircleCheck className="size-10 text-brand" aria-hidden />
          <h2 className="font-display text-lg font-bold">Ninguém deve nada</h2>
          <p className="text-muted">Todo mundo já está quite.</p>
        </Card>
      ) : (
        <>
          <section className="flex flex-col gap-3">
            <p className="font-display text-2xl font-bold">
              {n} Pix e todo mundo fica quite
            </p>
            <div className="flex flex-col gap-2">
              <Progress value={(paidCount / n) * 100} aria-label="Pix pagos" />
              <p className="text-sm font-semibold text-muted">
                {paidCount} de {n} {paidCount === 1 ? "pago" : "pagos"}
              </p>
            </div>
          </section>

          {transfers.map((t) => {
            const key = transferKey(t);
            const from = trip.people.find((p) => p.id === t.fromId)!;
            const to = trip.people.find((p) => p.id === t.toId)!;
            return (
              <TransferCard
                key={key}
                tripId={trip.id}
                transfer={t}
                from={from}
                to={to}
                fromIndex={personIndex(trip, from.id)}
                toIndex={personIndex(trip, to.id)}
                paid={!!trip.paid[key]}
                isMe={meId === to.id}
                onTogglePaid={() => setPaid(trip.id, key, !trip.paid[key]).catch(fail)}
              />
            );
          })}

          <p className="text-center text-sm text-muted">
            O Pix vai direto para a chave de cada um. O dinheiro nunca passa pelo app.
          </p>
        </>
      )}
    </PageShell>
  );
}
