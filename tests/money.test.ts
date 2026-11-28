import { describe, expect, it } from "vitest";
import { formatBRL, parseBRL, parsePercent } from "@/lib/money";

describe("formatBRL", () => {
  it("formata em reais", () => {
    expect(formatBRL(123456)).toBe("R$ 1.234,56");
    expect(formatBRL(5)).toBe("R$ 0,05");
    expect(formatBRL(38250)).toBe("R$ 382,50");
  });
});

describe("parseBRL", () => {
  it("entende o jeito brasileiro de digitar", () => {
    expect(parseBRL("1.234,56")).toBe(123456);
    expect(parseBRL("R$ 10")).toBe(1000);
    expect(parseBRL("382,5")).toBe(38250);
    expect(parseBRL("10.50")).toBe(1050);
    expect(parseBRL("1.000")).toBe(100000);
  });
  it("recusa lixo", () => {
    expect(parseBRL("")).toBeNull();
    expect(parseBRL("abc")).toBeNull();
    expect(parseBRL("1,234")).toBeNull();
  });
});

describe("parsePercent", () => {
  it("vira pontos-base", () => {
    expect(parsePercent("25")).toBe(2500);
    expect(parsePercent("33,33")).toBe(3333);
    expect(parsePercent("12,5%")).toBe(1250);
  });
});
