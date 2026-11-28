import { cn } from "@/lib/utils";

// Pares fundo/texto com contraste acima de 4.5:1.
const PALETTE: [string, string][] = [
  ["#DCEBE2", "#0F5B4C"],
  ["#FBE4DA", "#A8381D"],
  ["#E5ECF8", "#264B8C"],
  ["#F3E6F5", "#7A2E86"],
  ["#FDF0D3", "#6E4A00"],
  ["#E3F2F7", "#145E73"],
  ["#FBE4E8", "#9A1F3B"],
  ["#ECEAF9", "#4636A0"],
];

export function Avatar({
  name,
  index,
  size = "md",
  className,
  style,
}: {
  name: string;
  /** posição da pessoa na viagem: define a cor */
  index: number;
  size?: "sm" | "md" | "lg";
  className?: string;
  style?: React.CSSProperties;
}) {
  const [bg, fg] = PALETTE[((index % PALETTE.length) + PALETTE.length) % PALETTE.length];
  const sizes = { sm: "size-8 text-sm", md: "size-10 text-base", lg: "size-14 text-xl" };
  return (
    <span
      aria-hidden
      className={cn("inline-flex shrink-0 items-center justify-center rounded-full font-display font-bold", sizes[size], className)}
      style={{ background: bg, color: fg, ...style }}
    >
      {name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}
