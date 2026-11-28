import type { Metadata } from "next";
import { formatBRL } from "@/lib/money";
import { fetchTripSummary } from "@/lib/server-trip";

type Props = { params: Promise<{ id: string }>; children: React.ReactNode };

// Título e descrição que aparecem na prévia do link (WhatsApp, Telegram...)
export async function generateMetadata({ params }: Pick<Props, "params">): Promise<Metadata> {
  const { id } = await params;
  const t = await fetchTripSummary(id);
  if (!t) {
    return {
      title: "Racha da Viagem",
      description: "Lance o que você pagou e acerte tudo no Pix. Sem baixar nada.",
    };
  }
  const title = `${t.name} · Racha da Viagem`;
  const description = t.expenses
    ? `${t.people.length} pessoas · ${formatBRL(t.total)} em ${t.expenses} ${t.expenses === 1 ? "gasto" : "gastos"}. Lance o que você pagou e acerte no Pix.`
    : `${t.people.length} pessoas. Lance o que você pagou e no fim todo mundo acerta no Pix.`;
  return {
    title,
    description,
    openGraph: { title, description, type: "website", locale: "pt_BR", siteName: "Racha da Viagem" },
    robots: { index: false }, // viagens são privadas: não aparecem no Google
  };
}

export default function TripLayout({ children }: Props) {
  return children;
}
