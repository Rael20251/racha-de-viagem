"use client";

// Conta de quem organiza (e-mail e senha, Supabase Auth).
// Os amigos não precisam de conta: entram pelo link.

import { useEffect, useState } from "react";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { supabaseConfig } from "./supabase-config";

let client: SupabaseClient | null = null;

/** Cliente único do Supabase no navegador (guarda a sessão da conta). */
export function supabase(): SupabaseClient | null {
  if (!supabaseConfig) return null;
  return (client ??= createClient(supabaseConfig.url, supabaseConfig.key, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: "racha:conta" },
  }));
}

/** Sem nuvem (modo só no navegador) não existe conta: tudo liberado. */
export const accountsEnabled = supabaseConfig !== null;

export function useUser() {
  const [state, setState] = useState<{ loading: boolean; user: User | null }>({ loading: accountsEnabled, user: null });
  useEffect(() => {
    const sb = supabase();
    if (!sb) return;
    let alive = true;
    sb.auth.getSession().then(({ data }) => alive && setState({ loading: false, user: data.session?.user ?? null }));
    const { data } = sb.auth.onAuthStateChange((_e, session) => alive && setState({ loading: false, user: session?.user ?? null }));
    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, []);
  return state;
}

/** Traduz os erros mais comuns do Supabase Auth. */
function friendly(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login")) return "E-mail ou senha errados";
  if (m.includes("already registered") || m.includes("already been registered")) return "Esse e-mail já tem conta. Use Entrar";
  if (m.includes("password should be") || m.includes("at least")) return "A senha precisa ter pelo menos 6 caracteres";
  if (m.includes("valid email") || m.includes("invalid format") || m.includes("unable to validate email"))
    return "Esse e-mail não parece certo";
  if (m.includes("rate limit") || m.includes("too many")) return "Muitas tentativas. Espere um pouco e tente de novo";
  if (m.includes("not confirmed")) return "Confirme o e-mail pelo link que mandamos";
  if (m.includes("fetch")) return "Sem internet. Tente de novo";
  return "Não deu certo. Tente de novo";
}

async function run(fn: (sb: SupabaseClient) => Promise<{ error: { message: string } | null }>) {
  const sb = supabase();
  if (!sb) return;
  const { error } = await fn(sb);
  if (error) throw new Error(friendly(error.message));
}

export const signIn = (email: string, password: string) =>
  run((sb) => sb.auth.signInWithPassword({ email: email.trim(), password }));

/** Cria a conta. Devolve true se já entrou (sem precisar confirmar e-mail). */
export async function signUp(email: string, password: string, name: string): Promise<boolean> {
  const sb = supabase();
  if (!sb) return true;
  const { data, error } = await sb.auth.signUp({
    email: email.trim(),
    password,
    options: { data: { name: name.trim() } },
  });
  if (error) throw new Error(friendly(error.message));
  return !!data.session;
}

export const signOut = () => run((sb) => sb.auth.signOut());

export const sendPasswordReset = (email: string) =>
  run((sb) => sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${location.origin}/nova-senha` }));

export const updatePassword = (password: string) => run((sb) => sb.auth.updateUser({ password }));

export function userName(user: User | null): string {
  const n = (user?.user_metadata?.name as string | undefined)?.trim();
  return n || user?.email?.split("@")[0] || "";
}
