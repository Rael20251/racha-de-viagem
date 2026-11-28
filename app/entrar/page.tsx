"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { PageShell } from "@/components/page-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Segmented } from "@/components/ui/segmented";
import { sendPasswordReset, signIn, signUp } from "@/lib/auth";
import { store } from "@/lib/store";

type Mode = "entrar" | "criar" | "esqueci";

function safeBack(v: string | null) {
  return v && v.startsWith("/") && !v.startsWith("//") ? v : "/";
}

function SignInForm() {
  const router = useRouter();
  const params = useSearchParams();
  const back = safeBack(params.get("volta"));
  const [mode, setMode] = useState<Mode>(params.get("modo") === "criar" ? "criar" : "entrar");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    if (!email.trim()) return setError("Coloque seu e-mail");
    if (mode !== "esqueci" && password.length < 6) return setError("A senha precisa ter pelo menos 6 caracteres");
    if (mode === "criar" && !name.trim()) return setError("Como podemos te chamar?");
    setBusy(true);
    try {
      if (mode === "esqueci") {
        await sendPasswordReset(email);
        setInfo("Pronto! Se esse e-mail tiver conta, chega um link para criar uma senha nova.");
      } else {
        if (mode === "entrar") await signIn(email, password);
        else if (!(await signUp(email, password, name))) {
          setInfo("Conta criada! Confirme pelo link que mandamos no seu e-mail e depois entre.");
          setMode("entrar");
          return;
        }
        await store.claimCreatedTrips().catch(() => {});
        router.replace(back);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não deu certo. Tente de novo");
    } finally {
      setBusy(false);
    }
  }

  const titles: Record<Mode, string> = {
    entrar: "Que bom te ver de novo",
    criar: "Crie sua conta de organizador",
    esqueci: "Vamos criar uma senha nova",
  };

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
            {info && (
              <p role="status" className="text-center text-sm font-semibold text-brand">
                {info}
              </p>
            )}
            <Button type="submit" block variant="coral" disabled={busy}>
              {busy ? "Só um instante..." : mode === "entrar" ? "Entrar" : mode === "criar" ? "Criar conta" : "Mandar o link"}
            </Button>
          </>
        }
      >
        <section className="flex flex-col gap-2 pt-2">
          <h1 className="font-display text-3xl font-extrabold">{titles[mode]}</h1>
          <p className="text-muted">
            {mode === "esqueci"
              ? "Coloque o e-mail da sua conta. Vamos mandar um link."
              : "A conta é só de quem organiza. Seus amigos entram pelo link, sem cadastro."}
          </p>
        </section>

        {mode !== "esqueci" && (
          <Segmented<Mode>
            label="Entrar ou criar conta"
            value={mode}
            onChange={(v) => {
              setMode(v);
              setError(null);
            }}
            options={[
              { value: "entrar", label: "Entrar" },
              { value: "criar", label: "Criar conta" },
            ]}
          />
        )}

        {mode === "criar" && (
          <div className="flex flex-col gap-2">
            <Label htmlFor="nome">Seu nome</Label>
            <Input id="nome" autoComplete="given-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
          </div>
        )}
        <div className="flex flex-col gap-2">
          <Label htmlFor="email">E-mail</Label>
          <Input
            id="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        {mode !== "esqueci" && (
          <div className="flex flex-col gap-2">
            <Label htmlFor="senha">Senha</Label>
            <Input
              id="senha"
              type="password"
              autoComplete={mode === "criar" ? "new-password" : "current-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            {mode === "criar" && <span className="text-sm text-muted">Pelo menos 6 caracteres.</span>}
          </div>
        )}

        <div className="flex flex-col items-center gap-1 pt-2 text-sm">
          {mode === "entrar" && (
            <button type="button" className="min-h-11 font-semibold text-brand underline" onClick={() => setMode("esqueci")}>
              Esqueci minha senha
            </button>
          )}
          {mode === "esqueci" && (
            <button type="button" className="min-h-11 font-semibold text-brand underline" onClick={() => setMode("entrar")}>
              Voltar para entrar
            </button>
          )}
          <Link href="/" className="min-h-11 py-3 text-muted underline">
            Só quero ver como funciona
          </Link>
          {mode === "criar" && (
            <p className="text-center text-xs text-muted">
              Ao criar a conta você concorda com a nossa{" "}
              <Link href="/privacidade" className="underline">
                política de privacidade
              </Link>
              .
            </p>
          )}
        </div>
      </PageShell>
    </form>
  );
}

export default function SignInPage() {
  return (
    <Suspense>
      <SignInForm />
    </Suspense>
  );
}
