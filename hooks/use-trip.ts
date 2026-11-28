"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { isCloud, me, store } from "@/lib/store";
import { SAMPLE_TRIP_ID } from "@/lib/sample";
import type { Trip } from "@/lib/types";

/** Carrega a viagem e quem sou eu nela; atualiza sozinho quando alguém muda algo. */
export function useTrip(id: string) {
  const [state, setState] = useState<{ loading: boolean; trip: Trip | null; meId: string | null; error: string | null }>({
    loading: true,
    trip: null,
    meId: null,
    error: null,
  });
  const alive = useRef(true);
  const claimed = useRef(false);

  const load = useCallback(async () => {
    try {
      const [trip, localMe] = await Promise.all([store.getTrip(id), me.get(id)]);
      // com conta, a nuvem já sabe quem eu sou (vale em qualquer aparelho)
      const meId = trip?.meId ?? localMe;
      if (alive.current) setState({ loading: false, trip, meId, error: null });
      // quem escolheu o nome antes da reserva por celular: reserva agora, sem perguntar
      const person = trip?.people.find((p) => p.id === meId);
      if (isCloud && id !== SAMPLE_TRIP_ID && trip && person && !claimed.current && !(trip.mine ?? []).includes(person.id) && !person.pixLocked) {
        claimed.current = true;
        store.claimPerson(trip.id, person.id).catch(() => {});
      }
    } catch (e) {
      if (alive.current)
        setState((s) => ({ ...s, loading: false, error: e instanceof Error ? e.message : "Algo deu errado" }));
    }
  }, [id]);

  useEffect(() => {
    alive.current = true;
    load();
    const offStore = store.subscribe(load, id);
    const offMe = me.subscribe(load);
    return () => {
      alive.current = false;
      offStore();
      offMe();
    };
  }, [load, id]);

  return state;
}

export function personName(trip: Trip, id: string) {
  return trip.people.find((p) => p.id === id)?.name ?? "Alguém";
}

export function personIndex(trip: Trip, id: string) {
  return trip.people.findIndex((p) => p.id === id);
}
