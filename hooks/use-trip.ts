"use client";

import { useCallback, useEffect, useState } from "react";
import { store } from "@/lib/store";
import type { Trip } from "@/lib/types";

/** Carrega a viagem e quem sou eu nela; atualiza sozinho quando algo muda. */
export function useTrip(id: string) {
  const [state, setState] = useState<{ loading: boolean; trip: Trip | null; meId: string | null }>({
    loading: true,
    trip: null,
    meId: null,
  });

  const load = useCallback(async () => {
    const [trip, meId] = await Promise.all([store.getTrip(id), store.getMe(id)]);
    setState({ loading: false, trip, meId });
  }, [id]);

  useEffect(() => {
    load();
    return store.subscribe(load);
  }, [load]);

  return state;
}

export function personName(trip: Trip, id: string) {
  return trip.people.find((p) => p.id === id)?.name ?? "Alguém";
}

export function personIndex(trip: Trip, id: string) {
  return trip.people.findIndex((p) => p.id === id);
}
