"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { AlertTriangle, ArrowRight, Check, Copy, KeyRound, MessageCircle } from "lucide-react";
import Link from "next/link";
import { Amount } from "./amount";
import { Avatar } from "./avatar";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { useToast } from "./ui/toast";
import { buildPixCode } from "@/lib/pix";
import { copyText, whatsappUrl } from "@/lib/share";
import type { Person, Transfer } from "@/lib/types";
import { cn } from "@/lib/utils";

function formatWhen(iso: string) {
  const d = new Date(iso);
  return `${d.toLocaleDateString("pt-BR", { day: "numeric", month: "short" })} às ${d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;
}

export function TransferCard({
  tripId,
  transfer,
  from,
  to,
  fromIndex,
  toIndex,
  paid,
  mode,
  onTogglePaid,
}: {
  tripId: string;
  transfer: Transfer;
  from: Person;
  to: Person;
  fromIndex: number;
  toIndex: number;
  paid: boolean;
  /** pay: eu pago (mostra o Pix) · receive: eu recebo · other: entre outras pessoas (sem Pix) */
  mode: "pay" | "receive" | "other";
  onTogglePaid?: () => void;
}) {
  if (mode === "other") {
    return (
      <div className="flex items-center gap-2 py-2.5">
        <Avatar name={from.name} index={fromIndex} size="sm" />
        <ArrowRight className="size-4 text-muted" aria-hidden />
        <Avatar name={to.name} index={toIndex} size="sm" />
        <p className="ml-1 flex-1 text-sm">
          <span className="font-semibold">{from.name}</span> paga <span className="font-semibold">{to.name}</span>
        </p>
        <Amount cents={transfer.amountCents} size="sm" className={cn(paid && "text-muted line-through")} />
        {paid && <Check className="size-4 text-brand" aria-label="Pago" />}
      </div>
    );
  }
  return <FullTransferCard {...{ tripId, transfer, from, to, fromIndex, toIndex, paid, onTogglePaid }} receiving={mode === "receive"} />;
}

function FullTransferCard({
  tripId,
  transfer,
  from,
  to,
  fromIndex,
  toIndex,
  paid,
  receiving,
  onTogglePaid,
}: {
  tripId: string;
  transfer: Transfer;
  from: Person;
  to: Person;
  fromIndex: number;
  toIndex: number;
  paid: boolean;
  receiving: boolean;
  onTogglePaid?: () => void;
}) {
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  const [qr, setQr] = useState<string | null>(null);
  const code = to.pixKey
    ? buildPixCode({ key: to.pixKey, name: to.name, city: "BRASIL", amountCents: transfer.amountCents })
    : null;

  useEffect(() => {
    if (!code) return setQr(null);
    QRCode.toDataURL(code, { margin: 1, width: 480, errorCorrectionLevel: "M", color: { dark: "#1D1A16", light: "#FFFFFF" } })
      .then(setQr)
      .catch(() => setQr(null));
  }, [code]);

  return (
    <Card className={cn("relative flex flex-col gap-4 overflow-hidden", receiving ? "border-brand/40" : "border-coral/40", paid && "border-line bg-card/70")}>
      {paid && (
        <span className="stamp pop pointer-events-none absolute top-3 right-3 px-2.5 py-1 font-display text-sm font-extrabold text-brand uppercase">
          {receiving ? "Recebido" : "Pago"}
        </span>
      )}
      <span className={cn("text-xs font-bold tracking-widest uppercase", receiving ? "text-brand" : "text-coral")}>
        {receiving ? "Para receber" : "Para pagar"}
      </span>
      <div className="-mt-2 flex items-center gap-2">
        <Avatar name={from.name} index={fromIndex} />
        <ArrowRight className="size-5 text-muted" aria-hidden />
        <Avatar name={to.name} index={toIndex} />
        <p className="ml-1 flex-1 font-semibold">
          {receiving ? `${from.name} te paga` : `Você paga ${to.name}`}
        </p>
      </div>

      <Amount cents={transfer.amountCents} size="lg" className={cn(paid && "text-muted line-through decoration-2")} />

      {!paid && receiving && !to.pixKey && (
        <div className="flex flex-col gap-3 rounded-[var(--radius-btn)] bg-owe-soft p-4 text-owe">
          <p className="flex items-center gap-2 font-semibold">
            <KeyRound className="size-5" aria-hidden />
            Cadastre sua chave Pix para receber
          </p>
          <Button asChild variant="outline" size="sm">
            <Link href={`/v/${tripId}/quem-e-voce`}>Cadastrar minha chave</Link>
          </Button>
        </div>
      )}

      {!paid &&
        !receiving &&
        (code ? (
          <div className="flex flex-col items-center gap-3">
            {to.pixChangedAt && (
              <p className="flex w-full items-start gap-2 rounded-[var(--radius-btn)] bg-owe-soft p-3 text-sm font-semibold text-owe">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
                {to.name} trocou a chave Pix em {formatWhen(to.pixChangedAt)}. Confira o nome no app do banco antes de pagar.
              </p>
            )}
            {qr && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={qr}
                width={208}
                height={208}
                alt={`QR Code Pix para pagar ${to.name}`}
                className="rounded-xl border border-line"
              />
            )}
            <Button
              variant="soft"
              block
              onClick={async () => {
                const ok = await copyText(code);
                toast(ok ? "Pix copiado. Cole no app do banco" : "Não deu para copiar");
                if (ok) {
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2500);
                }
              }}
            >
              {copied ? (<span key="ok" className="pop inline-flex items-center gap-2"><Check aria-hidden /> Copiado!</span>) : (<><Copy aria-hidden /> Pix copia e cola</>)}
            </Button>
            <p className="w-full text-center text-sm break-all text-muted">
              Chave de {to.name}: {to.pixKey}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3 rounded-[var(--radius-btn)] bg-owe-soft p-4 text-owe">
            <p className="flex items-center gap-2 font-semibold">
              <KeyRound className="size-5" aria-hidden />
              {to.name} ainda não cadastrou a chave Pix
            </p>
            <Button asChild variant="outline" size="sm">
              <a
                href={whatsappUrl(`${to.name}, cadastra sua chave Pix no Racha da Viagem para eu te pagar o acerto?`)}
                target="_blank"
                rel="noopener noreferrer"
              >
                <MessageCircle aria-hidden /> Pedir no WhatsApp
              </a>
            </Button>
          </div>
        ))}

      <Button variant={paid ? "ghost" : "outline"} block onClick={onTogglePaid} aria-pressed={paid}>
        {paid ? "Desmarcar" : (<><Check aria-hidden /> {receiving ? "Recebi" : "Já paguei"}</>)}
      </Button>
    </Card>
  );
}
