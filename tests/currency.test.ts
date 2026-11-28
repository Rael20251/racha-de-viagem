import { describe, expect, it } from "vitest";
import { formatMoney, parseRate, rateToInput, toBRLCents } from "@/lib/currency";

describe("moedas", () => {
  it("converte para reais arredondando o centavo", () => {
    expect(toBRLCents(4000, 5_500_000)).toBe(22000); // US$ 40 a R$ 5,50
    expect(toBRLCents(1000, 5_432_100)).toBe(5432); // US$ 10 a 5,4321 = R$ 54,321
    expect(toBRLCents(1000, 5_432_500)).toBe(5433); // meio centavo arredonda para cima
  });
  it("lê a cotação", () => {
    expect(parseRate("5,4321")).toBe(5_432_100);
    expect(parseRate("0.0055")).toBe(5_500);
    expect(parseRate("abc")).toBeNull();
    expect(rateToInput(5_432_100)).toBe("5,4321");
    expect(rateToInput(5_000_000)).toBe("5");
  });
  it("formata outras moedas", () => {
    expect(formatMoney(4000, "USD")).toBe("US$ 40,00");
    expect(formatMoney(12345, "EUR")).toBe("€ 123,45");
  });
});
