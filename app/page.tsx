"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ChevronRight, LogOut, Plus } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { kindMeta } from "@/components/kind";
import { PageShell } from "@/components/page-shell";
import { RoadArt } from "@/components/states";
import { Postcards } from "@/components/postcards";
import { tripTheme } from "@/components/trip-theme";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { accountsEnabled, signOut, userName, useUser } from "@/lib/auth";
import { formatBRL } from "@/lib/money";
import { sampleTrip, SAMPLE_TRIP_ID } from "@/lib/sample";
import { totalSpent } from "@/lib/settle";
import { me, store } from "@/lib/store";
import type { Trip } from "@/lib/types";

const STEPS = [
  { n: "1", title: "Cria a viagem", text: "e manda o link no grupo do WhatsApp" },
  { n: "2", title: "Cada um lança", text: "o que pagou, sem precisar de cadastro" },
  { n: "3", title: "Acerta no Pix", text: "com o menor número de transferências" },
];

export default function Home() {
  const router = useRouter();
  const { loading, user } = useUser();
  const [trips, setTrips] = useState<Trip[]>([]);

  useEffect(() => {
    if (loading) return;
    const load = () => store.listTrips().then(setTrips).catch(() => {});
    if (user) store.claimCreatedTrips().finally(load);
    else load();
    return store.subscribe(load);
  }, [loading, user]);

  async function openSample() {
    await store.createTrip(sampleTrip());
    await me.set(SAMPLE_TRIP_ID, "bruna");
    router.push(`/v/${SAMPLE_TRIP_ID}`);
  }

  const canCreate = !accountsEnabled || !!user;
  const createHref = canCreate ? "/nova" : "/entrar?volta=/nova&modo=criar";

  return (
    <PageShell
      footer={
        <>
          <Button asChild block variant="coral">
            <Link href={createHref}>
              <Plus aria-hidden /> {trips.length ? "Nova viagem" : "Criar minha viagem"}
            </Link>
          </Button>
          {!user && (
            <Button variant="ghost" block onClick={openSample}>
              Ver um exemplo pronto
            </Button>
          )}
          <Link href="/privacidade" className="py-1 text-center text-xs text-muted underline">
            Privacidade e seus dados
          </Link>
        </>
      }
    >
      <header className="flex items-center gap-2 pt-4">
        <span className="inline-flex size-9 items-center justify-center rounded-xl bg-brand font-display text-lg font-extrabold text-sun">
          R
        </span>
        <span className="font-display text-lg font-extrabold">Racha da Viagem</span>
        <span className="ml-auto">
          {accountsEnabled && !loading && (user ? (
            <Button variant="ghost" size="sm" onClick={() => signOut().then(() => router.refresh())}>
              <LogOut aria-hidden /> Sair
            </Button>
          ) : (
            <Button asChild variant="ghost" size="sm">
              <Link href="/entrar">Entrar</Link>
            </Button>
          ))}
        </span>
      </header>

      {user ? (
        <section className="flex flex-col gap-1 pt-2">
          <h1 className="font-display text-3xl font-extrabold">Oi, {userName(user)}!</h1>
          <p className="text-muted">Para onde vai o próximo rolê?</p>
        </section>
      ) : (
        <section className="flex flex-col gap-3 pt-4">
          <h1 className="font-display text-[40px] leading-[1.05] font-extrabold">
            Viajou junto?{" "}
            <span className="relative inline-block">
              <span className="absolute inset-x-[-4px] bottom-1 h-4 rounded-sm bg-sun/70" aria-hidden />
              <span className="relative">Racha no Pix.</span>
            </span>
          </h1>
          <p className="text-lg text-muted">
            Um link no grupo, cada um lança o que pagou e no fim o app diz quem paga quem. Sem planilha, sem climão.
          </p>
          <Postcards />
        </section>
      )}

      {trips.length > 0 ? (
        <section className="flex flex-col gap-2">
          <h2 className="font-display text-lg font-extrabold">Suas viagens</h2>
          {trips.map((t, i) => {
            const { Icon, label } = kindMeta(t.kind);
            return (
              <Link key={t.id} href={`/v/${t.id}`} className="rise block" style={{ animationDelay: `${i * 60}ms` }}>
                <Card className="flex items-center gap-3 transition-colors hover:border-brand">
                  <span
                    className="inline-flex size-11 shrink-0 items-center justify-center rounded-2xl"
                    style={{ background: tripTheme(t.kind).bg, color: tripTheme(t.kind).accent }}
                  >
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-semibold">{t.name}</span>
                    <span className="text-sm text-muted">
                      {label} · {formatBRL(totalSpent(t))}
                      {t.closedAt ? " · conta fechada" : ""}
                    </span>
                  </span>
                  <span className="flex -space-x-2">
                    {t.people.slice(0, 3).map((p, i) => (
                      <Avatar key={p.id} name={p.name} index={i} size="sm" className="ring-2 ring-card" />
                    ))}
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
                </Card>
              </Link>
            );
          })}
        </section>
      ) : (
        !user && (
          <ol className="grid gap-2">
            {STEPS.map((s) => (
              <li key={s.n} className="rise flex items-center gap-3 rounded-[var(--radius-card)] border border-line bg-card p-3">
                <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-sun-soft font-display text-lg font-extrabold text-[#6E4A00]">
                  {s.n}
                </span>
                <span>
                  <span className="font-semibold">{s.title}</span> <span className="text-muted">{s.text}</span>
                </span>
              </li>
            ))}
          </ol>
        )
      )}

      {user && trips.length === 0 && (
        <Card className="flex flex-col items-center gap-2 py-6 text-center">
          <RoadArt className="w-40" />
          <p className="font-semibold">Nenhuma viagem ainda.</p>
          <p className="text-sm text-muted">Crie a primeira e mande o link no grupo.</p>
        </Card>
      )}
    </PageShell>
  );
}
