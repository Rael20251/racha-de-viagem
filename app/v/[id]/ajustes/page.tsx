"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Check, LockOpen, Pencil, Plus, Trash2, X } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { KINDS } from "@/components/kind";
import { PageShell } from "@/components/page-shell";
import { Loading, TripNotFound } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Segmented } from "@/components/ui/segmented";
import { useToast } from "@/components/ui/toast";
import { useTrip } from "@/hooks/use-trip";
import { isCreator } from "@/lib/device";
import { newId } from "@/lib/id";
import { isCloud, store } from "@/lib/store";
import { personInUse } from "@/lib/trip-ops";
import type { TripKind } from "@/lib/types";

export default function TripSettings() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const { loading, trip } = useTrip(id);

  const [name, setName] = useState("");
  const [kind, setKind] = useState<TripKind>("viagem");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [newPerson, setNewPerson] = useState("");
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [creator, setCreator] = useState(false);

  useEffect(() => {
    if (!trip) return;
    setName(trip.name);
    setKind(trip.kind);
    setStartDate(trip.startDate ?? "");
    setEndDate(trip.endDate ?? "");
    setCreator(!!trip.isCreator || isCreator(trip.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trip?.id]);

  if (loading) return <Loading />;
  if (!trip) return <TripNotFound />;

  const t = trip;
  const changed =
    name.trim() !== t.name || kind !== t.kind || (startDate || "") !== (t.startDate ?? "") || (endDate || "") !== (t.endDate ?? "");

  async function run(action: () => Promise<void>, ok?: string) {
    setBusy(true);
    try {
      await action();
      if (ok) toast(ok);
      return true;
    } catch (err) {
      toast(err instanceof Error ? err.message : "Não deu. Tente de novo");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function saveTrip() {
    if (!name.trim()) return toast("Dá um nome para a viagem");
    if (startDate && endDate && endDate < startDate) return toast("A volta está antes da ida");
    await run(() => store.updateTrip(t.id, { name: name.trim(), kind, startDate, endDate }), "Viagem atualizada");
  }

  async function addPerson(e: React.FormEvent) {
    e.preventDefault();
    const n = newPerson.trim();
    if (!n) return;
    if (await run(() => store.addPerson(t.id, { id: newId(6), name: n }), `${n} entrou na viagem`)) setNewPerson("");
  }

  async function saveRename() {
    if (!editing) return;
    const n = editing.name.trim();
    if (!n) return toast("O nome não pode ficar vazio");
    if (await run(() => store.renamePerson(t.id, editing.id, n))) setEditing(null);
  }

  async function twoTap(key: string, action: () => Promise<void>) {
    if (confirm !== key) return setConfirm(key);
    setConfirm(null);
    await action();
  }

  return (
    <PageShell back={`/v/${t.id}`} title="Ajustes da viagem">
      <Card className="flex flex-col gap-4">
        <h2 className="font-display text-lg font-bold">Viagem</h2>
        <div className="flex flex-col gap-2">
          <Label htmlFor="name">Nome</Label>
          <Input id="name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="flex flex-col gap-2">
          <span className="text-sm font-semibold">Tipo</span>
          <Segmented
            label="Tipo"
            value={kind}
            onChange={setKind}
            options={KINDS.map(({ value, label, Icon }) => ({ value, label, icon: <Icon aria-hidden /> }))}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <Label htmlFor="start" className="font-normal text-muted">Ida</Label>
            <Input id="start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="end" className="font-normal text-muted">Volta</Label>
            <Input id="end" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </div>
        </div>
        {changed && (
          <Button onClick={saveTrip} disabled={busy}>
            Salvar
          </Button>
        )}
      </Card>

      <Card className="flex flex-col gap-3">
        <h2 className="font-display text-lg font-bold">Pessoas</h2>
        <ul className="flex flex-col divide-y divide-line">
          {t.people.map((p, i) => {
            const inUse = personInUse(t, p.id);
            const isEditing = editing?.id === p.id;
            return (
              <li key={p.id} className="flex min-h-14 flex-wrap items-center gap-2 py-2">
                <Avatar name={isEditing ? editing.name || p.name : p.name} index={i} />
                {isEditing ? (
                  <>
                    <Label htmlFor={`rn-${p.id}`} className="sr-only">Novo nome de {p.name}</Label>
                    <Input
                      id={`rn-${p.id}`}
                      value={editing.name}
                      maxLength={30}
                      autoFocus
                      className="min-h-11 flex-1"
                      onChange={(e) => setEditing({ id: p.id, name: e.target.value })}
                      onKeyDown={(e) => e.key === "Enter" && saveRename()}
                    />
                    <Button size="icon" aria-label="Salvar nome" onClick={saveRename} disabled={busy}>
                      <Check />
                    </Button>
                    <Button size="icon" variant="ghost" aria-label="Cancelar" onClick={() => setEditing(null)}>
                      <X className="text-muted" />
                    </Button>
                  </>
                ) : (
                  <>
                    <span className="flex-1 font-semibold">{p.name}</span>
                    <Button size="icon" variant="ghost" aria-label={`Renomear ${p.name}`} onClick={() => setEditing({ id: p.id, name: p.name })}>
                      <Pencil />
                    </Button>
                    {!inUse && t.people.length > 2 && (
                      <Button
                        size="sm"
                        variant="danger"
                        aria-label={`Tirar ${p.name} da viagem`}
                        disabled={busy}
                        onClick={() => twoTap(`rm-${p.id}`, () => run(() => store.removePerson(t.id, p.id), `${p.name} saiu da viagem`).then(() => {}))}
                      >
                        {confirm === `rm-${p.id}` ? "Confirmar" : <Trash2 />}
                      </Button>
                    )}
                  </>
                )}
                {isCloud && creator && p.pixLocked && !isEditing && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="w-full justify-start"
                    disabled={busy}
                    onClick={() =>
                      twoTap(`rel-${p.id}`, () =>
                        run(() => store.releasePix(t.id, p.id), `Nome de ${p.name} liberado. Pode ser escolhido em outro celular`).then(() => {}),
                      )
                    }
                  >
                    <LockOpen aria-hidden />
                    {confirm === `rel-${p.id}` ? "Toque de novo para liberar" : `Liberar o nome de ${p.name} (trocou de celular)`}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
        <p className="text-sm text-muted">Quem já está em algum gasto não pode sair. Tire a pessoa dos gastos antes.</p>
        <form onSubmit={addPerson} className="flex gap-2">
          <Label htmlFor="new-person" className="sr-only">Nome da nova pessoa</Label>
          <Input
            id="new-person"
            value={newPerson}
            placeholder="Nome de quem faltou"
            maxLength={30}
            autoComplete="off"
            onChange={(e) => setNewPerson(e.target.value)}
          />
          <Button type="submit" variant="soft" disabled={busy || !newPerson.trim()}>
            <Plus aria-hidden /> Adicionar
          </Button>
        </form>
      </Card>

      <Card className="flex flex-col gap-3">
        <h2 className="font-display text-lg font-bold">Lista de viagens</h2>
        <Button
          variant="outline"
          disabled={busy}
          onClick={() =>
            twoTap("forget", async () => {
              await store.forgetTrip(t.id);
              router.push("/");
            })
          }
        >
          {confirm === "forget" ? "Toque de novo para tirar" : "Tirar da minha lista"}
        </Button>
        <p className="text-sm text-muted">Some só deste celular. Para voltar, é só abrir o link de novo.</p>
        {(creator || !isCloud) && (
          <>
            <Button
              variant="danger"
              disabled={busy}
              onClick={() =>
                twoTap("delete", async () => {
                  if (await run(() => store.deleteTrip(t.id))) router.push("/");
                })
              }
            >
              <Trash2 aria-hidden />
              {confirm === "delete" ? "Toque de novo: apaga para todo mundo" : "Apagar a viagem para todos"}
            </Button>
            <p className="text-sm text-muted">Só quem criou a viagem pode apagar. Não dá para desfazer.</p>
          </>
        )}
      </Card>
    </PageShell>
  );
}
