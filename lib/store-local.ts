// Versão "só no navegador" da camada de dados (localStorage).
import type { TripStore } from "./store";
import type { Trip } from "./types";
import {
  applyClose,
  applyDeleteExpense,
  applySetPaid,
  applyUpdatePerson,
  applyUpsertExpense,
} from "./trip-ops";

export const TRIP_PREFIX = "racha:trip:";

export interface LocalStore extends TripStore {
  /** guarda a viagem inteira (também usado como cópia offline da nuvem) */
  put(trip: Trip): void;
  remove(id: string): void;
  /** ids de todas as viagens guardadas neste aparelho */
  ids(): string[];
}

export function createLocalStore(): LocalStore {
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((l) => l());
  const ls = () => {
    try {
      return typeof window === "undefined" ? null : window.localStorage;
    } catch {
      return null;
    }
  };

  if (typeof window !== "undefined") {
    window.addEventListener("storage", (e) => {
      if (e.key?.startsWith("racha:")) emit();
    });
  }

  const read = (id: string): Trip | null => {
    const raw = ls()?.getItem(TRIP_PREFIX + id);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as Trip;
    } catch {
      return null;
    }
  };

  const put = (trip: Trip) => {
    const json = JSON.stringify(trip);
    if (ls()?.getItem(TRIP_PREFIX + trip.id) === json) return; // nada mudou: não avisa ninguém
    try {
      ls()?.setItem(TRIP_PREFIX + trip.id, json);
    } catch {
      // armazenamento cheio (ex.: muitas fotos): tenta sem as fotos
      try {
        ls()?.setItem(
          TRIP_PREFIX + trip.id,
          JSON.stringify({ ...trip, expenses: trip.expenses.map((e) => ({ ...e, receipt: undefined })) }),
        );
      } catch {}
    }
    emit();
  };

  const update = async (id: string, change: (t: Trip) => Trip) => {
    const t = read(id);
    if (!t) throw new Error("Viagem não encontrada");
    put(change(t));
  };

  return {
    put,
    remove(id) {
      ls()?.removeItem(TRIP_PREFIX + id);
      emit();
    },
    ids() {
      const s = ls();
      if (!s) return [];
      const out: string[] = [];
      for (let i = 0; i < s.length; i++) {
        const k = s.key(i);
        if (k?.startsWith(TRIP_PREFIX)) out.push(k.slice(TRIP_PREFIX.length));
      }
      return out;
    },
    async getTrip(id) {
      return read(id);
    },
    async listTrips() {
      return this.ids()
        .map(read)
        .filter((t): t is Trip => !!t)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
    async createTrip(trip) {
      put(trip);
    },
    upsertExpense: (id, e) => update(id, (t) => applyUpsertExpense(t, e)),
    deleteExpense: (id, eid) => update(id, (t) => applyDeleteExpense(t, eid)),
    updatePerson: (id, p) => update(id, (t) => applyUpdatePerson(t, p)),
    setPaid: (id, k, v) => update(id, (t) => applySetPaid(t, k, v)),
    closeTrip: (id) => update(id, applyClose),
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
