"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";

/** Moldura de cada tela: topo com voltar, conteúdo e rodapé fixo para o botão principal. */
export function PageShell({
  title,
  back,
  children,
  footer,
  actions,
  className,
}: {
  title?: string;
  /** botões no canto direito do topo */
  actions?: React.ReactNode;
  back?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-col">
      {(title || back || actions) && (
        <header className="flex items-center gap-2 px-4 pt-4 pb-2">
          {back && (
            <Link
              href={back}
              aria-label="Voltar"
              className="-ml-2 inline-flex size-11 items-center justify-center rounded-full text-ink hover:bg-brand-soft"
            >
              <ArrowLeft className="size-6" />
            </Link>
          )}
          {title && <h1 className="font-display text-xl font-extrabold">{title}</h1>}
          {actions && <div className="ml-auto flex items-center gap-1">{actions}</div>}
        </header>
      )}
      <main className={cn("flex flex-1 flex-col gap-4 px-4 pb-6", className)}>{children}</main>
      {footer && (
        <div className="sticky bottom-0 bg-gradient-to-t from-background via-background/95 to-background/0 px-4 pt-5 pb-[max(14px,env(safe-area-inset-bottom))]">
          <div className="flex flex-col gap-2">{footer}</div>
        </div>
      )}
    </div>
  );
}
