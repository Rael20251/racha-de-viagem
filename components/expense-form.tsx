"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Trash2 } from "lucide-react";
import { Avatar } from "./avatar";
import { PageShell } from "./page-shell";
import { ReceiptPhoto } from "./receipt-photo";
import { Button } from "./ui/button";
import { Checkbox } from "./ui/checkbox";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Segmented } from "./ui/segmented";
import { newId } from "@/lib/id";
import { bpToInput, centsToInput, formatBRL, parseBRL, parsePercent } from "@/lib/money";
import { expenseShares, splitEqual } from "@/lib/split";
import { deleteExpense, upsertExpense } from "@/lib/store";
import type { Expense, Split, Trip } from "@/lib/types";
import { cn } from "@/lib/utils";

type Mode = Split["mode"];

const MODES: { value: Mode; label: string }[] = [
  { value: "equal", label: "Igual" },
  { value: "exact", label: "Valor exato" },
  { value: "percent", label: "Porcentagem" },
];

export function ExpenseForm({ trip, meId, expense }: { trip: Trip; meId: string | null; expense?: Expense }) {
  const router = useRouter();
  const ids = trip.people.map((p) => p.id);
  const back = `/v/${trip.id}`;

  const [description, setDescription] = useState(expense?.description ?? "");
  const [amountText, setAmountText] = useState(expense ? centsToInput(expense.amountCents) : "");
  const [payerId, setPayerId] = useState(expense?.payerId ?? meId ?? ids[0]);
  const [mode, setMode] = useState<Mode>(expense?.split.mode ?? "equal");
  const [participants, setParticipants] = useState<string[]>(() => {
    if (!expense) return ids;
    const s = expense.split;
    if (s.mode === "equal") return s.participants;
    return ids.filter((id) => (s.mode === "exact" ? s.shares[id] : s.percents[id]) > 0);
  });
  const [exact, setExact] = useState<Record<string, string>>(() =>
    expense?.split.mode === "exact"
      ? Object.fromEntries(Object.entries(expense.split.shares).map(([k, v]) => [k, centsToInput(v)]))
      : {},
  );
  const [percent, setPercent] = useState<Record<string, string>>(() =>
    expense?.split.mode === "percent"
      ? Object.fromEntries(Object.entries(expense.split.percents).map(([k, v]) => [k, bpToInput(v)]))
      : {},
  );
  const [receipt, setReceipt] = useState<string | undefined>(expense?.receipt);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saving, setSaving] = useState(false);

  const amount = parseBRL(amountText) ?? 0;
  const chosen = ids.filter((id) => participants.includes(id));

  // números da divisão para mostrar na tela
  const calc = useMemo(() => {
    if (mode === "equal") {
      const parts = Object.values(splitEqual(amount, chosen));
      return { kind: "equal" as const, min: Math.min(...parts), max: Math.max(...parts) };
    }
    if (mode === "exact") {
      const sum = chosen.reduce((s, id) => s + (parseBRL(exact[id] ?? "") ?? 0), 0);
      return { kind: "exact" as const, diff: amount - sum };
    }
    const sum = chosen.reduce((s, id) => s + (parsePercent(percent[id] ?? "") ?? 0), 0);
    return { kind: "percent" as const, diff: 10000 - sum };
  }, [mode, amount, chosen, exact, percent]);

  function buildSplit(): Split {
    if (mode === "equal") return { mode, participants: chosen };
    if (mode === "exact")
      return { mode, shares: Object.fromEntries(chosen.map((id) => [id, parseBRL(exact[id] ?? "") ?? 0])) };
    return { mode, percents: Object.fromEntries(chosen.map((id) => [id, parsePercent(percent[id] ?? "") ?? 0])) };
  }

  const percentShares = useMemo(() => {
    if (mode !== "percent") return {};
    const split = buildSplit();
    return expenseShares({ id: "x", description: "", amountCents: amount, payerId, split, createdAt: "" }, ids);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, amount, percent, participants]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!description.trim()) return setError("Escreva o que foi o gasto");
    if (parseBRL(amountText) === null || amount <= 0) return setError("Coloque um valor válido");
    if (chosen.length === 0) return setError("Marque pelo menos uma pessoa");
    if (mode === "exact" && calc.kind === "exact" && calc.diff !== 0)
      return setError(calc.diff > 0 ? `Ainda falta dividir ${formatBRL(calc.diff)}` : `Passou ${formatBRL(-calc.diff)} do valor`);
    if (mode === "percent" && calc.kind === "percent" && calc.diff !== 0)
      return setError("As porcentagens precisam somar 100%");
    setSaving(true);
    try {
    await upsertExpense(trip.id, {
      id: expense?.id ?? newId(),
      description: description.trim(),
      amountCents: amount,
      payerId,
      split: buildSplit(),
      receipt,
      createdAt: expense?.createdAt ?? new Date().toISOString(),
    });
    router.push(back);
    } catch (err) {
      setSaving(false);
      setError(err instanceof Error ? err.message : "Não deu para salvar. Tente de novo");
    }
  }

  async function remove() {
    if (!expense) return;
    if (!confirmDelete) return setConfirmDelete(true);
    try {
      await deleteExpense(trip.id, expense.id);
      router.push(back);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não deu para apagar. Tente de novo");
    }
  }

  // ao trocar o jeito de dividir, já preenche com a divisão igual para facilitar
  function changeMode(m: Mode) {
    setMode(m);
    setError(null);
    if (m === "exact" && chosen.every((id) => !exact[id])) {
      const eq = splitEqual(amount, chosen);
      setExact(Object.fromEntries(chosen.map((id) => [id, centsToInput(eq[id])])));
    }
    if (m === "percent" && chosen.every((id) => !percent[id])) {
      const eq = splitEqual(10000, chosen);
      setPercent(Object.fromEntries(chosen.map((id) => [id, bpToInput(eq[id])])));
    }
  }

  function toggle(id: string, on: boolean) {
    setParticipants((ps) => (on ? [...ps, id] : ps.filter((x) => x !== id)));
    setError(null);
  }

  let hint: React.ReactNode = null;
  if (calc.kind === "equal" && chosen.length > 0 && amount > 0) {
    hint =
      calc.min === calc.max ? (
        <>fica <strong className="font-display text-lg">{formatBRL(calc.max)}</strong> para cada</>
      ) : (
        <>fica <strong className="font-display text-lg">{formatBRL(calc.min)}</strong> ou {formatBRL(calc.max)} para cada</>
      );
  } else if (calc.kind === "exact" && amount > 0) {
    hint = calc.diff === 0 ? "Fechou certinho" : calc.diff > 0 ? `Falta dividir ${formatBRL(calc.diff)}` : `Passou ${formatBRL(-calc.diff)}`;
  } else if (calc.kind === "percent") {
    hint = calc.diff === 0 ? "Fechou 100%" : calc.diff > 0 ? `Falta ${bpToInput(calc.diff)}%` : `Passou ${bpToInput(-calc.diff)}%`;
  }
  const hintOk = calc.kind === "equal" || ("diff" in calc && calc.diff === 0);

  return (
    <form onSubmit={save} noValidate>
      <PageShell
        back={back}
        title={expense ? "Editar gasto" : "Novo gasto"}
        footer={
          <>
            {error && (
              <p role="alert" className="text-center text-sm font-semibold text-danger">
                {error}
              </p>
            )}
            <Button type="submit" block disabled={saving}>
              {expense ? "Salvar" : "Adicionar gasto"}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-2">
          <Label htmlFor="amount">Valor</Label>
          <div className="relative">
            <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 font-display text-2xl font-bold text-muted">
              R$
            </span>
            <Input
              id="amount"
              inputMode="decimal"
              placeholder="0,00"
              value={amountText}
              autoFocus={!expense}
              onChange={(e) => {
                setAmountText(e.target.value);
                setError(null);
              }}
              className="min-h-16 pl-14 font-display text-3xl font-bold"
            />
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="desc">Descrição</Label>
          <Input
            id="desc"
            value={description}
            placeholder="Ex.: Mercado"
            maxLength={60}
            onChange={(e) => {
              setDescription(e.target.value);
              setError(null);
            }}
          />
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-sm font-semibold">Quem pagou?</span>
          <div role="radiogroup" aria-label="Quem pagou?" className="flex gap-2 overflow-x-auto pb-1">
            {trip.people.map((p, i) => {
              const active = payerId === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setPayerId(p.id)}
                  className={cn(
                    "flex min-h-11 shrink-0 items-center gap-2 rounded-full border py-1 pr-4 pl-1 text-sm font-semibold",
                    active ? "border-brand bg-brand-soft text-brand" : "border-line bg-card",
                  )}
                >
                  <Avatar name={p.name} index={i} size="sm" />
                  {p.name}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-sm font-semibold">Como dividir?</span>
          <Segmented label="Como dividir?" value={mode} onChange={changeMode} options={MODES} />
        </div>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 flex w-full items-center justify-between text-sm font-semibold">
            Quem divide?
          </legend>
          <div className="flex flex-col divide-y divide-line rounded-[var(--radius-card)] border border-line bg-card">
            {trip.people.map((p, i) => {
              const on = participants.includes(p.id);
              const cbId = `cb-${p.id}`;
              return (
                <div key={p.id} className="flex min-h-14 items-center gap-3 px-4 py-2">
                  <Checkbox id={cbId} checked={on} onCheckedChange={(v) => toggle(p.id, v === true)} />
                  <Label htmlFor={cbId} className="flex flex-1 cursor-pointer items-center gap-2 font-normal">
                    <Avatar name={p.name} index={i} size="sm" />
                    {p.name}
                  </Label>
                  {on && mode === "exact" && (
                    <div className="relative w-32">
                      <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted">R$</span>
                      <Input
                        aria-label={`Valor de ${p.name}`}
                        inputMode="decimal"
                        placeholder="0,00"
                        value={exact[p.id] ?? ""}
                        onChange={(e) => setExact((x) => ({ ...x, [p.id]: e.target.value }))}
                        className="min-h-11 pl-9 text-right"
                      />
                    </div>
                  )}
                  {on && mode === "percent" && (
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-muted tabular-nums">{formatBRL(percentShares[p.id] ?? 0)}</span>
                      <div className="relative w-24">
                        <Input
                          aria-label={`Porcentagem de ${p.name}`}
                          inputMode="decimal"
                          placeholder="0"
                          value={percent[p.id] ?? ""}
                          onChange={(e) => setPercent((x) => ({ ...x, [p.id]: e.target.value }))}
                          className="min-h-11 pr-8 text-right"
                        />
                        <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted">%</span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {hint && (
            <p aria-live="polite" className={cn("text-center", hintOk ? "text-brand" : "font-semibold text-owe")}>
              {hint}
            </p>
          )}
        </fieldset>

        <ReceiptPhoto value={receipt} onChange={setReceipt} />

        {expense && (
          <Button type="button" variant="danger" onClick={remove}>
            <Trash2 aria-hidden /> {confirmDelete ? "Toque de novo para apagar" : "Apagar gasto"}
          </Button>
        )}
      </PageShell>
    </form>
  );
}
