// Dinheiro sempre em centavos inteiros.

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

/** 123456 -> "R$ 1.234,56" (com espaço normal, não o espaço especial do Intl) */
export function formatBRL(cents: number): string {
  return brl.format(cents / 100).replace(/ /g, " ");
}

/**
 * Lê o que a pessoa digitou ("1.234,56", "1234,5", "R$ 10", "10.50") e devolve centavos.
 * Devolve null se não for um valor válido.
 */
export function parseBRL(input: string): number | null {
  let s = input.replace(/R\$|\s/g, "").trim();
  if (!s) return null;
  if (s.includes(",")) {
    // padrão brasileiro: ponto é milhar, vírgula é decimal
    s = s.replace(/\./g, "").replace(",", ".");
  } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
    // "1.000" = mil
    s = s.replace(/\./g, "");
  }
  if (!/^\d+(\.\d{0,2})?$/.test(s)) return null;
  const [int, dec = ""] = s.split(".");
  return Number(int) * 100 + Number((dec + "00").slice(0, 2));
}

/** Centavos -> texto para campo de digitação: 38250 -> "382,50" */
export function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2).replace(".", ",");
}

/** Pontos-base (10000 = 100%) -> "33,33" */
export function bpToInput(bp: number): string {
  return (bp / 100).toFixed(2).replace(".", ",").replace(/,00$/, "");
}

/** "33,33" ou "25" -> pontos-base. null se inválido. */
export function parsePercent(input: string): number | null {
  const s = input.replace("%", "").replace(",", ".").trim();
  if (!s) return null;
  if (!/^\d+(\.\d{0,2})?$/.test(s)) return null;
  const [int, dec = ""] = s.split(".");
  return Number(int) * 100 + Number((dec + "00").slice(0, 2));
}
