"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { CircleCheck, MessageCircle } from "lucide-react";
import { PageShell } from "@/components/page-shell";
import { Loading, TripNotFound } from "@/components/states";
import { TransferCard } from "@/components/transfer-card";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { useToast } from "@/components/ui/toast";
import { personIndex, useTrip } from "@/hooks/use-trip";
import { settle, transferKey } from "@/lib/settle";
import { closeTrip, setPaid } from "@/lib/store";
import { confetti } from "@/lib/confetti";
import { formatBRL } from "@/lib/money";
import { reminderText, tripUrl, whatsappUrl } from "@/lib/share";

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
  const myPays = meId ? transfers.filter((t) => t.fromId === meId) : [];
  const myReceives = meId ? transfers.filter((t) => t.toId === meId) : [];
  const others = transfers.filter((t) => !meId || (t.fromId !== meId && t.toId !== meId));
  const tripNow = trip;
  const nameOf = (pid: string) => trip.people.find((p) => p.id === pid)?.name ?? "?";
  const pending = transfers
    .filter((t) => !trip.paid[transferKey(t)])
    .map((t) => ({ from: nameOf(t.fromId), to: nameOf(t.toId), cents: t.amountCents }));

  // eslint-disable-next-line react/display-name -- função que monta cada cartão, não um componente
  const card = (mode: "pay" | "receive" | "other") => (t: (typeof transfers)[number]) => {
    const key = transferKey(t);
    const from = tripNow.people.find((p) => p.id === t.fromId)!;
    const to = tripNow.people.find((p) => p.id === t.toId)!;
    return (
      <TransferCard
        key={key}
        tripId={tripNow.id}
        transfer={t}
        from={from}
        to={to}
        fromIndex={personIndex(tripNow, from.id)}
        toIndex={personIndex(tripNow, to.id)}
        paid={!!tripNow.paid[key]}
        mode={mode}
        onTogglePaid={() => {
          const nowPaid = !tripNow.paid[key];
          if (nowPaid) confetti(paidCount + 1 === n ? 140 : 45);
          setPaid(tripNow.id, key, nowPaid).catch(fail);
        }}
      />
    );
  };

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
            <p className="font-display text-2xl font-extrabold">
              {allPaid ? "Todo mundo quite! 🎉" : `${n} Pix e todo mundo fica quite`}
            </p>
            <div className="flex flex-col gap-2">
              <div className="flex gap-1.5" role="img" aria-label={`${paidCount} de ${n} Pix pagos`}>
                {transfers.map((t) => (
                  <span
                    key={transferKey(t)}
                    className={cn(
                      "h-3 flex-1 rounded-full transition-colors duration-500",
                      trip.paid[transferKey(t)] ? "bg-gradient-to-r from-brand to-[#3aa38a]" : "bg-line",
                    )}
                  />
                ))}
              </div>
              <p className="text-sm font-semibold text-muted">
                {paidCount} de {n} {paidCount === 1 ? "pago" : "pagos"}
              </p>
            </div>
          </section>

          {!meId && (
            <Card className="flex flex-col gap-3 text-center">
              <p className="font-semibold">Diga quem é você para ver o seu Pix.</p>
              <Button asChild>
                <Link href={`/v/${trip.id}/quem-e-voce`}>Escolher meu nome</Link>
              </Button>
            </Card>
          )}

          {meId && myPays.length === 0 && myReceives.length === 0 && (
            <Card className="flex flex-col items-center gap-2 py-6 text-center">
              <CircleCheck className="size-8 text-brand" aria-hidden />
              <p className="font-semibold">Você não deve nada e não tem nada para receber.</p>
            </Card>
          )}

          {myPays.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="font-display text-lg font-bold">Você paga</h2>
              {myPays.map(card("pay"))}
            </section>
          )}

          {myReceives.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="font-display text-lg font-bold">Você recebe</h2>
              {myReceives.map(card("receive"))}
            </section>
          )}

          {others.length > 0 && (
            <section className="flex flex-col gap-1">
              <h2 className="font-display text-lg font-bold">{meId ? "Entre os outros" : "Quem paga quem"}</h2>
              <Card className="flex flex-col divide-y divide-line py-1">{others.map(card("other"))}</Card>
            </section>
          )}

          {!allPaid && (
            <Button asChild variant="outline" block>
              <a href={whatsappUrl(reminderText(trip.name, pending, tripUrl(trip.id), formatBRL))} target="_blank" rel="noopener noreferrer">
                <MessageCircle aria-hidden /> Lembrar o grupo no WhatsApp
              </a>
            </Button>
          )}

          <p className="text-center text-sm text-muted">
            O Pix vai direto para a chave de cada um. O dinheiro nunca passa pelo app.
          </p>
        </>
      )}
    </PageShell>
  );
}
