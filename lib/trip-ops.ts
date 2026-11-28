// Mudanças na viagem como funções puras. Usadas pela versão local da camada de dados
// e espelhadas pelas funções do banco (supabase/schema.sql).
import type { Expense, Person, Trip } from "./types";

export function applyUpsertExpense(t: Trip, expense: Expense): Trip {
  const exists = t.expenses.some((e) => e.id === expense.id);
  return {
    ...t,
    paid: {}, // mudou a conta: os "pago" antigos não valem mais
    closedAt: undefined,
    expenses: exists ? t.expenses.map((e) => (e.id === expense.id ? expense : e)) : [...t.expenses, expense],
  };
}

export function applyDeleteExpense(t: Trip, expenseId: string): Trip {
  return { ...t, paid: {}, closedAt: undefined, expenses: t.expenses.filter((e) => e.id !== expenseId) };
}

export function applyUpdatePerson(t: Trip, person: Person): Trip {
  return { ...t, people: t.people.map((p) => (p.id === person.id ? person : p)) };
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
