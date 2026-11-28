# Racha da Viagem

Divida os gastos da viagem (ou da casa, do churrasco, do rolê) e acerte tudo no Pix.
Ninguém precisa baixar nada nem criar conta: uma pessoa cria a viagem e manda o link no grupo.

**Fase 2 (esta versão):** as viagens ficam na nuvem (Supabase). Quem abre o link vê a mesma viagem,
e o app atualiza sozinho quando alguém lança um gasto. A viagem de exemplo fica só no aparelho.

## Banco de dados (Supabase)

- O banco inteiro está em `supabase/schema.sql`. Para recriar, cole no SQL Editor do Supabase e clique em Run.
- As tabelas ficam fechadas; o app só chama as funções do banco, e cada uma pede o id da viagem (o código do link).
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
