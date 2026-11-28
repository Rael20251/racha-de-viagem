import { TripScene, tripTheme } from "./trip-theme";
import type { TripKind } from "@/lib/types";

const CARDS: { kind: TripKind; title: string; total: string; r: string; x: string; y: string; delay: string }[] = [
  { kind: "churrasco", title: "Churras do Zé", total: "R$ 640", r: "-9deg", x: "0%", y: "18px", delay: "0s" },
  { kind: "role", title: "Show sábado", total: "R$ 980", r: "7deg", x: "52%", y: "26px", delay: ".6s" },
  { kind: "viagem", title: "Praia em Paraty", total: "R$ 3.420", r: "-2deg", x: "22%", y: "0px", delay: "1.2s" },
];

/** Três cartões-postais de viagens de exemplo, flutuando (decorativo). */
export function Postcards() {
  return (
    <div className="relative mx-auto h-52 w-full max-w-sm" aria-hidden>
      {CARDS.map((c) => {
        const t = tripTheme(c.kind);
        return (
          <div
            key={c.kind}
            className="float absolute w-[58%] overflow-hidden rounded-2xl p-3 text-white shadow-[0_14px_30px_-14px_rgba(29,26,22,0.55)]"
            style={{ background: t.bg, left: c.x, top: c.y, ["--r" as string]: c.r, animationDelay: c.delay }}
          >
            <TripScene kind={c.kind} className="absolute -top-3 -right-6 w-32 opacity-90" />
            <div className="relative flex h-28 flex-col justify-between">
              <span className="text-[10px] font-bold tracking-[0.16em] text-white/70 uppercase">Racha da Viagem</span>
              <div>
                <div className="font-display text-base leading-tight font-extrabold">{c.title}</div>
                <div className="font-display text-xl font-bold" style={{ color: t.accent }}>
                  {c.total}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
