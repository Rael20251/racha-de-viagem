import * as React from "react";
import { cn } from "@/lib/utils";

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "min-h-12 w-full rounded-[var(--radius-btn)] border border-line bg-card px-4 text-base text-ink placeholder:text-muted focus-visible:border-brand",
        className,
      )}
      {...props}
    />
  );
}
