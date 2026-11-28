import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[var(--radius-btn)] font-semibold transition-[background-color,transform] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-5 [&_svg]:shrink-0 cursor-pointer select-none",
  {
    variants: {
      variant: {
        default: "bg-brand text-white hover:bg-brand-dark active:bg-brand-dark",
        coral: "bg-coral text-white shadow-[0_6px_18px_-6px_rgba(196,64,42,0.7)] hover:bg-coral-dark active:bg-coral-dark",
        outline: "border border-line bg-card text-ink hover:bg-brand-soft",
        soft: "bg-brand-soft text-brand hover:bg-[#cfe3d8]",
        ghost: "text-brand hover:bg-brand-soft",
        danger: "border border-line bg-card text-danger hover:bg-owe-soft",
      },
      size: {
        default: "min-h-12 px-5 text-base",
        sm: "min-h-11 px-4 text-sm",
        icon: "size-11",
      },
      block: { true: "w-full" },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export function Button({ className, variant, size, block, asChild = false, ...props }: ButtonProps) {
  const Comp = asChild ? Slot : "button";
  return <Comp className={cn(buttonVariants({ variant, size, block }), className)} {...props} />;
}

export { buttonVariants };
