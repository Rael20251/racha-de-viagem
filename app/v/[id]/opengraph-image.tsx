import { ImageResponse } from "next/og";
import { OgCard } from "@/components/og-card";
import { formatBRL } from "@/lib/money";
import { fetchTripSummary } from "@/lib/server-trip";

export const alt = "Racha da Viagem";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await fetchTripSummary(id);
  const subtitle = !t
    ? "Divida os gastos e acerte tudo no Pix"
    : t.closed
      ? `Conta fechada! ${formatBRL(t.total)} no total`
      : t.expenses
        ? `${t.people.length} pessoas · ${formatBRL(t.total)} até agora`
        : `${t.people.length} pessoas · lance o que você pagou`;
  return new ImageResponse(<OgCard title={t?.name ?? "Bora dividir?"} subtitle={subtitle} people={t?.people ?? []} />, size);
}
