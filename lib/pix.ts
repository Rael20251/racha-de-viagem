// Pix "copia e cola" estático no padrão BR Code (EMV QRCPS-MPM) do Banco Central.
// O dinheiro vai direto para a chave da pessoa: o app nunca toca no dinheiro.

import type { PixKeyType } from "./types";

/** Campo EMV: ID (2 dígitos) + tamanho (2 dígitos) + valor. */
function field(id: string, value: string): string {
  const len = value.length;
  if (len > 99) throw new Error(`Campo ${id} grande demais`);
  return id + String(len).padStart(2, "0") + value;
}

/** CRC16-CCITT (polinômio 0x1021, valor inicial 0xFFFF), em 4 dígitos hexadecimais. */
export function crc16(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) {
      crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1;
      crc &= 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

/** Tira acentos e caracteres fora do básico, como os bancos esperam. */
export function sanitize(text: string, max: number): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9 .\-]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)
    .trim();
}

/** Deixa a chave no formato que o Pix aceita. */
export function normalizePixKey(key: string, type?: PixKeyType): string {
  const k = key.trim();
  const digits = k.replace(/\D/g, "");
  switch (type) {
    case "cpf":
      return digits;
    case "celular":
      if (k.startsWith("+")) return "+" + digits;
      return "+" + (digits.length <= 11 ? "55" + digits : digits);
    case "email":
      return k.toLowerCase();
    default:
      return k;
  }
}

/** Confere se a chave parece válida para o tipo escolhido. */
export function isValidPixKey(key: string, type: PixKeyType): boolean {
  const k = normalizePixKey(key, type);
  switch (type) {
    case "cpf":
      return /^\d{11}$/.test(k) || /^\d{14}$/.test(k); // CPF ou CNPJ
    case "celular":
      return /^\+55\d{10,11}$/.test(k);
    case "email":
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(k) && k.length <= 77;
    case "aleatoria":
      return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(k);
  }
}

export interface PixParams {
  key: string;
  name: string;
  city: string;
  /** valor em centavos; 0 ou vazio = a pessoa digita o valor no banco */
  amountCents?: number;
  /** identificador da cobrança (até 25 letras/números). Padrão: "***" */
  txid?: string;
  description?: string;
}

/** Monta o código Pix copia e cola. */
export function buildPixCode(p: PixParams): string {
  const gui = field("00", "br.gov.bcb.pix");
  const key = field("01", p.key);
  const desc = p.description ? field("02", sanitize(p.description, 40)) : "";
  const merchantAccount = field("26", gui + key + desc);

  const amount =
    p.amountCents && p.amountCents > 0 ? field("54", (p.amountCents / 100).toFixed(2)) : "";

  const txid = (p.txid ?? "***").replace(/[^A-Za-z0-9*]/g, "").slice(0, 25) || "***";

  const payload =
    field("00", "01") +
    merchantAccount +
    field("52", "0000") +
    field("53", "986") +
    amount +
    field("58", "BR") +
    field("59", sanitize(p.name, 25) || "RECEBEDOR") +
    field("60", sanitize(p.city, 15) || "BRASIL") +
    field("62", field("05", txid)) +
    "6304";

  return payload + crc16(payload);
}
