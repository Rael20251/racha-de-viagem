// Versão "na nuvem" da camada de dados, com Supabase.
// O app só chama as funções do banco (supabase/migrations); as tabelas ficam fechadas.
// Cada viagem vista fica copiada no aparelho (localStorage) para abrir sem internet.
// Gastos lançados sem internet ficam numa fila e sobem sozinhos quando o sinal volta.

import type { RealtimeChannel } from "@supabase/supabase-js";
import type { LocalStore } from "./store-local";
import { supabase } from "./auth";
import { deviceSecret, isCreator } from "./device";
import type { TripStore } from "./store";
import { applyUpsertExpense } from "./trip-ops";
import type { Expense, LogEntry, Trip } from "./types";

export class OfflineError extends Error {
  constructor() {
    super("Sem internet. Tente de novo quando a conexão voltar.");
  }
}

const QUEUE_KEY = "racha:fila";
type Queued = { tripId: string; expense: Expense; by?: string };

function lsGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function lsSet(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {}
}

const isOffline = () => typeof navigator !== "undefined" && !navigator.onLine;
/** erro de rede (sem sinal), não erro do banco */
const isNetworkError = (e: unknown) => e instanceof TypeError || (e instanceof Error && /fetch|network|Failed/i.test(e.message));

/** caminho do arquivo no Storage a partir do endereço público da foto */
function receiptPath(url?: string): string | null {
  if (!url || url.startsWith("data:")) return null;
  const i = url.indexOf("/notas/");
  return i >= 0 ? decodeURIComponent(url.slice(i + "/notas/".length)) : null;
}

export function createSupabaseStore(local: LocalStore): TripStore | null {
  const sb = supabase();
  if (!sb) return null;
  const db = () => sb;

  const channels = new Map<string, { channel: RealtimeChannel; listeners: Set<() => void> }>();

  /** quem sou eu nesta viagem (para o histórico e para o banco conferir) */
  const byFor = async (tripId: string) => (await local.getTrip(tripId))?.meId ?? lsGet(`racha:me:${tripId}`) ?? null;

  /** chama uma função do banco, guarda o resultado no aparelho e avisa os amigos */
  async function call(fn: string, args: Record<string, unknown>, tripId: string): Promise<Trip | null> {
    if (isOffline()) throw new OfflineError();
    const { data, error } = await db().rpc(fn, args);
    if (error) throw new Error(error.message);
    let trip = data && typeof data === "object" ? (data as Trip) : null;
    if (trip) {
      if (!("mine" in trip)) trip.mine = (await local.getTrip(tripId))?.mine; // só o get_trip sabe "quem é meu"
      trip = withPending(trip);
      local.put(trip);
    }
    if (fn !== "get_trip") notifyFriends(tripId);
    return trip;
  }

  function notifyFriends(tripId: string) {
    const entry = channels.get(tripId);
    entry?.channel.send({ type: "broadcast", event: "changed", payload: {} }).catch(() => {});
  }

  // ---- fila de gastos sem internet ----
  const readQueue = (): Queued[] => {
    try {
      return JSON.parse(lsGet(QUEUE_KEY) ?? "[]") as Queued[];
    } catch {
      return [];
    }
  };
  const writeQueue = (q: Queued[]) => lsSet(QUEUE_KEY, q.length ? JSON.stringify(q) : null);

  /** mostra os gastos da fila por cima da cópia que veio da nuvem */
  function withPending(trip: Trip): Trip {
    let t = trip;
    for (const q of readQueue().filter((x) => x.tripId === trip.id)) {
      try {
        const base = { ...t, paid: {}, closedAt: undefined };
        const next = applyUpsertExpense(base, { ...q.expense, pending: true }, q.by);
        t = { ...next, paid: t.paid, closedAt: t.closedAt };
      } catch {}
    }
    return t;
  }

  let flushing = false;
  async function flush() {
    if (flushing || isOffline()) return;
    const queue = readQueue();
    if (queue.length === 0) return;
    flushing = true;
    try {
      for (const item of queue) {
        try {
          const receipt = item.expense.receipt?.startsWith("data:")
            ? await upload(item.tripId, item.expense.id, item.expense.receipt)
            : item.expense.receipt;
          const { pending: _p, ...expense } = { ...item.expense, receipt };
          void _p;
          writeQueue(readQueue().filter((q) => !(q.tripId === item.tripId && q.expense.id === item.expense.id)));
          await call("upsert_expense", { p_trip_id: item.tripId, p_expense: expense, p_by: item.by ?? null, p_secret: deviceSecret() }, item.tripId);
        } catch (e) {
          if (isNetworkError(e)) {
            // volta para a fila e tenta depois
            const q = readQueue();
            if (!q.some((x) => x.tripId === item.tripId && x.expense.id === item.expense.id)) writeQueue([...q, item]);
            break;
          }
          window.dispatchEvent(
            new CustomEvent("racha:fila-erro", { detail: `O gasto "${item.expense.description}" não subiu: ${(e as Error).message}` }),
          );
        }
      }
    } finally {
      flushing = false;
    }
  }
  if (typeof window !== "undefined") {
    window.addEventListener("online", () => void flush());
    setTimeout(() => void flush(), 1500);
  }

  async function upload(tripId: string, expenseId: string, dataUrl: string) {
    const blob = await (await fetch(dataUrl)).blob();
    const rand = Math.random().toString(36).slice(2, 8);
    const path = `${tripId}/${expenseId}-${rand}.jpg`;
    const bucket = db().storage.from("notas");
    const { error } = await bucket.upload(path, blob, { contentType: blob.type || "image/jpeg", upsert: false });
    if (error) throw new Error("Não deu para enviar a foto da nota. Tente de novo");
    return bucket.getPublicUrl(path).data.publicUrl;
  }

  /** apaga do Storage as fotos que nenhum gasto usa mais (o banco confere) */
  function removeReceipts(urls: (string | undefined)[]) {
    const paths = urls.map(receiptPath).filter((p): p is string => !!p);
    if (paths.length) void db().storage.from("notas").remove(paths).catch(() => {});
  }

  return {
    async getTrip(id) {
      void flush();
      try {
        const trip = await call("get_trip", { p_id: id, p_secret: deviceSecret() }, id);
        if (trip) return trip;
        const old = await local.getTrip(id);
        if (!old) return null;
        // cópia de uma viagem que já estava na nuvem (tem updatedAt): foi apagada
        if (old.updatedAt) {
          local.remove(id);
          return null;
        }
        // viagem criada antes da Fase 2, só neste aparelho: sobe para a nuvem
        return await call("create_trip", { p_trip: old, p_secret: null }, id);
      } catch (e) {
        // sem internet: mostra a última cópia guardada
        const cached = await local.getTrip(id);
        if (cached) return withPending(cached);
        throw e;
      }
    },
    async listTrips() {
      const ids = local.ids();
      try {
        const [opened, mine] = await Promise.all([
          ids.length ? db().rpc("get_trips", { p_ids: ids }) : Promise.resolve({ data: [], error: null }),
          (await db().auth.getSession()).data.session ? db().rpc("my_trips") : Promise.resolve({ data: [], error: null }),
        ]);
        if (opened.error) throw opened.error;
        const byId = new Map<string, Trip>();
        for (const t of [...((mine.data as Trip[]) ?? []), ...((opened.data as Trip[]) ?? [])]) if (t) byId.set(t.id, t);
        const trips = [...byId.values()];
        for (const t of trips) {
          const cached = await local.getTrip(t.id);
          local.put(withPending({ ...t, mine: cached?.mine }));
        }
        // as que ainda não estão na nuvem continuam aparecendo (sobem quando abertas)
        const found = new Set(trips.map((t) => t.id));
        const missing = (await local.listTrips()).filter((t) => !found.has(t.id));
        missing.filter((t) => t.updatedAt).forEach((t) => local.remove(t.id)); // apagadas na nuvem
        const pending = missing.filter((t) => !t.updatedAt);
        return [...trips, ...pending].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      } catch {
        return local.listTrips();
      }
    },
    async createTrip(trip) {
      local.put(trip);
      await call("create_trip", { p_trip: trip, p_secret: deviceSecret() }, trip.id);
    },
    async updateTrip(id, fields) {
      await call("update_trip", { p_trip_id: id, p_fields: fields, p_by: await byFor(id), p_secret: deviceSecret() }, id);
    },
    async deleteTrip(id) {
      const old = await local.getTrip(id);
      await call("delete_trip", { p_trip_id: id, p_secret: deviceSecret() }, id);
      removeReceipts(old?.expenses.map((e) => e.receipt) ?? []);
    },
    async addPerson(id, person) {
      await call("add_person", { p_trip_id: id, p_person: person, p_by: await byFor(id), p_secret: deviceSecret() }, id);
    },
    async renamePerson(id, personId, name) {
      await call(
        "rename_person",
        { p_trip_id: id, p_person_id: personId, p_name: name, p_by: await byFor(id), p_secret: deviceSecret() },
        id,
      );
    },
    async removePerson(id, personId) {
      await call("remove_person", { p_trip_id: id, p_person_id: personId, p_by: await byFor(id), p_secret: deviceSecret() }, id);
    },
    async setPixKey(id, personId, key, type) {
      await call(
        "set_pix_key",
        { p_trip_id: id, p_person_id: personId, p_key: key ?? "", p_type: type ?? null, p_secret: deviceSecret() },
        id,
      );
    },
    async claimPerson(id, personId) {
      await call("claim_person", { p_trip_id: id, p_person_id: personId, p_secret: deviceSecret() }, id);
    },
    async claimCreatedTrips() {
      if (!(await db().auth.getSession()).data.session) return;
      const mine = local.ids().filter((id) => isCreator(id));
      await Promise.all(
        mine.map((id) => db().rpc("claim_creator", { p_trip_id: id, p_secret: deviceSecret() }).then(() => {}, () => {})),
      );
    },
    async releasePix(id, personId) {
      await call("release_pix", { p_trip_id: id, p_person_id: personId, p_secret: deviceSecret() }, id);
    },
    async upsertExpense(id, expense, by) {
      const old = (await local.getTrip(id))?.expenses.find((e) => e.id === expense.id);
      const queue = async () => {
        const cached = await local.getTrip(id);
        if (!cached) throw new OfflineError();
        applyUpsertExpense(cached, expense, by); // confere a trava antes de guardar
        writeQueue([...readQueue().filter((q) => !(q.tripId === id && q.expense.id === expense.id)), { tripId: id, expense, by }]);
        local.put(withPending(cached));
      };
      if (isOffline()) return queue();
      try {
        const { pending: _p, ...clean } = expense;
        void _p;
        await call("upsert_expense", { p_trip_id: id, p_expense: clean, p_by: by ?? null, p_secret: deviceSecret() }, id);
        if (old?.receipt && old.receipt !== expense.receipt) removeReceipts([old.receipt]);
      } catch (e) {
        if (isNetworkError(e)) return queue();
        throw e;
      }
    },
    async uploadReceipt(id, expenseId, dataUrl) {
      if (!dataUrl.startsWith("data:")) return dataUrl; // já está guardada
      if (isOffline()) return dataUrl; // sem internet: sobe junto com o gasto, depois
      try {
        return await upload(id, expenseId, dataUrl);
      } catch (e) {
        if (isNetworkError(e)) return dataUrl;
        throw e;
      }
    },
    async deleteExpense(id, expenseId) {
      const queued = readQueue();
      if (queued.some((q) => q.tripId === id && q.expense.id === expenseId)) {
        // ainda nem subiu: só tira da fila
        writeQueue(queued.filter((q) => !(q.tripId === id && q.expense.id === expenseId)));
        const cached = await local.getTrip(id);
        if (cached) local.put({ ...cached, expenses: cached.expenses.filter((e) => e.id !== expenseId) });
        return;
      }
      const old = (await local.getTrip(id))?.expenses.find((e) => e.id === expenseId);
      await call("delete_expense", { p_trip_id: id, p_expense_id: expenseId, p_by: await byFor(id), p_secret: deviceSecret() }, id);
      removeReceipts([old?.receipt]);
    },
    async setPaid(id, key, paid) {
      await call("set_paid", { p_trip_id: id, p_key: key, p_paid: paid, p_by: await byFor(id), p_secret: deviceSecret() }, id);
    },
    async closeTrip(id) {
      await call("close_trip", { p_trip_id: id, p_by: await byFor(id), p_secret: deviceSecret() }, id);
    },
    async reopenTrip(id) {
      await call("reopen_trip", { p_trip_id: id, p_by: await byFor(id), p_secret: deviceSecret() }, id);
    },
    async getLog(id): Promise<LogEntry[]> {
      const { data, error } = await db().rpc("get_log", { p_trip_id: id });
      if (error) throw new Error(error.message);
      return (data as LogEntry[]) ?? [];
    },
    subscribe(listener, tripId) {
      if (!tripId || typeof window === "undefined") return () => {};

      // 1) aviso na hora quando um amigo muda algo (Realtime broadcast)
      let entry = channels.get(tripId);
      if (!entry) {
        const listeners = new Set<() => void>();
        const channel = db()
          .channel(`trip:${tripId}`, { config: { broadcast: { self: false } } })
          .on("broadcast", { event: "changed" }, () => listeners.forEach((l) => l()))
          .subscribe();
        entry = { channel, listeners };
        channels.set(tripId, entry);
      }
      entry.listeners.add(listener);

      // 2) garantia: confere de novo ao voltar para o app e a cada 30 segundos
      const onFocus = () => document.visibilityState === "visible" && listener();
      document.addEventListener("visibilitychange", onFocus);
      window.addEventListener("online", listener);
      const timer = setInterval(() => document.visibilityState === "visible" && listener(), 30000);

      return () => {
        document.removeEventListener("visibilitychange", onFocus);
        window.removeEventListener("online", listener);
        clearInterval(timer);
        const e = channels.get(tripId);
        if (!e) return;
        e.listeners.delete(listener);
        if (e.listeners.size === 0) {
          db().removeChannel(e.channel);
          channels.delete(tripId);
        }
      };
    },
  };
}
