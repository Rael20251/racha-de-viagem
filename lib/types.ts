// Tipos de dados do Racha da Viagem.
// Todo valor em dinheiro é guardado em CENTAVOS inteiros (ex.: R$ 12,34 = 1234).

export type TripKind = "viagem" | "casa" | "churrasco" | "role";

export type PixKeyType = "cpf" | "celular" | "email" | "aleatoria";

export interface Person {
  id: string;
  name: string;
  pixKey?: string;
  pixKeyType?: PixKeyType;
  /** a chave foi cadastrada por um aparelho e só ele pode trocar */
  pixLocked?: boolean;
  /** quando a chave foi trocada depois de cadastrada (aviso para quem vai pagar) */
  pixChangedAt?: string;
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
  /** foto da nota: endereço da imagem (ou data URL quando só no aparelho) */
  receipt?: string;
  createdAt: string;
  /** quem lançou e quem editou por último (id da pessoa) */
  createdBy?: string;
  updatedBy?: string;
  updatedAt?: string;
  /** gasto em outra moeda: código (USD, EUR...), valor original em centavos e cotação × 1.000.000.
   *  amountCents continua sendo o valor em reais, usado em todas as contas. */
  currency?: string;
  originalCents?: number;
  rateE6?: number;
  /** só no aparelho: lançado sem internet, ainda não subiu */
  pending?: boolean;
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
  /** só nas viagens que vieram da nuvem */
  updatedAt?: string;
  /** Vem da nuvem quando quem está usando tem conta */
  meId?: string;
  isCreator?: boolean;
  /** pessoas que são deste celular/conta (vem da nuvem) */
  mine?: string[];
}

export interface LogEntry {
  at: string;
  who?: string;
  action: string;
  detail?: Record<string, unknown>;
}

export interface Transfer {
  fromId: string;
  toId: string;
  amountCents: number;
}
