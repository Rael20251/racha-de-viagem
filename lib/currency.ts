// Gastos em outra moeda. As contas são sempre em reais (centavos inteiros);
// a moeda original fica guardada só para mostrar.

export const CURRENCIES = [
  { code: "BRL", label: "Real", symbol: "R$" },
  { code: "USD", label: "Dólar", symbol: "US$" },
  { code: "EUR", label: "Euro", symbol: "€" },
  { code: "GBP", label: "Libra", symbol: "£" },
  { code: "ARS", label: "Peso argentino", symbol: "ARS" },
  { code: "CLP", label: "Peso chileno", symbol: "CLP" },
  { code: "UYU", label: "Peso uruguaio", symbol: "UYU" },
  { code: "MXN", label: "Peso mexicano", symbol: "MXN" },
  { code: "CAD", label: "Dólar canadense", symbol: "CA$" },
] as const;

export type CurrencyCode = (typeof CURRENCIES)[number]["code"];

/** Converte para centavos de real: original (centavos da moeda) × cotação (× 1.000.000), arredondado. */
export function toBRLCents(originalCents: number, rateE6: number): number {
  // BigInt evita erro de arredondamento com números grandes
  const num = BigInt(Math.round(originalCents)) * BigInt(Math.round(rateE6));
  const den = BigInt(1_000_000);
  return Number((num + den / BigInt(2)) / den);
}

/** "5,4321" -> 5432100 (cotação × 1.000.000). null se inválido. */
export function parseRate(input: string): number | null {
  const s = input.replace(/\s/g, "").replace(",", ".");
  if (!/^\d+(\.\d{0,6})?$/.test(s)) return null;
  const [int, dec = ""] = s.split(".");
  const v = Number(int) * 1_000_000 + Number((dec + "000000").slice(0, 6));
  return v > 0 ? v : null;
}

/** 5432100 -> "5,4321" */
export function rateToInput(rateE6: number): string {
  return (rateE6 / 1_000_000).toFixed(4).replace(/0+$/, "").replace(/\.$/, "").replace(".", ",");
}

export function formatMoney(cents: number, currency: string): string {
  try {
    return new Intl.NumberFormat("pt-BR", { style: "currency", currency })
      .format(cents / 100)
      .replace(/ /g, " ");
  } catch {
    return `${currency} ${(cents / 100).toFixed(2)}`;
  }
}

/** Busca a cotação do dia (AwesomeAPI). Devolve cotação × 1.000.000, ou null se não conseguir. */
export async function fetchRate(code: string): Promise<number | null> {
  if (code === "BRL") return 1_000_000;
  try {
    const res = await fetch(`https://economia.awesomeapi.com.br/json/last/${code}-BRL`);
    if (!res.ok) return null;
    const data = (await res.json()) as Record<string, { bid?: string }>;
    const bid = data[`${code}BRL`]?.bid;
    return bid ? parseRate(bid) : null;
  } catch {
    return null;
  }
}
