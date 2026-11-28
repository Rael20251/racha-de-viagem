// Versão "na nuvem" da camada de dados, com Supabase.
// O app só chama as funções do banco (supabase/schema.sql); as tabelas ficam fechadas.
// Cada viagem vista fica copiada no aparelho (localStorage) para abrir sem internet.

import type { RealtimeChannel } from "@supabase/supabase-js";
import type { LocalStore } from "./store-local";
import { supabase } from "./auth";
import { deviceSecret, isCreator } from "./device";
import type { TripStore } from "./store";
import type { Trip } from "./types";

export class OfflineError extends Error {
  constructor() {
    super("Sem internet. Tente de novo quando a conexão voltar.");
  }
}

export function createSupabaseStore(local: LocalStore): TripStore | null {
  const sb = supabase();
  if (!sb) return null;
  const db = () => sb;

  const channels = new Map<string, { channel: RealtimeChannel; listeners: Set<() => void> }>();

  /** chama uma função do banco, guarda o resultado no aparelho e avisa os amigos */
  async function call(fn: string, args: Record<string, unknown>, tripId: string): Promise<Trip | null> {
    if (typeof navigator !== "undefined" && !navigator.onLine) throw new OfflineError();
    const { data, error } = await db().rpc(fn, args);
    if (error) throw new Error(error.message);
    const trip = data && typeof data === "object" ? (data as Trip) : null;
    if (trip && typeof trip === "object") local.put(trip);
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
        if (cached) return cached;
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
        trips.forEach((t) => local.put(t));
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
      await call("update_trip", { p_trip_id: id, p_fields: fields }, id);
    },
    async deleteTrip(id) {
      await call("delete_trip", { p_trip_id: id, p_secret: deviceSecret() }, id);
    },
    async addPerson(id, person) {
      await call("add_person", { p_trip_id: id, p_person: person }, id);
    },
    async renamePerson(id, personId, name) {
      await call("rename_person", { p_trip_id: id, p_person_id: personId, p_name: name }, id);
    },
    async removePerson(id, personId) {
      await call("remove_person", { p_trip_id: id, p_person_id: personId }, id);
    },
    async setPixKey(id, personId, key, type) {
      await call(
        "set_pix_key",
        { p_trip_id: id, p_person_id: personId, p_key: key ?? "", p_type: type ?? null, p_secret: deviceSecret() },
        id,
      );
    },
    async joinTrip(id, personId) {
      if (!(await db().auth.getSession()).data.session) return;
      await call("join_trip", { p_trip_id: id, p_person_id: personId }, id);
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
      await call("upsert_expense", { p_trip_id: id, p_expense: expense, p_by: by ?? null }, id);
    },
    async uploadReceipt(id, expenseId, dataUrl) {
      if (!dataUrl.startsWith("data:")) return dataUrl; // já está guardada
      if (typeof navigator !== "undefined" && !navigator.onLine) throw new OfflineError();
      const blob = await (await fetch(dataUrl)).blob();
      const rand = Math.random().toString(36).slice(2, 8);
      const path = `${id}/${expenseId}-${rand}.jpg`;
      const bucket = db().storage.from("notas");
      const { error } = await bucket.upload(path, blob, { contentType: blob.type || "image/jpeg", upsert: false });
      if (error) throw new Error("Não deu para enviar a foto da nota. Tente de novo");
      return bucket.getPublicUrl(path).data.publicUrl;
    },
    async deleteExpense(id, expenseId) {
      await call("delete_expense", { p_trip_id: id, p_expense_id: expenseId }, id);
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
