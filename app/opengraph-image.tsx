import { ImageResponse } from "next/og";
import { OgCard } from "@/components/og-card";

export const alt = "Racha da Viagem";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    <OgCard title="Divida os gastos do rolê" subtitle="Sem baixar nada. No fim, todo mundo acerta no Pix." people={["B", "A", "G", "D"]} />,
    size,
  );
}
