"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Copy, MessageCircle } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { PageShell } from "@/components/page-shell";
import { Loading, TripNotFound } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { useTrip } from "@/hooks/use-trip";
import { copyText, tripUrl, whatsappUrl } from "@/lib/share";
import { isCloud } from "@/lib/store";

export default function Invite() {
  const { id } = useParams<{ id: string }>();
  const { loading, trip, meId } = useTrip(id);
  const toast = useToast();

  if (loading) return <Loading />;
  if (!trip) return <TripNotFound />;

  const link = tripUrl(trip.id);
  const message = `Bora dividir os gastos de "${trip.name}"? Lança o que você pagou aqui: ${link}`;
  const next = meId ? `/v/${trip.id}` : `/v/${trip.id}/quem-e-voce`;

  return (
    <PageShell
      back={`/v/${trip.id}`}
      title="Chame a galera"
      footer={
        <>
          <Button asChild block>
            <a href={whatsappUrl(message)} target="_blank" rel="noopener noreferrer">
              <MessageCircle aria-hidden /> Mandar no WhatsApp
            </a>
          </Button>
          <Button variant="ghost" block asChild>
            <Link href={next}>{meId ? "Voltar para a viagem" : "Continuar"}</Link>
          </Button>
        </>
      }
    >
      <p className="text-muted">Manda o link no grupo. Quem abrir escolhe o próprio nome e já pode lançar gastos.</p>

      <Card className="flex flex-col gap-3">
        <span className="text-sm font-semibold text-muted">Link da viagem</span>
        <p className="font-display text-lg font-bold break-all">{link}</p>
        <Button
          variant="outline"
          onClick={async () => toast((await copyText(link)) ? "Link copiado" : "Não deu para copiar")}
        >
          <Copy aria-hidden /> Copiar link
        </Button>
      </Card>

      <Card className="flex flex-col gap-3">
        <span className="text-sm font-semibold text-muted">{trip.people.length} pessoas na viagem</span>
        <ul className="flex flex-wrap gap-3">
          {trip.people.map((p, i) => (
            <li key={p.id} className="flex items-center gap-2">
              <Avatar name={p.name} index={i} size="sm" />
              <span>{p.name}</span>
            </li>
          ))}
        </ul>
      </Card>

      {!isCloud && (
        <p className="text-sm text-muted">
          Por enquanto a viagem fica salva só neste aparelho. Em breve ela vai aparecer no celular de todo mundo.
        </p>
      )}
    </PageShell>
  );
}
