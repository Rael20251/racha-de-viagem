"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { PageShell } from "@/components/page-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/toast";
import { updatePassword, useUser } from "@/lib/auth";

/** Aberta pelo link do e-mail de "esqueci minha senha" (o link já entra na conta). */
export default function NewPassword() {
  const router = useRouter();
  const toast = useToast();
  const { loading, user } = useUser();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 6) return setError("A senha precisa ter pelo menos 6 caracteres");
    setBusy(true);
    try {
      await updatePassword(password);
      toast("Senha nova salva");
      router.replace("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não deu certo. Tente de novo");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <PageShell
        back="/"
        footer={
          <>
            {error && (
              <p role="alert" className="text-center text-sm font-semibold text-danger">
                {error}
              </p>
            )}
            <Button type="submit" block variant="coral" disabled={busy || loading || !user}>
              Salvar senha nova
            </Button>
          </>
        }
      >
        <h1 className="pt-2 font-display text-3xl font-extrabold">Crie uma senha nova</h1>
        {!loading && !user ? (
          <p className="text-muted">Esse link expirou. Peça outro em Entrar → Esqueci minha senha.</p>
        ) : (
          <div className="flex flex-col gap-2">
            <Label htmlFor="senha">Senha nova</Label>
            <Input id="senha" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
        )}
      </PageShell>
    </form>
  );
}
