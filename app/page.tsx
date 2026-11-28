"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ChevronRight, QrCode, Receipt, Users } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { kindMeta } from "@/components/kind";
import { PageShell } from "@/components/page-shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { sampleTrip, SAMPLE_TRIP_ID } from "@/lib/sample";
import { me, store } from "@/lib/store";
import type { Trip } from "@/lib/types";

export default function Home() {
  const router = useRouter();
  const [trips, setTrips] = useState<Trip[]>([]);

  useEffect(() => {
    const load = () => store.listTrips().then(setTrips).catch(() => {});
    load();
    return store.subscribe(load);
  }, []);

  async function openSample() {
    await store.createTrip(sampleTrip());
    await me.set(SAMPLE_TRIP_ID, "bruna");
    router.push(`/v/${SAMPLE_TRIP_ID}`);
  }

  return (
    <PageShell
      footer={
        <>
          <Button asChild block>
            <Link href="/nova">Criar viagem</Link>
          </Button>
          <Button variant="ghost" block onClick={openSample}>
            Ver exemplo
          </Button>
        </>
      }
    >
      <section className="flex flex-col gap-3 pt-10">
        <span className="font-display text-sm font-bold tracking-wide text-brand uppercase">Racha da Viagem</span>
        <h1 className="font-display text-4xl leading-tight font-bold">
          Divida os gastos do rolê e acerte tudo no Pix.
        </h1>
        <p className="text-lg text-muted">Sem baixar nada e sem criar conta. Cria a viagem e manda o link no grupo.</p>
      </section>

      <ul className="flex flex-col gap-3 py-2">
        {[
          { Icon: Users, text: "Cada um lança o que pagou" },
          { Icon: Receipt, text: "Divide igual, por valor ou por porcentagem" },
          { Icon: QrCode, text: "No fim, o menor número de Pix possível" },
        ].map(({ Icon, text }) => (
          <li key={text} className="flex items-center gap-3">
            <span className="inline-flex size-10 items-center justify-center rounded-full bg-brand-soft text-brand">
              <Icon className="size-5" aria-hidden />
            </span>
            <span>{text}</span>
          </li>
        ))}
      </ul>

      {trips.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="font-display text-lg font-bold">Suas viagens</h2>
          {trips.map((t) => {
            const { Icon, label } = kindMeta(t.kind);
            return (
              <Link key={t.id} href={`/v/${t.id}`} className="block">
                <Card className="flex items-center gap-3 hover:border-brand">
                  <span className="inline-flex size-10 items-center justify-center rounded-full bg-brand-soft text-brand">
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-semibold">{t.name}</span>
                    <span className="text-sm text-muted">
                      {label} · {t.people.length} pessoas{t.closedAt ? " · conta fechada" : ""}
                    </span>
                  </span>
                  <span className="hidden -space-x-2 sm:flex">
                    {t.people.slice(0, 4).map((p, i) => (
                      <Avatar key={p.id} name={p.name} index={i} size="sm" className="ring-2 ring-white" />
                    ))}
                  </span>
                  <ChevronRight className="size-5 text-muted" aria-hidden />
                </Card>
              </Link>
            );
          })}
        </section>
      )}
    </PageShell>
  );
}
