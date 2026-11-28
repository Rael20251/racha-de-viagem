// Versão "na nuvem" da camada de dados, com Supabase.
// O app só chama as funções do banco (supabase/schema.sql); as tabelas ficam fechadas.
// Cada viagem vista fica copiada no aparelho (localStorage) para abrir sem internet.

import { createClient, type RealtimeChannel, type SupabaseClient } from "@supabase/supabase-js";
import type { LocalStore } from "./store-local";
import type { TripStore } from "./store";
import type { Trip } from "./types";

export class OfflineError extends Error {
  constructor() {
    super("Sem internet. Tente de novo quando a conexão voltar.");
  }
}

export function createSupabaseStore(local: LocalStore): TripStore | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;

  let client: SupabaseClient | null = null;
  const db = () => (client ??= createClient(url, key, { auth: { persistSession: false } }));

  const channels = new Map<string, { channel: RealtimeChannel; listeners: Set<() => void> }>();

  /** chama uma função do banco, guarda o resultado no aparelho e avisa os amigos */
  async function call(fn: string, args: Record<string, unknown>, tripId: string): Promise<Trip | null> {
    if (typeof navigator !== "undefined" && !navigator.onLine) throw new OfflineError();
    const { data, error } = await db().rpc(fn, args);
    if (error) throw new Error(error.message);
    const trip = (data as Trip | null) ?? null;
    if (trip) local.put(trip);
    if (fn !== "get_trip") notifyFriends(tripId);
    return trip;
  }

  function notifyFriends(tripId: string) {
    const entry = channels.get(tripId);
    entry?.channel.send({ type: "broadcast", event: "changed", payload: {} }).catch(() => {});
  }

  return {
    async getTrip(id) {
      try {
        const trip = await call("get_trip", { p_id: id }, id);
        if (trip) return trip;
        // viagem criada antes da Fase 2, só neste aparelho: sobe para a nuvem
        const old = await local.getTrip(id);
        if (old) return await call("create_trip", { p_trip: old }, id);
        return null;
      } catch (e) {
        // sem internet: mostra a última cópia guardada
        const cached = await local.getTrip(id);
        if (cached) return cached;
        throw e;
      }
    },
    async listTrips() {
      const ids = local.ids();
      if (ids.length === 0) return [];
      try {
        const { data, error } = await db().rpc("get_trips", { p_ids: ids });
        if (error) throw error;
        const trips = (data as Trip[]).filter(Boolean);
        trips.forEach((t) => local.put(t));
        // as que ainda não estão na nuvem continuam aparecendo (sobem quando abertas)
        const found = new Set(trips.map((t) => t.id));
        const pending = (await local.listTrips()).filter((t) => !found.has(t.id));
        return [...trips, ...pending].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      } catch {
        return local.listTrips();
      }
    },
    async createTrip(trip) {
      local.put(trip);
      await call("create_trip", { p_trip: trip }, trip.id);
    },
    async upsertExpense(id, expense) {
      await call("upsert_expense", { p_trip_id: id, p_expense: expense }, id);
    },
    async deleteExpense(id, expenseId) {
      await call("delete_expense", { p_trip_id: id, p_expense_id: expenseId }, id);
    },
    async updatePerson(id, person) {
      await call("update_person", { p_trip_id: id, p_person: person }, id);
    },
    async setPaid(id, key, paid) {
      await call("set_paid", { p_trip_id: id, p_key: key, p_paid: paid }, id);
    },
    async closeTrip(id) {
      await call("close_trip", { p_trip_id: id }, id);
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
