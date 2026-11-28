// Camada de dados única do app. As telas só falam com `store`.
// - Com o Supabase configurado (NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY),
//   as viagens ficam na nuvem e todo mundo com o link vê a mesma viagem.
// - Sem ele (ex.: rodando local sem configurar), tudo fica só no navegador.
// A viagem de exemplo fica sempre só no aparelho.

import type { Expense, Person, Trip } from "./types";
import { createLocalStore } from "./store-local";
import { createSupabaseStore } from "./store-supabase";
import { SAMPLE_TRIP_ID } from "./sample";

export interface TripStore {
  getTrip(id: string): Promise<Trip | null>;
  /** Viagens que este aparelho já abriu ou criou. */
  listTrips(): Promise<Trip[]>;
  createTrip(trip: Trip): Promise<void>;
  upsertExpense(tripId: string, expense: Expense): Promise<void>;
  deleteExpense(tripId: string, expenseId: string): Promise<void>;
  updatePerson(tripId: string, person: Person): Promise<void>;
  setPaid(tripId: string, key: string, paid: boolean): Promise<void>;
  closeTrip(tripId: string): Promise<void>;
  /** Avisa quando algo mudou. Com tripId, também escuta mudanças feitas pelos amigos. */
  subscribe(listener: () => void, tripId?: string): () => void;
}

const local = createLocalStore();
const cloud = createSupabaseStore(local);

/** true quando as viagens são compartilhadas pela nuvem */
export const isCloud = cloud !== null;

const pick = (tripId: string): TripStore => (cloud && tripId !== SAMPLE_TRIP_ID ? cloud : local);

export const store: TripStore = {
  getTrip: (id) => pick(id).getTrip(id),
  async listTrips() {
    if (!cloud) return local.listTrips();
    const [mine, sample] = await Promise.all([cloud.listTrips(), local.getTrip(SAMPLE_TRIP_ID)]);
    return sample ? [...mine, sample] : mine;
  },
  createTrip: (t) => pick(t.id).createTrip(t),
  upsertExpense: (id, e) => pick(id).upsertExpense(id, e),
  deleteExpense: (id, eid) => pick(id).deleteExpense(id, eid),
  updatePerson: (id, p) => pick(id).updatePerson(id, p),
  setPaid: (id, k, v) => pick(id).setPaid(id, k, v),
  closeTrip: (id) => pick(id).closeTrip(id),
  subscribe(listener, tripId) {
    const offs = [local.subscribe(listener, tripId)];
    if (cloud && tripId !== SAMPLE_TRIP_ID) offs.push(cloud.subscribe(listener, tripId));
    return () => offs.forEach((off) => off());
  },
};

// "Quem sou eu" fica sempre só neste aparelho.
const ME_PREFIX = "racha:me:";
const meListeners = new Set<() => void>();

export const me = {
  async get(tripId: string): Promise<string | null> {
    try {
      return localStorage.getItem(ME_PREFIX + tripId);
    } catch {
      return null;
    }
  },
  async set(tripId: string, personId: string | null) {
    try {
      if (personId) localStorage.setItem(ME_PREFIX + tripId, personId);
      else localStorage.removeItem(ME_PREFIX + tripId);
    } catch {}
    meListeners.forEach((l) => l());
  },
  subscribe(listener: () => void) {
    meListeners.add(listener);
    return () => meListeners.delete(listener);
  },
};

// Atalhos usados pelas telas
export const upsertExpense = store.upsertExpense;
export const deleteExpense = store.deleteExpense;
export const updatePerson = store.updatePerson;
export const setPaid = store.setPaid;
export const closeTrip = store.closeTrip;
