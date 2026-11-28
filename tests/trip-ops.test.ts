import { describe, expect, it } from "vitest";
import { applyAddPerson, applyReopen, isLocked, applyDeleteExpense, applyRemovePerson, applyRenamePerson, applySetPaid, applySetPix, applyUpsertExpense } from "@/lib/trip-ops";
import { sampleTrip } from "@/lib/sample";

describe("mudanças na viagem", () => {
  it("durante o acerto os gastos ficam travados até reabrir", () => {
    const t = { ...sampleTrip(), paid: { "gabi>bruna": true }, closedAt: "2026-11-28T00:00:00Z" };
    const e = { ...t.expenses[0], amountCents: 90000 };
    expect(isLocked(t)).toBe(true);
    expect(() => applyUpsertExpense(t, e)).toThrow(/Reabrir/);
    expect(() => applyDeleteExpense(t, "casa")).toThrow(/Reabrir/);
    const open = applyReopen(t);
    expect(open.paid).toEqual({});
    expect(open.closedAt).toBeUndefined();
    const next = applyUpsertExpense(open, e);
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

describe("pessoas e autoria", () => {
  it("guarda quem lançou e quem editou", () => {
    const t = sampleTrip();
    const novo = { ...t.expenses[0], id: "novo" };
    const t1 = applyUpsertExpense(t, novo, "gabi");
    expect(t1.expenses.find((e) => e.id === "novo")?.createdBy).toBe("gabi");
    const t2 = applyUpsertExpense(t1, { ...novo, amountCents: 500 }, "dora");
    const e = t2.expenses.find((x) => x.id === "novo")!;
    expect(e.createdBy).toBe("gabi");
    expect(e.updatedBy).toBe("dora");
  });
  it("não deixa nome repetido", () => {
    expect(() => applyAddPerson(sampleTrip(), { id: "x", name: " bruna " })).toThrow(/apelido/);
    expect(applyAddPerson(sampleTrip(), { id: "x", name: "Edu" }).people).toHaveLength(6);
    expect(() => applyRenamePerson(sampleTrip(), "gabi", "Dora")).toThrow(/apelido/);
  });
  it("só tira quem não está em nenhum gasto", () => {
    expect(() => applyRemovePerson(sampleTrip(), "dora")).toThrow(/gasto/);
    const t = applyAddPerson(sampleTrip(), { id: "x", name: "Edu" });
    expect(applyRemovePerson(t, "x").people).toHaveLength(5);
  });
  it("marca quando a chave Pix muda", () => {
    const t = applySetPix(sampleTrip(), "bruna", "bruna@email.com", "email");
    expect(t.people[0].pixChangedAt).toBeUndefined();
    const t2 = applySetPix(t, "bruna", "outra@email.com", "email");
    expect(t2.people[0].pixChangedAt).toBeDefined();
  });
});
