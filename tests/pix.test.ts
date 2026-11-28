import { describe, expect, it } from "vitest";
import { buildPixCode, crc16, isValidPixKey, normalizePixKey, sanitize } from "@/lib/pix";

describe("crc16", () => {
  it("bate com o valor de referência do CRC-16/CCITT-FALSE", () => {
    expect(crc16("123456789")).toBe("29B1");
  });
});

describe("buildPixCode", () => {
  it("gera o exemplo oficial do manual do BR Code", () => {
    const code = buildPixCode({
      key: "123e4567-e12b-12d1-a456-426655440000",
      name: "Fulano de Tal",
      city: "BRASILIA",
    });
    expect(code).toBe(
      "00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***63041D3D",
    );
  });

  it("inclui o valor com ponto e 2 casas", () => {
    const code = buildPixCode({ key: "bruna@email.com", name: "Bruna", city: "Sao Paulo", amountCents: 38250 });
    expect(code).toContain("5406382.50");
    expect(code.startsWith("000201")).toBe(true);
    // o CRC no fim confere com o resto do código
    expect(crc16(code.slice(0, -4))).toBe(code.slice(-4));
  });

  it("tira acentos do nome e da cidade", () => {
    const code = buildPixCode({ key: "x@y.com", name: "Conceição Araújo", city: "São Paulo", amountCents: 100 });
    expect(code).toContain("5916Conceicao Araujo");
    expect(code).toContain("6009Sao Paulo");
  });
});

describe("chaves Pix", () => {
  it("normaliza celular para +55", () => {
    expect(normalizePixKey("(11) 98765-4321", "celular")).toBe("+5511987654321");
    expect(isValidPixKey("(11) 98765-4321", "celular")).toBe(true);
  });
  it("CPF só com números", () => {
    expect(normalizePixKey("123.456.789-09", "cpf")).toBe("12345678909");
    expect(isValidPixKey("123.456.789-09", "cpf")).toBe(true);
  });
  it("e-mail", () => {
    expect(isValidPixKey("Bruna@Email.com", "email")).toBe(true);
    expect(isValidPixKey("bruna", "email")).toBe(false);
  });
  it("sanitize corta no tamanho", () => {
    expect(sanitize("a".repeat(30), 25)).toHaveLength(25);
  });
});
