import { describe, expect, it } from "vitest";
import { applyDeleteExpense, applySetPaid, applyUpsertExpense } from "@/lib/trip-ops";
import { sampleTrip } from "@/lib/sample";

describe("mudanças na viagem", () => {
  it("lançar ou editar gasto zera os pagos e reabre a conta", () => {
    const t = { ...sampleTrip(), paid: { "gabi>bruna": true }, closedAt: "2026-11-28T00:00:00Z" };
    const e = { ...t.expenses[0], amountCents: 90000 };
    const next = applyUpsertExpense(t, e);
    expect(next.paid).toEqual({});
    expect(next.closedAt).toBeUndefined();
    expect(next.expenses).toHaveLength(4);
    expect(next.expenses[0].amountCents).toBe(90000);
  });
  it("apagar gasto", () => {
    expect(applyDeleteExpense(sampleTrip(), "casa").expenses).toHaveLength(3);
  });
  it("marcar e desmarcar pago", () => {
    const t = applySetPaid(sampleTrip(), "gabi>bruna", true);
    expect(t.paid).toEqual({ "gabi>bruna": true });
    expect(applySetPaid(t, "gabi>bruna", false).paid).toEqual({});
  });
});
