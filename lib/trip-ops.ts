// Mudanças na viagem como funções puras. Usadas pela versão local da camada de dados
// e espelhadas pelas funções do banco (supabase/migrations).
import type { Expense, Person, PixKeyType, Trip, TripKind } from "./types";

export const LOCKED_MESSAGE =
  'A conta já está no acerto. Para mudar os gastos, toque em "Reabrir a conta" (os Pix marcados como pagos voltam a zero)';

/** Travada: algum Pix já foi marcado como pago ou a conta foi fechada. */
export function isLocked(t: Trip): boolean {
  return !!t.closedAt || Object.values(t.paid).some(Boolean);
}

export function applyReopen(t: Trip): Trip {
  return { ...t, paid: {}, closedAt: undefined };
}

export function applyUpsertExpense(t: Trip, expense: Expense, by?: string): Trip {
  if (isLocked(t)) throw new Error(LOCKED_MESSAGE);
  const old = t.expenses.find((e) => e.id === expense.id);
  const now = new Date().toISOString();
  const next: Expense = old
    ? { ...expense, createdBy: old.createdBy, createdAt: old.createdAt, updatedBy: by, updatedAt: now }
    : { ...expense, createdBy: by, updatedBy: undefined, updatedAt: undefined };
  return {
    ...t,
    paid: {}, // mudou a conta: os "pago" antigos não valem mais
    closedAt: undefined,
    expenses: old ? t.expenses.map((e) => (e.id === expense.id ? next : e)) : [...t.expenses, next],
  };
}

export function applyDeleteExpense(t: Trip, expenseId: string): Trip {
  if (isLocked(t)) throw new Error(LOCKED_MESSAGE);
  return { ...t, paid: {}, closedAt: undefined, expenses: t.expenses.filter((e) => e.id !== expenseId) };
}

export function applySetPaid(t: Trip, key: string, paid: boolean): Trip {
  const next = { ...t.paid };
  if (paid) next[key] = true;
  else delete next[key];
  return { ...t, paid: next };
}

export function applyClose(t: Trip): Trip {
  return { ...t, closedAt: new Date().toISOString() };
}

export interface TripFields {
  name: string;
  kind: TripKind;
  startDate?: string;
  endDate?: string;
}

export function applyUpdateTrip(t: Trip, f: TripFields): Trip {
  return { ...t, name: f.name.trim() || t.name, kind: f.kind, startDate: f.startDate || undefined, endDate: f.endDate || undefined };
}

const sameName = (a: string, b: string) => a.trim().toLocaleLowerCase("pt-BR") === b.trim().toLocaleLowerCase("pt-BR");

export function applyAddPerson(t: Trip, person: Person): Trip {
  if (t.people.length >= 50) throw new Error("Pessoas demais");
  if (t.people.some((p) => sameName(p.name, person.name)))
    throw new Error("Já tem alguém com esse nome. Use um apelido para diferenciar");
  return { ...t, people: [...t.people, { id: person.id, name: person.name.trim() }] };
}

export function applyRenamePerson(t: Trip, personId: string, name: string): Trip {
  if (t.people.some((p) => p.id !== personId && sameName(p.name, name)))
    throw new Error("Já tem alguém com esse nome. Use um apelido para diferenciar");
  return { ...t, people: t.people.map((p) => (p.id === personId ? { ...p, name: name.trim() } : p)) };
}

/** A pessoa aparece em algum gasto (pagou ou divide)? */
export function personInUse(t: Trip, personId: string): boolean {
  return t.expenses.some((e) => {
    if (e.payerId === personId) return true;
    const s = e.split;
    if (s.mode === "equal") return s.participants.includes(personId);
    if (s.mode === "exact") return personId in s.shares;
    return personId in s.percents;
  });
}

export function applyRemovePerson(t: Trip, personId: string): Trip {
  if (personInUse(t, personId)) throw new Error("Essa pessoa já está em algum gasto. Tire ela dos gastos primeiro");
  if (t.people.length <= 2) throw new Error("A viagem precisa de pelo menos 2 pessoas");
  return { ...t, people: t.people.filter((p) => p.id !== personId) };
}

export function applySetPix(t: Trip, personId: string, key?: string, type?: PixKeyType): Trip {
  return {
    ...t,
    people: t.people.map((p) =>
      p.id === personId
        ? {
            ...p,
            pixKey: key || undefined,
            pixKeyType: key ? type : undefined,
            pixChangedAt: p.pixKey && p.pixKey !== key ? new Date().toISOString() : p.pixChangedAt,
          }
        : p,
    ),
  };
}
