"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  CheckCircle2,
  CircleDashed,
  KeyRound,
  LockOpen,
  Pencil,
  PartyPopper,
  Plus,
  Settings,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Avatar } from "@/components/avatar";
import { PageShell } from "@/components/page-shell";
import { Loading, RoadArt, TripNotFound } from "@/components/states";
import { Card } from "@/components/ui/card";
import { personIndex, useTrip } from "@/hooks/use-trip";
import { formatBRL } from "@/lib/money";
import { store } from "@/lib/store";
import type { LogEntry, Trip } from "@/lib/types";

const ICONS: Record<string, [LucideIcon, string]> = {
  gasto_novo: [Plus, "#DCEBE2"],
  gasto_editado: [Pencil, "#FDF0D3"],
  gasto_apagado: [Trash2, "#FBE4DA"],
  pix_pago: [CheckCircle2, "#DCEBE2"],
  pix_desmarcado: [CircleDashed, "#EFE7D8"],
  pix_cadastrado: [KeyRound, "#E3F2F7"],
  pix_trocado: [KeyRound, "#FBE4DA"],
  reaberta: [LockOpen, "#FDF0D3"],
  fechada: [PartyPopper, "#DCEBE2"],
  pessoa_nova: [UserPlus, "#ECEAF9"],
  pessoa_renomeada: [Users, "#ECEAF9"],
  pessoa_saiu: [UserMinus, "#FBE4E8"],
  entrou: [UserPlus, "#E3F2F7"],
  nome_liberado: [LockOpen, "#EFE7D8"],
  viagem_editada: [Settings, "#EFE7D8"],
};

const str = (v: unknown) => (typeof v === "string" ? v : "");
const cents = (v: unknown) => (typeof v === "number" ? formatBRL(v) : "");

/** Frase do histórico, do jeito que a gente fala */
function sentence(e: LogEntry, trip: Trip): string {
  const name = (id?: unknown) => trip.people.find((p) => p.id === id)?.name ?? "alguém";
  const d = e.detail ?? {};
  const who = e.who ? name(e.who) : "Alguém";
  switch (e.action) {
    case "gasto_novo":
      return `${who} lançou "${str(d.description)}" de ${cents(d.amountCents)}`;
    case "gasto_editado": {
      const parts: string[] = [];
      if (d.oldAmountCents !== d.amountCents) parts.push(`o valor de ${cents(d.oldAmountCents)} para ${cents(d.amountCents)}`);
      if (d.oldDescription !== d.description) parts.push(`o nome para "${str(d.description)}"`);
      if (d.payerChanged) parts.push("quem pagou");
      if (d.splitChanged) parts.push("a divisão");
      return `${who} mudou ${parts.join(", ") || "um detalhe"} em "${str(d.description)}"`;
    }
    case "gasto_apagado":
      return `${who} apagou "${str(d.description)}" de ${cents(d.amountCents)}`;
    case "pix_pago":
      return `${name(d.from)} pagou ${name(d.to)} (marcado por ${who.toLowerCase() === "alguém" ? "quem criou" : who})`;
    case "pix_desmarcado":
      return `${who} desmarcou o Pix de ${name(d.from)} para ${name(d.to)}`;
    case "pix_cadastrado":
      return `${who} cadastrou a chave Pix`;
    case "pix_trocado":
      return `${who} trocou a chave Pix`;
    case "reaberta":
      return `${who} reabriu a conta`;
    case "fechada":
      return `${who} fechou a conta`;
    case "pessoa_nova":
      return `${who} colocou ${str(d.name)} na viagem`;
    case "pessoa_renomeada":
      return `${who} mudou o nome de ${str(d.oldName)} para ${str(d.name)}`;
    case "pessoa_saiu":
      return `${who} tirou ${str(d.name)} da viagem`;
    case "entrou":
      return `${who} entrou na viagem`;
    case "nome_liberado":
      return `Quem criou liberou o nome de ${str(d.name)}`;
    case "viagem_editada":
      return d.oldName !== d.name ? `${who} mudou o nome da viagem para "${str(d.name)}"` : `${who} mudou os dados da viagem`;
    default:
      return `${who} fez uma mudança`;
  }
}

function when(iso: string) {
  const d = new Date(iso);
  return `${d.toLocaleDateString("pt-BR", { day: "numeric", month: "short" }).replace(".", "")}, ${d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;
}

export default function TripHistory() {
  const { id } = useParams<{ id: string }>();
  const { loading, trip } = useTrip(id);
  const [log, setLog] = useState<LogEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const version = trip?.updatedAt;

  useEffect(() => {
    store.getLog(id).then(setLog, (e) => setError(e instanceof Error ? e.message : "Não deu para carregar"));
  }, [id, version]);

  if (loading) return <Loading />;
  if (!trip) return <TripNotFound />;

  return (
    <PageShell back={`/v/${trip.id}`} title="Histórico">
      <p className="text-muted">Tudo o que mudou na viagem, do mais novo para o mais antigo.</p>
      {error && <p className="text-sm font-semibold text-danger">{error}</p>}
      {log === null && !error && <div className="skeleton h-40 w-full" />}
      {log?.length === 0 && (
        <Card className="flex flex-col items-center gap-2 py-6 text-center">
          <RoadArt className="w-40" />
          <p className="font-semibold">Nada por aqui ainda.</p>
          <p className="text-sm text-muted">As próximas mudanças vão aparecer aqui.</p>
        </Card>
      )}
      {log && log.length > 0 && (
        <ol className="relative flex flex-col gap-3 border-l-2 border-dashed border-line pl-5">
          {log.map((e, i) => {
            const [Icon, bg] = ICONS[e.action] ?? [Pencil, "#EFE7D8"];
            const person = e.who ? trip.people.find((p) => p.id === e.who) : undefined;
            return (
              <li key={i} className="rise relative" style={{ animationDelay: `${Math.min(i, 10) * 40}ms` }}>
                <span
                  className="absolute top-3 -left-[37px] inline-flex size-8 items-center justify-center rounded-full ring-4 ring-background"
                  style={{ background: bg }}
                  aria-hidden
                >
                  <Icon className="size-4" />
                </span>
                <Card className="flex items-start gap-3 p-3">
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-sm">{sentence(e, trip)}</span>
                    <span className="text-xs text-muted">{when(e.at)}</span>
                  </span>
                  {person && <Avatar name={person.name} index={personIndex(trip, person.id)} size="sm" />}
                </Card>
              </li>
            );
          })}
        </ol>
      )}
    </PageShell>
  );
}
