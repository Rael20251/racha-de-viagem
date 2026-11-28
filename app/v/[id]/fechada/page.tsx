"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { MessageCircle, PartyPopper } from "lucide-react";
import { Amount } from "@/components/amount";
import { Avatar } from "@/components/avatar";
import { PageShell } from "@/components/page-shell";
import { Loading, TripNotFound } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useTrip } from "@/hooks/use-trip";
import { formatBRL } from "@/lib/money";
import { settle, totalSpent } from "@/lib/settle";
import { tripUrl, whatsappUrl } from "@/lib/share";

export default function Closed() {
  const { id } = useParams<{ id: string }>();
  const { loading, trip } = useTrip(id);

  if (loading) return <Loading />;
  if (!trip) return <TripNotFound />;

  const total = totalSpent(trip);
  const n = settle(trip).length;
  const message = `Conta fechada! "${trip.name}" deu ${formatBRL(total)} no total e ${n} Pix depois todo mundo ficou quite. Veja: ${tripUrl(trip.id)}`;

  return (
    <PageShell
      footer={
        <>
          <Button asChild block>
            <a href={whatsappUrl(message)} target="_blank" rel="noopener noreferrer">
              <MessageCircle aria-hidden /> Compartilhar no WhatsApp
            </a>
          </Button>
          <Button asChild variant="ghost" block>
            <Link href={`/v/${trip.id}`}>Ver a viagem</Link>
          </Button>
        </>
      }
    >
      <div className="flex flex-1 flex-col justify-center pt-10">
        <Card className="flex flex-col items-center gap-4 border-transparent bg-brand px-6 py-10 text-center text-white">
          <span className="inline-flex size-16 items-center justify-center rounded-full bg-white/15">
            <PartyPopper className="size-8" aria-hidden />
          </span>
          <h1 className="font-display text-2xl font-bold">Conta fechada!</h1>
          <p className="text-white/90">{trip.name}</p>
          <Amount cents={total} size="xl" />
          <p className="text-white/90">
            {n} Pix e todo mundo ficou quite
          </p>
          <div className="flex -space-x-2">
            {trip.people.map((p, i) => (
              <Avatar key={p.id} name={p.name} index={i} className="ring-2 ring-brand" />
            ))}
          </div>
        </Card>
      </div>
    </PageShell>
  );
}
