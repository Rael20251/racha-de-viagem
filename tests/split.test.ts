import { describe, expect, it } from "vitest";
import { checkSplit, splitEqual, splitPercent } from "@/lib/split";

describe("splitEqual", () => {
  it("R$ 100 por 3 = 33,34 + 33,33 + 33,33", () => {
    expect(splitEqual(10000, ["a", "b", "c"])).toEqual({ a: 3334, b: 3333, c: 3333 });
  });
  it("soma sempre fecha com o total", () => {
    for (const total of [1, 7, 999, 25000, 100001]) {
      for (let n = 1; n <= 7; n++) {
        const ids = Array.from({ length: n }, (_, i) => `p${i}`);
        const parts = Object.values(splitEqual(total, ids));
        expect(parts.reduce((a, b) => a + b, 0)).toBe(total);
        expect(Math.max(...parts) - Math.min(...parts)).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe("splitPercent", () => {
  it("divide por porcentagem sem perder centavo", () => {
    const r = splitPercent(10000, { a: 3333, b: 3333, c: 3334 }, ["a", "b", "c"]);
    expect(r.a + r.b + r.c).toBe(10000);
    expect(r).toEqual({ a: 3333, b: 3333, c: 3334 });
  });
  it("distribui as sobras de forma determinística", () => {
    const r = splitPercent(100, { a: 3333, b: 3333, c: 3334 }, ["a", "b", "c"]);
    expect(r.a + r.b + r.c).toBe(100);
    expect(splitPercent(100, { a: 3333, b: 3333, c: 3334 }, ["a", "b", "c"])).toEqual(r);
  });
});

describe("checkSplit", () => {
  it("valor exato precisa fechar", () => {
    expect(checkSplit(1000, { mode: "exact", shares: { a: 500, b: 500 } }).ok).toBe(true);
    expect(checkSplit(1000, { mode: "exact", shares: { a: 500 } }).ok).toBe(false);
  });
  it("porcentagem precisa dar 100%", () => {
    expect(checkSplit(1000, { mode: "percent", percents: { a: 5000, b: 5000 } }).ok).toBe(true);
    expect(checkSplit(1000, { mode: "percent", percents: { a: 5000 } }).ok).toBe(false);
  });
});
