"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Plus, X } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { KINDS } from "@/components/kind";
import { PageShell } from "@/components/page-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Segmented } from "@/components/ui/segmented";
import { newId } from "@/lib/id";
import { store } from "@/lib/store";
import { accountsEnabled, useUser } from "@/lib/auth";
import { Loading } from "@/components/states";
import type { Trip, TripKind } from "@/lib/types";

export default function NewTrip() {
  const router = useRouter();
  const { loading, user } = useUser();
  const [name, setName] = useState("");
  const [kind, setKind] = useState<TripKind>("viagem");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [people, setPeople] = useState<{ key: string; name: string }[]>([
    { key: newId(), name: "" },
    { key: newId(), name: "" },
  ]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // criar viagem pede conta (os amigos não precisam)
  const needsLogin = accountsEnabled && !loading && !user;
  useEffect(() => {
    if (needsLogin) router.replace("/entrar?volta=/nova&modo=criar");
  }, [needsLogin, router]);

  const filled = people.map((p) => ({ ...p, name: p.name.trim() })).filter((p) => p.name);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError("Dá um nome para a viagem");
    if (filled.length < 2) return setError("Coloque pelo menos 2 pessoas");
    const names = filled.map((p) => p.name.toLocaleLowerCase("pt-BR"));
    if (new Set(names).size !== names.length) return setError("Tem nome repetido. Use um apelido para diferenciar");
    if (startDate && endDate && endDate < startDate) return setError("A volta está antes da ida");
    setSaving(true);
    const trip: Trip = {
      id: newId(12),
      name: name.trim(),
      kind,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      people: filled.map((p) => ({ id: newId(6), name: p.name })),
      expenses: [],
      paid: {},
      createdAt: new Date().toISOString(),
    };
    try {
      await store.createTrip(trip);
      router.push(`/v/${trip.id}/convite`);
    } catch (err) {
      setSaving(false);
      setError(err instanceof Error ? err.message : "Não deu para criar. Tente de novo");
    }
  }

  if (accountsEnabled && (loading || !user)) return <Loading />;

  return (
    <form onSubmit={submit} noValidate>
      <PageShell
        back="/"
        title="Nova viagem"
        footer={
          <>
            {error && (
              <p role="alert" className="text-center text-sm font-semibold text-danger">
                {error}
              </p>
            )}
            <Button type="submit" block disabled={saving}>
              Criar viagem
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-2">
          <Label htmlFor="name">Nome</Label>
          <Input
            id="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex.: Casa em Ubatuba"
            autoComplete="off"
            maxLength={60}
          />
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-sm font-semibold" id="kind-label">
            Tipo
          </span>
          <Segmented
            label="Tipo"
            value={kind}
            onChange={setKind}
            options={KINDS.map(({ value, label, Icon }) => ({ value, label, icon: <Icon aria-hidden /> }))}
          />
        </div>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-semibold">
            Datas <span className="font-normal text-muted">(opcional)</span>
          </legend>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <Label htmlFor="start" className="font-normal text-muted">
                Ida
              </Label>
              <Input id="start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="end" className="font-normal text-muted">
                Volta
              </Label>
              <Input id="end" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </div>
          </div>
        </fieldset>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-semibold">Quem vai?</legend>
          {people.map((p, i) => (
            <div key={p.key} className="flex items-center gap-2">
              <Avatar name={p.name || String(i + 1)} index={i} />
              <Label htmlFor={`p-${p.key}`} className="sr-only">
                Pessoa {i + 1}
              </Label>
              <Input
                id={`p-${p.key}`}
                value={p.name}
                placeholder={`Pessoa ${i + 1}`}
                autoComplete="off"
                maxLength={30}
                onChange={(e) =>
                  setPeople((ps) => ps.map((x) => (x.key === p.key ? { ...x, name: e.target.value } : x)))
                }
              />
              {people.length > 2 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Tirar ${p.name || `pessoa ${i + 1}`}`}
                  onClick={() => setPeople((ps) => ps.filter((x) => x.key !== p.key))}
                >
                  <X className="text-muted" />
                </Button>
              )}
            </div>
          ))}
          <Button
            type="button"
            variant="soft"
            onClick={() => setPeople((ps) => [...ps, { key: newId(), name: "" }])}
          >
            <Plus aria-hidden /> Adicionar pessoa
          </Button>
        </fieldset>
      </PageShell>
    </form>
  );
}
