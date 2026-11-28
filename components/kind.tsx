import { Flame, House, PartyPopper, Plane } from "lucide-react";
import type { TripKind } from "@/lib/types";

export const KINDS: { value: TripKind; label: string; Icon: typeof Plane }[] = [
  { value: "viagem", label: "Viagem", Icon: Plane },
  { value: "casa", label: "Casa", Icon: House },
  { value: "churrasco", label: "Churrasco", Icon: Flame },
  { value: "role", label: "Rolê", Icon: PartyPopper },
];

export function kindMeta(kind: TripKind) {
  return KINDS.find((k) => k.value === kind) ?? KINDS[0];
}
