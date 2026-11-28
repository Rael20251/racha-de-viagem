import type { TripKind } from "@/lib/types";

// Cada tipo de viagem tem sua cor e sua paisagem no cartão.
export const THEMES: Record<TripKind, { bg: string; ring: string; accent: string }> = {
  viagem: { bg: "#0F5B4C", ring: "#0F5B4C", accent: "#F3B23F" },
  casa: { bg: "#8A3B22", ring: "#8A3B22", accent: "#FFD27A" },
  churrasco: { bg: "#6E2A12", ring: "#6E2A12", accent: "#FF9F43" },
  role: { bg: "#34286E", ring: "#34286E", accent: "#FF8FB8" },
};

export function tripTheme(kind: TripKind) {
  return THEMES[kind] ?? THEMES.viagem;
}

/** Paisagem desenhada no canto do cartão (decorativa) */
export function TripScene({ kind, className }: { kind: TripKind; className?: string }) {
  const common = { viewBox: "0 0 200 140", className, "aria-hidden": true } as const;
  if (kind === "casa")
    return (
      <svg {...common}>
        <circle cx="160" cy="34" r="16" fill="#FFD27A" />
        <circle cx="153" cy="29" r="15" fill="#8A3B22" />
        <g fill="#fff" opacity="0.13">
          <path d="M20 140 V86 L52 60 L84 86 V140Z" />
          <path d="M90 140 V96 L122 70 L154 96 V140Z" />
          <path d="M150 140 V104 L178 82 L206 104 V140Z" />
        </g>
        <g fill="#FFD27A" opacity="0.9">
          <rect x="44" y="96" width="14" height="14" rx="2" />
          <rect x="114" y="106" width="14" height="14" rx="2" />
        </g>
        <g fill="#fff" opacity="0.6">
          <circle cx="40" cy="22" r="1.6" /><circle cx="96" cy="14" r="1.2" /><circle cx="120" cy="40" r="1.4" />
        </g>
      </svg>
    );
  if (kind === "churrasco")
    return (
      <svg {...common}>
        <g className="flicker">
          <path d="M120 120 C100 96 126 84 116 56 C140 72 150 92 140 120Z" fill="#FF9F43" />
          <path d="M150 120 C134 100 152 88 148 70 C168 84 174 100 166 120Z" fill="#F3B23F" />
          <path d="M96 120 C86 104 98 96 96 82 C110 92 114 106 108 120Z" fill="#FF6B3D" />
        </g>
        <rect x="70" y="118" width="120" height="8" rx="4" fill="#fff" opacity="0.25" />
        <g stroke="#fff" strokeOpacity="0.25" strokeWidth="3" strokeLinecap="round">
          <path d="M84 126 L74 140" /><path d="M176 126 L186 140" />
        </g>
        <g fill="#fff" opacity="0.5">
          <circle cx="60" cy="40" r="3" /><circle cx="80" cy="22" r="2" /><circle cx="176" cy="30" r="2.5" />
        </g>
      </svg>
    );
  if (kind === "role")
    return (
      <svg {...common}>
        <g className="twinkle" fill="#fff">
          <path d="M160 20 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z" />
          <path d="M60 30 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" opacity="0.7" />
        </g>
        <circle cx="122" cy="64" r="22" fill="#fff" opacity="0.15" />
        <g fill="#FF8FB8"><rect x="40" y="80" width="8" height="4" rx="1" transform="rotate(30 44 82)" /><rect x="176" y="96" width="8" height="4" rx="1" transform="rotate(-20 180 98)" /></g>
        <g fill="#F3B23F"><rect x="90" y="100" width="8" height="4" rx="1" transform="rotate(60 94 102)" /><circle cx="150" cy="110" r="3" /></g>
        <g fill="#7FD6C2"><rect x="70" y="56" width="8" height="4" rx="1" transform="rotate(-40 74 58)" /><circle cx="190" cy="64" r="3" /></g>
      </svg>
    );
  // viagem: sol, mar e um aviãozinho
  return (
    <svg {...common}>
      <circle cx="150" cy="44" r="22" fill="#F3B23F" />
      <g fill="none" stroke="#fff" strokeOpacity="0.22" strokeWidth="5" strokeLinecap="round">
        <path className="wave" d="M10 104 q15 -10 30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0" />
        <path className="wave wave-2" d="M0 122 q15 -10 30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0" />
      </g>
      <path d="M40 40 C70 20 100 30 120 22" fill="none" stroke="#fff" strokeOpacity="0.45" strokeWidth="2" strokeDasharray="2 6" strokeLinecap="round" />
      <path d="M122 18 l12 4 -12 4 2 -4z" fill="#fff" opacity="0.85" />
    </svg>
  );
}
