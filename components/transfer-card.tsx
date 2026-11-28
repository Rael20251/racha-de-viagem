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
  isMe,
  onTogglePaid,
}: {
  tripId: string;
  transfer: Transfer;
  from: Person;
  to: Person;
  fromIndex: number;
  toIndex: number;
  paid: boolean;
  /** quem está usando o app é o recebedor */
  isMe: boolean;
  onTogglePaid: () => void;
}) {
  const toast = useToast();
  const [qr, setQr] = useState<string | null>(null);
  const code = to.pixKey
    ? buildPixCode({ key: to.pixKey, name: to.name, city: "BRASIL", amountCents: transfer.amountCents })
    : null;

  useEffect(() => {
    if (!code) return setQr(null);
    QRCode.toDataURL(code, { margin: 1, width: 480, errorCorrectionLevel: "M", color: { dark: "#16201B", light: "#FFFFFF" } })
      .then(setQr)
      .catch(() => setQr(null));
  }, [code]);

  return (
    <Card className={cn("flex flex-col gap-4", paid && "border-brand bg-brand-soft/40")}>
      <div className="flex items-center gap-2">
        <Avatar name={from.name} index={fromIndex} />
        <ArrowRight className="size-5 text-muted" aria-hidden />
        <Avatar name={to.name} index={toIndex} />
        <p className="ml-1 flex-1 font-semibold">
          {from.name} paga {to.name}
        </p>
        {paid && (
          <span className="inline-flex items-center gap-1 rounded-full bg-brand px-2.5 py-1 text-xs font-bold text-white">
            <Check className="size-3.5" aria-hidden /> Pago
          </span>
        )}
      </div>

      <Amount cents={transfer.amountCents} size="lg" className={cn(paid && "text-muted line-through decoration-2")} />

      {!paid &&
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
              onClick={async () => toast((await copyText(code)) ? "Pix copiado. Cole no app do banco" : "Não deu para copiar")}
            >
              <Copy aria-hidden /> Pix copia e cola
            </Button>
            <p className="w-full text-center text-sm break-all text-muted">
              Chave de {to.name}: {to.pixKey}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3 rounded-[var(--radius-btn)] bg-owe-soft p-4 text-owe">
            <p className="flex items-center gap-2 font-semibold">
              <KeyRound className="size-5" aria-hidden />
              {isMe ? "Cadastre sua chave Pix para receber" : `Peça a chave Pix da ${to.name}`}
            </p>
            {isMe ? (
              <Button asChild variant="outline" size="sm">
                <Link href={`/v/${tripId}/quem-e-voce`}>Cadastrar minha chave</Link>
              </Button>
            ) : (
              <Button asChild variant="outline" size="sm">
                <a
                  href={whatsappUrl(`${to.name}, me passa sua chave Pix? Vou te mandar o acerto da viagem.`)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <MessageCircle aria-hidden /> Pedir no WhatsApp
                </a>
              </Button>
            )}
          </div>
        ))}

      <Button variant={paid ? "ghost" : "outline"} block onClick={onTogglePaid} aria-pressed={paid}>
        {paid ? "Desmarcar" : (<><Check aria-hidden /> Marcar como pago</>)}
      </Button>
    </Card>
  );
}
