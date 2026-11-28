# Racha da Viagem

Divida os gastos da viagem (ou da casa, do churrasco, do rolê) e acerte tudo no Pix.
Ninguém precisa baixar nada nem criar conta: uma pessoa cria a viagem e manda o link no grupo.

**Fase 2 (esta versão):** as viagens ficam na nuvem (Supabase). Quem abre o link vê a mesma viagem,
e o app atualiza sozinho quando alguém lança um gasto. A viagem de exemplo fica só no aparelho.

## Banco de dados (Supabase)

- O banco está em `supabase/migrations/`. Para recriar, cole cada arquivo no SQL Editor do Supabase,
  na ordem (`001_inicio.sql`, `002_melhorias.sql`, `003_contas.sql`, `004_confianca.sql`), e clique em Run.
- Conta (e-mail e senha) só para quem organiza: criar viagem pede conta; os amigos entram pelo link sem cadastro.
  Na fase de teste, a confirmação por e-mail fica desligada (Supabase → Authentication → Sign In / Providers → Email).
- As fotos das notas ficam no Storage, na pasta pública `notas` (criada pelo `002`).
- Cada aparelho guarda um código secreto próprio; o banco só guarda uma impressão dele. É assim que
  só o celular de quem cadastrou a chave Pix pode trocá-la, e só quem criou a viagem pode apagá-la.
- As tabelas ficam fechadas; o app só chama as funções do banco, e cada uma pede o id da viagem (o código do link).
- `004` traz a parte de confiança: cada nome fica reservado para o celular (ou conta) que o escolheu;
  só quem paga, quem recebe ou quem criou marca um Pix como pago; depois do primeiro "pago" os gastos
  travam até alguém tocar em "Reabrir a conta"; tudo vai para o histórico (`trip_log`); e erros do app
  caem na tabela `app_errors` (guardados por 30 dias).
- O plano grátis do Supabase pausa o projeto depois de 7 dias parado. A Vercel chama `/api/acordar`
  uma vez por dia (`vercel.json`) para manter o banco acordado.
- O endereço do projeto e a chave publishable ficam em `lib/supabase-config.ts`. Nunca coloque a chave secret no código.

## Rodar no seu computador

Precisa do [Node.js](https://nodejs.org) 20 ou mais novo.

```bash
npm install      # instala as dependências (só na primeira vez)
npm run dev      # abre em http://localhost:3000
npm test         # roda os testes (dinheiro, divisão, acerto e Pix)
```

## Publicar de graça na Vercel

1. Entre em [vercel.com](https://vercel.com) com a sua conta do GitHub.
2. Clique em **Add New → Project** e escolha o repositório `racha-de-viagem`.
3. Não precisa mudar nada: clique em **Deploy**.
4. Em cerca de 1 minuto sai um endereço como `racha-de-viagem.vercel.app`.
   A cada mudança enviada para o GitHub, a Vercel publica de novo sozinha.

### Ligar a leitura da nota com IA (opcional)

1. Crie uma chave em [console.anthropic.com](https://console.anthropic.com) (Settings → API Keys).
2. Na Vercel: projeto → **Settings → Environment Variables** → nome `ANTHROPIC_API_KEY`, cole a chave.
3. Em **Deployments**, clique nos três pontinhos do último e em **Redeploy**.
Sem a chave, o app funciona igual, só não preenche o gasto pela foto.

### Outros ajustes na Vercel (opcionais)

- **Analytics** → Enable: mostra quantas pessoas abrem o app, sem cookies.
- `NEXT_PUBLIC_CONTATO`: e-mail de contato que aparece na página de privacidade.

### Testes automáticos

A cada envio para o GitHub, `.github/workflows/testes.yml` roda tipos, lint, testes e build.

## Como o código está organizado

| Pasta | O que tem |
| --- | --- |
| `app/` | As telas. Cada pasta vira um endereço (`/nova`, `/v/[id]/fechar`...) |
| `components/` | Peças das telas (avatar, valor, card de Pix...). `components/ui/` são as peças base no estilo shadcn/ui |
| `lib/money.ts` | Dinheiro em centavos inteiros e formato `R$ 1.234,56` |
| `lib/split.ts` | Divisão igual, por valor exato e por porcentagem, sem perder centavo |
| `lib/settle.ts` | Saldos e o menor número de transferências (maior devedor paga ao maior credor) |
| `lib/pix.ts` | Código Pix copia e cola no padrão BR Code do Banco Central (com CRC16) |
| `lib/store.ts` | Camada de dados única: escolhe entre nuvem (`store-supabase.ts`) e navegador (`store-local.ts`) |
| `lib/sample.ts` | A viagem de exemplo "Casa de fim de semana" |
| `tests/` | Testes automáticos, incluindo o resultado esperado do exemplo |

O dinheiro nunca passa pelo app: o Pix vai direto para a chave de cada pessoa.
