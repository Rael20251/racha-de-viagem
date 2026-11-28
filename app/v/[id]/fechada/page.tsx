"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { confetti } from "@/lib/confetti";
import { CountUp } from "@/components/count-up";
import { TripScene, tripTheme } from "@/components/trip-theme";
import { ImageDown, MessageCircle, PartyPopper } from "lucide-react";
import { shareCard } from "@/lib/share-card";
import { useToast } from "@/components/ui/toast";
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
  const toast = useToast();
  const [making, setMaking] = useState(false);
  const ready = !loading && !!trip;
  useEffect(() => {
    if (ready) confetti(150);
  }, [ready]);

  if (loading) return <Loading />;
  if (!trip) return <TripNotFound />;

  const total = totalSpent(trip);
  const n = settle(trip).length;
  const message = `Conta fechada! "${trip.name}" deu ${formatBRL(total)} no total e ${n} Pix depois todo mundo ficou quite. Veja: ${tripUrl(trip.id)}`;

  return (
    <PageShell
      footer={
        <>
          <Button
            block
            variant="coral"
            disabled={making}
            onClick={async () => {
              setMaking(true);
              try {
                const r = await shareCard(trip);
                if (r === "downloaded") toast("Imagem salva! Agora é só postar");
              } catch {
                toast("Não deu para criar a imagem");
              } finally {
                setMaking(false);
              }
            }}
          >
            <ImageDown aria-hidden /> {making ? "Criando a imagem..." : "Compartilhar o cartão da viagem"}
          </Button>
          <Button asChild variant="outline" block>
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
        <Card
          className="ticket relative flex flex-col items-center gap-4 overflow-hidden border-transparent px-6 py-10 text-center text-white"
          style={{ background: tripTheme(trip.kind).bg, ["--ticket-cut" as string]: "50%" }}
        >
          <TripScene kind={trip.kind} className="pointer-events-none absolute -top-2 -right-6 w-52 opacity-80" />
          <span className="pop relative inline-flex size-16 items-center justify-center rounded-full bg-white/15">
            <PartyPopper className="size-8" aria-hidden />
          </span>
          <h1 className="relative font-display text-3xl font-extrabold">Conta fechada!</h1>
          <p className="text-white/90">{trip.name}</p>
          <CountUp cents={total} className="font-display text-5xl font-bold tracking-tight" />
          <p className="text-white/90">
            {n} Pix e todo mundo ficou quite
          </p>
          <div className="flex -space-x-2">
            {trip.people.map((p, i) => (
              <Avatar key={p.id} name={p.name} index={i} className="ring-2 ring-white/30" />
            ))}
          </div>
        </Card>
      </div>
    </PageShell>
  );
}
