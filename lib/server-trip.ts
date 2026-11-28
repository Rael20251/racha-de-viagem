// Busca a viagem no servidor (para a prévia do link no WhatsApp). Nunca quebra a página:
// se der qualquer erro, devolve null e a prévia fica com o texto padrão.
import "server-only";
import { supabaseConfig } from "./supabase-config";
import { settle, totalSpent } from "./settle";
import type { Trip } from "./types";

export async function fetchTripSummary(id: string) {
  if (!supabaseConfig || !/^[a-z0-9]{6,40}$/i.test(id)) return null;
  try {
    const res = await fetch(`${supabaseConfig.url}/rest/v1/rpc/get_trip`, {
      method: "POST",
      headers: { apikey: supabaseConfig.key, "Content-Type": "application/json" },
      body: JSON.stringify({ p_id: id }),
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return null;
    const trip = (await res.json()) as Trip | null;
    if (!trip) return null;
    return {
      name: trip.name,
      kind: trip.kind,
      people: trip.people.map((p) => p.name),
      total: totalSpent(trip),
      expenses: trip.expenses.length,
      transfers: settle(trip).length,
      closed: !!trip.closedAt,
    };
  } catch {
    return null;
  }
}
