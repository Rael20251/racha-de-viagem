"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { PageShell } from "@/components/page-shell";
import { Loading, TripNotFound } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Segmented } from "@/components/ui/segmented";
import { useTrip } from "@/hooks/use-trip";
import { isValidPixKey, normalizePixKey } from "@/lib/pix";
import { me, updatePerson } from "@/lib/store";
import type { PixKeyType } from "@/lib/types";
import { cn } from "@/lib/utils";

const KEY_TYPES: { value: PixKeyType; label: string; placeholder: string; inputMode: "text" | "numeric" | "tel" | "email" }[] = [
  { value: "celular", label: "Celular", placeholder: "(11) 98765-4321", inputMode: "tel" },
  { value: "cpf", label: "CPF", placeholder: "000.000.000-00", inputMode: "numeric" },
  { value: "email", label: "E-mail", placeholder: "voce@email.com", inputMode: "email" },
  { value: "aleatoria", label: "Aleatória", placeholder: "Cole a chave aleatória", inputMode: "text" },
];

export default function WhoAreYou() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { loading, trip, meId } = useTrip(id);
  const [selected, setSelected] = useState<string | null>(null);
  const [keyType, setKeyType] = useState<PixKeyType>("celular");
  const [pixKey, setPixKey] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // quando escolhe a pessoa, carrega a chave que ela já tinha
  useEffect(() => {
    if (!trip) return;
    const current = selected ?? meId;
    if (!selected && meId) setSelected(meId);
    const p = trip.people.find((x) => x.id === current);
    setPixKey(p?.pixKey ?? "");
    setKeyType(p?.pixKeyType ?? "celular");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trip?.id, selected, meId]);

  if (loading) return <Loading />;
  if (!trip) return <TripNotFound />;

  const type = KEY_TYPES.find((k) => k.value === keyType)!;

  async function save() {
    if (!trip || !selected) return setError("Escolha o seu nome");
    const person = trip.people.find((p) => p.id === selected)!;
    const key = pixKey.trim();
    if (key && !isValidPixKey(key, keyType)) return setError(`Essa chave de ${type.label.toLowerCase()} não parece certa`);
    const pixKeyNew = key ? normalizePixKey(key, keyType) : undefined;
    try {
      setSaving(true);
      if (pixKeyNew !== person.pixKey || (key ? keyType : undefined) !== person.pixKeyType) {
        await updatePerson(trip.id, { ...person, pixKey: pixKeyNew, pixKeyType: key ? keyType : undefined });
      }
      await me.set(trip.id, selected);
      router.push(`/v/${trip.id}`);
    } catch (err) {
      setSaving(false);
      setError(err instanceof Error ? err.message : "Não deu para salvar. Tente de novo");
    }
  }

  return (
    <PageShell
      back={meId ? `/v/${trip.id}` : undefined}
      title="Quem é você?"
      footer={
        <>
          {error && (
            <p role="alert" className="text-center text-sm font-semibold text-danger">
              {error}
            </p>
          )}
          <Button block onClick={save} disabled={saving}>
            Pronto
          </Button>
        </>
      }
    >
      <p className="text-muted">{trip.name}</p>

      <div role="radiogroup" aria-label="Seu nome" className="flex flex-col gap-2">
        {trip.people.map((p, i) => {
          const active = selected === p.id;
          return (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => {
                setSelected(p.id);
                setError(null);
              }}
              className={cn(
                "flex min-h-14 items-center gap-3 rounded-[var(--radius-card)] border bg-card px-4 py-2 text-left",
                active ? "border-brand ring-2 ring-brand" : "border-line hover:border-brand",
              )}
            >
              <Avatar name={p.name} index={i} />
              <span className="flex-1 font-semibold">{p.name}</span>
              {active && <Check className="size-5 text-brand" aria-hidden />}
            </button>
          );
        })}
      </div>

      {selected && (
        <section className="flex flex-col gap-3 pt-2">
          <div>
            <h2 className="font-display text-lg font-bold">Sua chave Pix</h2>
            <p className="text-sm text-muted">Opcional. É para onde vai o Pix de quem te dever.</p>
          </div>
          <Segmented label="Tipo de chave" value={keyType} onChange={setKeyType} options={KEY_TYPES} />
          <div className="flex flex-col gap-2">
            <Label htmlFor="pix">Chave ({type.label.toLowerCase()})</Label>
            <Input
              id="pix"
              value={pixKey}
              inputMode={type.inputMode}
              placeholder={type.placeholder}
              autoComplete="off"
              onChange={(e) => {
                setPixKey(e.target.value);
                setError(null);
              }}
            />
          </div>
        </section>
      )}
    </PageShell>
  );
}
