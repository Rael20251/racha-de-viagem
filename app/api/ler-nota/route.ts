// Lê a foto da nota com a IA do Claude e devolve descrição, valor e moeda.
// Só funciona com a variável ANTHROPIC_API_KEY configurada na Vercel.

import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_IMAGE_CHARS = 2_800_000; // ~2 MB em base64
const TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
type ImageType = (typeof TYPES)[number];

// Limite simples por endereço (por instância do servidor), para evitar abuso e custo
const hits = new Map<string, number[]>();
function tooMany(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60 * 60 * 1000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > 30;
}

export async function GET() {
  return NextResponse.json({ enabled: !!process.env.ANTHROPIC_API_KEY });
}

const SCHEMA = {
  type: "object",
  properties: {
    is_receipt: { type: "boolean", description: "A imagem é uma nota, cupom fiscal, recibo ou comprovante de pagamento?" },
    description: {
      type: "string",
      description: "Nome curto do gasto em português, até 30 letras, ex.: Mercado, Posto Shell, Restaurante Mangai, Uber",
    },
    total: { type: "string", description: "Valor TOTAL pago, só números com ponto decimal, ex.: 123.45. Vazio se não der para ler" },
    currency: { type: "string", description: "Código da moeda com 3 letras (BRL, USD, EUR, ARS...). BRL se for real" },
  },
  required: ["is_receipt", "description", "total", "currency"],
  additionalProperties: false,
} as const;

export async function POST(req: Request) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ error: "Leitura por IA desligada" }, { status: 503 });
  }
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "?";
  if (tooMany(ip)) return NextResponse.json({ error: "Muitas leituras. Tente mais tarde" }, { status: 429 });

  let image: string;
  try {
    ({ image } = (await req.json()) as { image: string });
  } catch {
    return NextResponse.json({ error: "Pedido inválido" }, { status: 400 });
  }
  const m = /^data:(image\/[a-z]+);base64,(.+)$/.exec(image ?? "");
  if (!m || !TYPES.includes(m[1] as ImageType) || image.length > MAX_IMAGE_CHARS) {
    return NextResponse.json({ error: "Imagem inválida" }, { status: 400 });
  }

  const client = new Anthropic();
  try {
    const response = await client.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: m[1] as ImageType, data: m[2] } },
            {
              type: "text",
              text:
                "Esta é a foto de uma nota de um gasto de viagem em grupo. Leia o nome do estabelecimento " +
                "(ou o tipo de gasto) e o valor total pago. Se houver gorjeta ou taxa de serviço incluída no total, use o total final.",
            },
          ],
        },
      ],
    });

    if (response.stop_reason === "refusal") return NextResponse.json({ error: "Não deu para ler" }, { status: 422 });
    const text = response.content.find((b) => b.type === "text");
    if (!text || text.type !== "text") return NextResponse.json({ error: "Não deu para ler" }, { status: 422 });

    const data = JSON.parse(text.text) as { is_receipt: boolean; description: string; total: string; currency: string };
    if (!data.is_receipt) return NextResponse.json({ error: "Não parece uma nota" }, { status: 422 });

    const total = Number(data.total);
    const amountCents = Number.isFinite(total) && total > 0 ? Math.round(total * 100) : undefined;
    const currency = /^[A-Z]{3}$/.test(data.currency) ? data.currency : "BRL";
    return NextResponse.json({
      description: data.description.trim().slice(0, 40) || undefined,
      amountCents,
      currency,
    });
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) {
      return NextResponse.json({ error: "IA ocupada. Tente de novo" }, { status: 429 });
    }
    if (err instanceof Anthropic.APIError) {
      console.error("ler-nota: erro da API", err.status, err.message);
      return NextResponse.json({ error: "Não deu para ler" }, { status: 502 });
    }
    console.error("ler-nota: erro", err);
    return NextResponse.json({ error: "Não deu para ler" }, { status: 500 });
  }
}
