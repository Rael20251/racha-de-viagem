import { formatBRL } from "@/lib/money";
import { cn } from "@/lib/utils";

/** Valor em reais. É sempre o maior texto da área onde aparece. */
export function Amount({
  cents,
  size = "md",
  className,
}: {
  cents: number;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
}) {
  const sizes = { sm: "text-lg", md: "text-2xl", lg: "text-3xl", xl: "text-5xl" };
  return (
    <span className={cn("font-display font-bold tabular-nums tracking-tight", sizes[size], className)}>
      {formatBRL(cents)}
    </span>
  );
}
