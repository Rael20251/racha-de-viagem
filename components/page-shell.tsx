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
  className,
}: {
  title?: string;
  back?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-col">
      {(title || back) && (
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
          {title && <h1 className="font-display text-xl font-bold">{title}</h1>}
        </header>
      )}
      <main className={cn("flex flex-1 flex-col gap-4 px-4 pb-6", className)}>{children}</main>
      {footer && (
        <div className="sticky bottom-0 border-t border-line bg-background/95 px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] backdrop-blur">
          <div className="flex flex-col gap-2">{footer}</div>
        </div>
      )}
    </div>
  );
}
