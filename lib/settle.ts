import { expenseShares } from "./split";
import type { Transfer, Trip } from "./types";

/**
 * Saldo de cada pessoa em centavos: quanto pagou menos quanto deve.
 * Positivo = recebe. Negativo = deve.
 */
export function balances(trip: Trip): Record<string, number> {
  const order = trip.people.map((p) => p.id);
  const bal: Record<string, number> = Object.fromEntries(order.map((id) => [id, 0]));
  for (const e of trip.expenses) {
    bal[e.payerId] = (bal[e.payerId] ?? 0) + e.amountCents;
    const shares = expenseShares(e, order);
    for (const [id, cents] of Object.entries(shares)) bal[id] = (bal[id] ?? 0) - cents;
  }
  return bal;
}

export function totalSpent(trip: Trip): number {
  return trip.expenses.reduce((sum, e) => sum + e.amountCents, 0);
}

/**
 * Menor número de transferências (guloso): o maior devedor paga ao maior
 * credor o que der, e repete até zerar. Empates seguem a ordem das pessoas.
 */
export function settle(trip: Trip): Transfer[] {
  const order = trip.people.map((p) => p.id);
  const bal = balances(trip);
  const transfers: Transfer[] = [];
  const pick = (sign: 1 | -1) => {
    let best: string | null = null;
    for (const id of order) {
      const v = bal[id] * sign;
      if (v > 0 && (best === null || v > bal[best] * sign)) best = id;
    }
    return best;
  };
  for (;;) {
    const debtor = pick(-1);
    const creditor = pick(1);
    if (!debtor || !creditor) break;
    const amount = Math.min(-bal[debtor], bal[creditor]);
    transfers.push({ fromId: debtor, toId: creditor, amountCents: amount });
    bal[debtor] += amount;
    bal[creditor] -= amount;
  }
  return transfers;
}

export function transferKey(t: Pick<Transfer, "fromId" | "toId">): string {
  return `${t.fromId}>${t.toId}`;
}
