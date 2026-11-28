"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { PageShell } from "@/components/page-shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { signOut, supabase, useUser } from "@/lib/auth";

const CONTATO = process.env.NEXT_PUBLIC_CONTATO;

/** Política de privacidade (LGPD) em linguagem simples + apagar a conta. */
export default function Privacy() {
  const router = useRouter();
  const toast = useToast();
  const { user } = useUser();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  async function deleteAccount() {
    if (!confirm) return setConfirm(true);
    setBusy(true);
    const { error } = (await supabase()?.rpc("delete_my_account")) ?? { error: null };
    if (error) {
      toast("Não deu para apagar agora. Tente de novo");
      setBusy(false);
      return;
    }
    await signOut().catch(() => {});
    toast("Sua conta foi apagada");
    router.replace("/");
  }

  return (
    <PageShell back="/" title="Privacidade">
      <article className="flex flex-col gap-4 leading-relaxed [&_h2]:font-display [&_h2]:text-lg [&_h2]:font-extrabold">
        <p className="text-muted">Atualizada em 28 de novembro de 2026. Sem juridiquês: o que guardamos, por quê e como apagar.</p>

        <section className="flex flex-col gap-1">
          <h2>O que guardamos</h2>
          <ul className="list-disc pl-5">
            <li>
              <strong>Da viagem:</strong> nome, datas, nomes (ou apelidos) das pessoas, gastos, fotos das notas e quais Pix já
              foram pagos.
            </li>
            <li>
              <strong>Chave Pix:</strong> só se você cadastrar. Ela aparece para quem precisa te pagar nessa viagem.
            </li>
            <li>
              <strong>Conta de quem organiza:</strong> e-mail, nome e senha (a senha fica embaralhada, ninguém consegue ler).
            </li>
            <li>
              <strong>Uso e erros:</strong> contagem de visitas sem identificar você, e mensagens de erro do app para
              consertarmos.
            </li>
          </ul>
        </section>

        <section className="flex flex-col gap-1">
          <h2>Para que usamos</h2>
          <p>
            Só para fazer o racha funcionar: mostrar a viagem para quem tem o link, calcular quem paga quem e montar o Pix. Não
            vendemos dados, não mostramos anúncios e o dinheiro nunca passa pelo app: o Pix vai direto de uma pessoa para a
            outra.
          </p>
        </section>

        <section className="flex flex-col gap-1">
          <h2>Quem vê</h2>
          <p>
            Quem tem o link da viagem vê a viagem. Por isso, mande o link só para o seu grupo. Os dados ficam guardados no
            Supabase e o site roda na Vercel, empresas que seguem regras de segurança e só guardam para nós.
          </p>
        </section>

        <section className="flex flex-col gap-1">
          <h2>Como apagar</h2>
          <ul className="list-disc pl-5">
            <li>Quem criou a viagem pode apagá-la para todos em Ajustes. Isso apaga gastos, chaves Pix e fotos.</li>
            <li>Sua chave Pix: abra &quot;Quem é você?&quot; na viagem e apague o campo da chave.</li>
            <li>Sua conta: use o botão abaixo. As viagens continuam para os amigos, sem ligação com você.</li>
          </ul>
        </section>

        <section className="flex flex-col gap-1">
          <h2>Seus direitos (LGPD)</h2>
          <p>
            Você pode pedir para ver, corrigir ou apagar seus dados a qualquer momento.
            {CONTATO ? (
              <>
                {" "}
                Fale com a gente em <a className="font-semibold text-brand underline" href={`mailto:${CONTATO}`}>{CONTATO}</a>.
              </>
            ) : (
              " Peça para quem organizou a viagem ou use as opções acima."
            )}
          </p>
        </section>
      </article>

      {user && (
        <Card className="flex flex-col gap-3">
          <p className="font-semibold">Apagar minha conta</p>
          <p className="text-sm text-muted">Não dá para desfazer. Você sai da conta e o e-mail é apagado.</p>
          <Button variant="danger" onClick={deleteAccount} disabled={busy}>
            {confirm ? "Toque de novo para apagar para sempre" : "Apagar minha conta"}
          </Button>
        </Card>
      )}
    </PageShell>
  );
}
