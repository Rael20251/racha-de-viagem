import { cn } from "@/lib/utils";

// Pares fundo/texto com contraste acima de 4.5:1.
const PALETTE: [string, string][] = [
  ["#E4F1EC", "#0B6B58"],
  ["#FBEADF", "#8E3A10"],
  ["#E5ECF8", "#264B8C"],
  ["#F3E6F5", "#7A2E86"],
  ["#FFF3CC", "#6B5000"],
  ["#E3F2F7", "#145E73"],
  ["#FBE4E8", "#9A1F3B"],
  ["#ECEAF9", "#4636A0"],
];

export function Avatar({
  name,
  index,
  size = "md",
  className,
}: {
  name: string;
  /** posição da pessoa na viagem: define a cor */
  index: number;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const [bg, fg] = PALETTE[((index % PALETTE.length) + PALETTE.length) % PALETTE.length];
  const sizes = { sm: "size-8 text-sm", md: "size-10 text-base", lg: "size-14 text-xl" };
  return (
    <span
      aria-hidden
      className={cn("inline-flex shrink-0 items-center justify-center rounded-full font-display font-bold", sizes[size], className)}
      style={{ background: bg, color: fg }}
    >
      {name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}
