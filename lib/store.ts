// Camada de dados única do app.
// Na Fase 1 tudo fica no navegador (localStorage). Na Fase 2 basta criar outra
// implementação de `TripStore` (ex.: Supabase) e trocar a linha `export const store`.

import type { Expense, Person, Trip } from "./types";

export interface TripStore {
  getTrip(id: string): Promise<Trip | null>;
  saveTrip(trip: Trip): Promise<void>;
  deleteTrip(id: string): Promise<void>;
  listTrips(): Promise<Trip[]>;
  /** Quem sou eu nesta viagem (fica só neste aparelho). */
  getMe(tripId: string): Promise<string | null>;
  setMe(tripId: string, personId: string | null): Promise<void>;
  /** Avisa quando algo mudou (inclusive em outra aba). */
  subscribe(listener: () => void): () => void;
}

const TRIP_PREFIX = "racha:trip:";
const ME_PREFIX = "racha:me:";

function createLocalStore(): TripStore {
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((l) => l());
  const ls = () => (typeof window === "undefined" ? null : window.localStorage);

  if (typeof window !== "undefined") {
    window.addEventListener("storage", (e) => {
      if (e.key?.startsWith("racha:")) emit();
    });
  }

  return {
    async getTrip(id) {
      const raw = ls()?.getItem(TRIP_PREFIX + id);
      return raw ? (JSON.parse(raw) as Trip) : null;
    },
    async saveTrip(trip) {
      ls()?.setItem(TRIP_PREFIX + trip.id, JSON.stringify(trip));
      emit();
    },
    async deleteTrip(id) {
      ls()?.removeItem(TRIP_PREFIX + id);
      ls()?.removeItem(ME_PREFIX + id);
      emit();
    },
    async listTrips() {
      const s = ls();
      if (!s) return [];
      const trips: Trip[] = [];
      for (let i = 0; i < s.length; i++) {
        const k = s.key(i);
        if (k?.startsWith(TRIP_PREFIX)) trips.push(JSON.parse(s.getItem(k)!) as Trip);
      }
      return trips.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
    async getMe(tripId) {
      return ls()?.getItem(ME_PREFIX + tripId) ?? null;
    },
    async setMe(tripId, personId) {
      if (personId) ls()?.setItem(ME_PREFIX + tripId, personId);
      else ls()?.removeItem(ME_PREFIX + tripId);
      emit();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export const store: TripStore = createLocalStore();

// Atalhos usados pelas telas. Todos passam por `store`.

async function update(tripId: string, change: (t: Trip) => Trip): Promise<Trip> {
  const trip = await store.getTrip(tripId);
  if (!trip) throw new Error("Viagem não encontrada");
  const next = change(trip);
  await store.saveTrip(next);
  return next;
}

export const upsertExpense = (tripId: string, expense: Expense) =>
  update(tripId, (t) => {
    const exists = t.expenses.some((e) => e.id === expense.id);
    return {
      ...t,
      paid: {}, // mudou a conta: os "pago" antigos não valem mais
      closedAt: undefined,
      expenses: exists ? t.expenses.map((e) => (e.id === expense.id ? expense : e)) : [...t.expenses, expense],
    };
  });

export const deleteExpense = (tripId: string, expenseId: string) =>
  update(tripId, (t) => ({ ...t, paid: {}, closedAt: undefined, expenses: t.expenses.filter((e) => e.id !== expenseId) }));

export const updatePerson = (tripId: string, person: Person) =>
  update(tripId, (t) => ({ ...t, people: t.people.map((p) => (p.id === person.id ? person : p)) }));

export const setPaid = (tripId: string, key: string, paid: boolean) =>
  update(tripId, (t) => ({ ...t, paid: { ...t.paid, [key]: paid } }));

export const closeTrip = (tripId: string) =>
  update(tripId, (t) => ({ ...t, closedAt: new Date().toISOString() }));
