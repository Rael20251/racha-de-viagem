"use client";

import { useEffect } from "react";
import { supabase } from "@/lib/auth";

let sent = 0;

/** Manda erros do navegador para o banco (tabela app_errors), no máximo 10 por visita. */
export function reportError(message: string) {
  const sb = supabase();
  if (!sb || sent >= 10 || !message) return;
  sent++;
  void sb
    .rpc("report_error", { p_message: message.slice(0, 1000), p_url: location.pathname, p_agent: navigator.userAgent.slice(0, 300) })
    .then(() => {}, () => {});
}

export function ErrorReporter() {
  useEffect(() => {
    const onError = (e: ErrorEvent) => reportError(`${e.message} @ ${e.filename}:${e.lineno}`);
    const onReject = (e: PromiseRejectionEvent) => {
      const r = e.reason;
      // sem internet não é erro do app
      if (r instanceof TypeError && /fetch/i.test(r.message)) return;
      reportError(`promessa: ${r instanceof Error ? `${r.message}\n${r.stack ?? ""}` : String(r)}`);
    };
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onReject);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onReject);
    };
  }, []);
  return null;
}
