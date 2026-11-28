import { describe, expect, it } from "vitest";
import { balances, settle, totalSpent } from "@/lib/settle";
import { sampleTrip } from "@/lib/sample";

describe("exemplo: Casa de fim de semana", () => {
  const trip = sampleTrip();

  it("total gasto é R$ 1.850", () => {
    expect(totalSpent(trip)).toBe(185000);
  });

  it("saldos de cada pessoa", () => {
    expect(balances(trip)).toEqual({
      bruna: 81750,
      amanda: 1750,
      alice: -13250,
      gabi: -38250,
      dora: -32000,
    });
  });

  it("Fechar a conta dá exatamente as 4 transferências esperadas", () => {
    expect(settle(trip)).toEqual([
      { fromId: "gabi", toId: "bruna", amountCents: 38250 },
      { fromId: "dora", toId: "bruna", amountCents: 32000 },
      { fromId: "alice", toId: "bruna", amountCents: 11500 },
      { fromId: "alice", toId: "amanda", amountCents: 1750 },
    ]);
  });
});

describe("settle", () => {
  it("sem gastos não tem transferência", () => {
    expect(settle({ ...sampleTrip(), expenses: [] })).toEqual([]);
  });
  it("todo mundo fica zerado depois das transferências", () => {
    const trip = sampleTrip();
    const bal = balances(trip);
    for (const t of settle(trip)) {
      bal[t.fromId] += t.amountCents;
      bal[t.toId] -= t.amountCents;
    }
    expect(Object.values(bal).every((v) => v === 0)).toBe(true);
  });
});
