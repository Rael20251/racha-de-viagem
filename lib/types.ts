// Tipos de dados do Racha da Viagem.
// Todo valor em dinheiro é guardado em CENTAVOS inteiros (ex.: R$ 12,34 = 1234).

export type TripKind = "viagem" | "casa" | "churrasco" | "role";

export type PixKeyType = "cpf" | "celular" | "email" | "aleatoria";

export interface Person {
  id: string;
  name: string;
  pixKey?: string;
  pixKeyType?: PixKeyType;
}

/** Como um gasto é dividido. */
export type Split =
  | { mode: "equal"; participants: string[] }
  /** valor exato em centavos por pessoa */
  | { mode: "exact"; shares: Record<string, number> }
  /** porcentagem em pontos-base: 10000 = 100%, 2550 = 25,5% */
  | { mode: "percent"; percents: Record<string, number> };

export interface Expense {
  id: string;
  description: string;
  amountCents: number;
  payerId: string;
  split: Split;
  /** foto da nota (data URL), opcional */
  receipt?: string;
  createdAt: string;
}

export interface Trip {
  id: string;
  name: string;
  kind: TripKind;
  startDate?: string;
  endDate?: string;
  people: Person[];
  expenses: Expense[];
  /** transferências marcadas como pagas, pela chave "deQuem>paraQuem" */
  paid: Record<string, boolean>;
  closedAt?: string;
  createdAt: string;
}

export interface Transfer {
  fromId: string;
  toId: string;
  amountCents: number;
}
