"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/** Grupo de opções (uma só escolhida), acessível como radio. */
export function Segmented<T extends string>({
  label,
  value,
  onChange,
  options,
  className,
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; icon?: React.ReactNode }[];
  className?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={cn("flex flex-wrap gap-2", className)}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cn(
              "inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-btn)] border px-4 text-sm font-semibold [&_svg]:size-4",
              active ? "border-brand bg-brand-soft text-brand" : "border-line bg-card text-ink hover:bg-brand-soft/50",
            )}
          >
            {o.icon}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
