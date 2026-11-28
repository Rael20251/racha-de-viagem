import type { Expense, Split } from "./types";

/**
 * Divide `total` centavos em partes iguais entre `ids`.
 * Os centavos que sobram vão, um para cada, para os primeiros da lista.
 * Ex.: 10000 por 3 -> [3334, 3333, 3333].
 */
export function splitEqual(total: number, ids: string[]): Record<string, number> {
  const out: Record<string, number> = {};
  if (ids.length === 0) return out;
  const base = Math.floor(total / ids.length);
  let rest = total - base * ids.length;
  for (const id of ids) {
    out[id] = base + (rest > 0 ? 1 : 0);
    if (rest > 0) rest--;
  }
  return out;
}

/**
 * Divide por porcentagem (pontos-base, 10000 = 100%).
 * Cada um recebe o valor arredondado para baixo; os centavos que sobram vão
 * para quem tem a maior fração perdida (empate: ordem da lista).
 */
export function splitPercent(
  total: number,
  percents: Record<string, number>,
  order: string[],
): Record<string, number> {
  const ids = order.filter((id) => (percents[id] ?? 0) > 0);
  const out: Record<string, number> = {};
  const fracs: { id: string; frac: number; idx: number }[] = [];
  let given = 0;
  ids.forEach((id, idx) => {
    const raw = total * percents[id];
    const cents = Math.floor(raw / 10000);
    out[id] = cents;
    given += cents;
    fracs.push({ id, frac: raw % 10000, idx });
  });
  let rest = total - given;
  fracs.sort((a, b) => b.frac - a.frac || a.idx - b.idx);
  for (let i = 0; rest > 0 && fracs.length > 0; i = (i + 1) % fracs.length) {
    out[fracs[i].id]++;
    rest--;
  }
  return out;
}

export type SplitCheck = { ok: true } | { ok: false; message: string };

/** Confere se a divisão fecha com o valor do gasto. */
export function checkSplit(total: number, split: Split): SplitCheck {
  if (split.mode === "equal") {
    return split.participants.length > 0
      ? { ok: true }
      : { ok: false, message: "Marque pelo menos uma pessoa" };
  }
  if (split.mode === "exact") {
    const sum = Object.values(split.shares).reduce((a, b) => a + b, 0);
    if (sum === total) return { ok: true };
    return { ok: false, message: sum < total ? "falta" : "passou" };
  }
  const sum = Object.values(split.percents).reduce((a, b) => a + b, 0);
  if (sum === 10000) return { ok: true };
  return { ok: false, message: sum < 10000 ? "falta" : "passou" };
}

/** Quanto cada pessoa deve deste gasto, em centavos. */
export function expenseShares(expense: Expense, order: string[]): Record<string, number> {
  const { split, amountCents } = expense;
  if (split.mode === "equal") {
    const ids = order.filter((id) => split.participants.includes(id));
    return splitEqual(amountCents, ids);
  }
  if (split.mode === "exact") {
    const out: Record<string, number> = {};
    for (const id of order) if (split.shares[id]) out[id] = split.shares[id];
    return out;
  }
  return splitPercent(amountCents, split.percents, order);
}
