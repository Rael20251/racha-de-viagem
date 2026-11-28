// Camada de dados única do app. As telas só falam com `store`.
// - Com o Supabase (lib/supabase-config.ts), as viagens ficam na nuvem e todo mundo
//   com o link vê a mesma viagem.
// - Com NEXT_PUBLIC_SUPABASE_URL=off, tudo fica só no navegador.
// A viagem de exemplo fica sempre só no aparelho.

import type { Expense, LogEntry, Person, PixKeyType, Trip } from "./types";
import type { TripFields } from "./trip-ops";
import { createLocalStore } from "./store-local";
import { createSupabaseStore } from "./store-supabase";
import { SAMPLE_TRIP_ID } from "./sample";
import { forgetCreated, markCreated } from "./device";

export interface TripStore {
  getTrip(id: string): Promise<Trip | null>;
  /** Viagens que este aparelho já abriu ou criou. */
  listTrips(): Promise<Trip[]>;
  createTrip(trip: Trip): Promise<void>;
  updateTrip(tripId: string, fields: TripFields): Promise<void>;
  /** Apaga a viagem para todo mundo (só quem criou). */
  deleteTrip(tripId: string): Promise<void>;
  addPerson(tripId: string, person: Person): Promise<void>;
  renamePerson(tripId: string, personId: string, name: string): Promise<void>;
  removePerson(tripId: string, personId: string): Promise<void>;
  /** Cadastra a chave Pix (só o aparelho que cadastrou primeiro pode trocar). */
  setPixKey(tripId: string, personId: string, key?: string, type?: PixKeyType): Promise<void>;
  /** "Quem é você?": reserva o nome para este celular (e para a conta, se tiver). */
  claimPerson(tripId: string, personId: string): Promise<void>;
  /** Destrava os gastos e zera os "pago". */
  reopenTrip(tripId: string): Promise<void>;
  /** Histórico de mudanças (mais novo primeiro). */
  getLog(tripId: string): Promise<LogEntry[]>;
  /** Viagens criadas neste aparelho antes de entrar na conta passam para a conta. */
  claimCreatedTrips(): Promise<void>;
  /** Quem criou a viagem libera a chave de alguém para ser cadastrada de novo. */
  releasePix(tripId: string, personId: string): Promise<void>;
  /** `by`: id de quem está lançando ou editando */
  upsertExpense(tripId: string, expense: Expense, by?: string): Promise<void>;
  deleteExpense(tripId: string, expenseId: string): Promise<void>;
  setPaid(tripId: string, key: string, paid: boolean): Promise<void>;
  closeTrip(tripId: string): Promise<void>;
  /** Guarda a foto da nota e devolve o endereço dela. */
  uploadReceipt(tripId: string, expenseId: string, dataUrl: string): Promise<string>;
  /** Avisa quando algo mudou. Com tripId, também escuta mudanças feitas pelos amigos. */
  subscribe(listener: () => void, tripId?: string): () => void;
}

const local = createLocalStore();
const cloud = createSupabaseStore(local);

/** true quando as viagens são compartilhadas pela nuvem */
export const isCloud = cloud !== null;

const pick = (tripId: string): TripStore => (cloud && tripId !== SAMPLE_TRIP_ID ? cloud : local);

export const store: TripStore & { forgetTrip(tripId: string): Promise<void> } = {
  getTrip: (id) => pick(id).getTrip(id),
  async listTrips() {
    if (!cloud) return local.listTrips();
    const [mine, sample] = await Promise.all([cloud.listTrips(), local.getTrip(SAMPLE_TRIP_ID)]);
    return sample ? [...mine.filter((t) => t.id !== SAMPLE_TRIP_ID), sample] : mine;
  },
  async createTrip(t) {
    await pick(t.id).createTrip(t);
    markCreated(t.id);
  },
  updateTrip: (id, f) => pick(id).updateTrip(id, f),
  async deleteTrip(id) {
    await pick(id).deleteTrip(id);
    await store.forgetTrip(id);
  },
  /** Tira a viagem só da lista deste aparelho (continua existindo para os outros). */
  async forgetTrip(id) {
    local.remove(id);
    forgetCreated(id);
    await me.set(id, null);
  },
  addPerson: (id, p) => pick(id).addPerson(id, p),
  renamePerson: (id, pid, name) => pick(id).renamePerson(id, pid, name),
  removePerson: (id, pid) => pick(id).removePerson(id, pid),
  setPixKey: (id, pid, key, type) => pick(id).setPixKey(id, pid, key, type),
  releasePix: (id, pid) => pick(id).releasePix(id, pid),
  claimPerson: (id, pid) => pick(id).claimPerson(id, pid),
  reopenTrip: (id) => pick(id).reopenTrip(id),
  getLog: (id) => pick(id).getLog(id),
  claimCreatedTrips: () => (cloud ? cloud.claimCreatedTrips() : local.claimCreatedTrips()),
  upsertExpense: (id, e, by) => pick(id).upsertExpense(id, e, by),
  deleteExpense: (id, eid) => pick(id).deleteExpense(id, eid),
  setPaid: (id, k, v) => pick(id).setPaid(id, k, v),
  closeTrip: (id) => pick(id).closeTrip(id),
  uploadReceipt: (id, eid, data) => pick(id).uploadReceipt(id, eid, data),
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
export const setPaid = store.setPaid;
export const closeTrip = store.closeTrip;
export const reopenTrip = store.reopenTrip;
