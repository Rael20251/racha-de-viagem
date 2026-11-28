"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Check, Lock } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { PageShell } from "@/components/page-shell";
import { Loading, TripNotFound } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Segmented } from "@/components/ui/segmented";
import { useTrip } from "@/hooks/use-trip";
import { rememberedPix, rememberPix } from "@/lib/device";
import { isValidPixKey, normalizePixKey } from "@/lib/pix";
import { isCloud, me, store } from "@/lib/store";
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
  const [fromMemory, setFromMemory] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // quando escolhe a pessoa, carrega a chave dela (ou a última chave que você usou)
  useEffect(() => {
    if (!trip) return;
    if (!selected && meId) {
      setSelected(meId);
      return;
    }
    const p = trip.people.find((x) => x.id === selected);
    if (!p) return;
    if (p.pixKey) {
      setPixKey(p.pixKey);
      setKeyType(p.pixKeyType ?? "celular");
      setFromMemory(false);
    } else {
      const mem = rememberedPix();
      setPixKey(mem?.key ?? "");
      setKeyType((mem?.type as PixKeyType) ?? "celular");
      setFromMemory(!!mem);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trip?.id, selected, meId]);

  if (loading) return <Loading />;
  if (!trip) return <TripNotFound />;

  const type = KEY_TYPES.find((k) => k.value === keyType)!;
  const person = trip.people.find((p) => p.id === selected);

  async function save() {
    if (!trip || !person) return setError("Escolha o seu nome");
    const key = pixKey.trim();
    if (key && !isValidPixKey(key, keyType)) return setError(`Essa chave de ${type.label.toLowerCase()} não parece certa`);
    const newKey = key ? normalizePixKey(key, keyType) : undefined;
    const newType = key ? keyType : undefined;
    setSaving(true);
    try {
      // reserva o nome para este celular (e para a conta, se tiver)
      await store.claimPerson(trip.id, person.id);
      if (newKey !== person.pixKey || newType !== person.pixKeyType) {
        await store.setPixKey(trip.id, person.id, newKey, newType);
      }
      if (newKey && newType) rememberPix(newKey, newType);
      await me.set(trip.id, person.id);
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
          // nome já escolhido em outro celular (só a nuvem sabe)
          const taken = isCloud && !!p.pixLocked && !(trip.mine ?? []).includes(p.id);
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
              <span className="flex flex-1 flex-col">
                <span className="font-semibold">{p.name}</span>
                {taken && <span className="text-xs text-muted">já escolhido em outro celular</span>}
              </span>
              {taken && !active && <Lock className="size-4 text-muted" aria-hidden />}
              {active && <Check className="size-5 text-brand" aria-hidden />}
            </button>
          );
        })}
      </div>

      {person && (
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
                setFromMemory(false);
                setError(null);
              }}
            />
            {fromMemory && <p className="text-sm text-muted">Preenchemos com a chave que você usou da última vez.</p>}
            {person.pixLocked && !(trip.mine ?? []).includes(person.id) && isCloud && (
              <p className="flex items-start gap-2 text-sm text-muted">
                <Lock className="mt-0.5 size-4 shrink-0" aria-hidden />
                {person.name} já foi escolhido em outro celular. Se é você (trocou de celular?), peça para quem criou a
                viagem liberar o nome nos Ajustes.
              </p>
            )}
          </div>
        </section>
      )}
    </PageShell>
  );
}
