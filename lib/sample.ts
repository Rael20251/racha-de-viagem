import type { Trip } from "./types";

export const SAMPLE_TRIP_ID = "exemplo";

/** A viagem de exemplo do botão "Ver exemplo". */
export function sampleTrip(): Trip {
  const all = ["bruna", "amanda", "alice", "gabi", "dora"];
  const now = new Date().toISOString();
  return {
    id: SAMPLE_TRIP_ID,
    name: "Casa de fim de semana",
    kind: "casa",
    people: [
      { id: "bruna", name: "Bruna" },
      { id: "amanda", name: "Amanda" },
      { id: "alice", name: "Alice" },
      { id: "gabi", name: "Gabi" },
      { id: "dora", name: "Dora" },
    ],
    expenses: [
      { id: "casa", description: "Casa", amountCents: 100000, payerId: "bruna", split: { mode: "equal", participants: all }, createdAt: now },
      { id: "mercado", description: "Mercado", amountCents: 40000, payerId: "amanda", split: { mode: "equal", participants: all }, createdAt: now },
      { id: "bebidas", description: "Bebidas", amountCents: 25000, payerId: "alice", split: { mode: "equal", participants: all.filter((p) => p !== "dora") }, createdAt: now },
      { id: "gasolina", description: "Gasolina e pedágio", amountCents: 20000, payerId: "bruna", split: { mode: "equal", participants: all }, createdAt: now },
    ],
    paid: {},
    createdAt: now,
  };
}
