// Cartão final para compartilhar (imagem gerada no próprio celular, funciona sem internet)
import type { Trip } from "./types";
import { formatBRL } from "./money";
import { settle, totalSpent } from "./settle";
import { THEMES } from "@/components/trip-theme";

const W = 1080;
const H = 1350;

function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function fit(c: CanvasRenderingContext2D, text: string, max: number) {
  if (c.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && c.measureText(t + "…").width > max) t = t.slice(0, -1);
  return t + "…";
}

/** Quem pagou mais, quanto deu por pessoa e o número de Pix */
export function cardFacts(trip: Trip) {
  const total = totalSpent(trip);
  const paidBy: Record<string, number> = {};
  for (const e of trip.expenses) paidBy[e.payerId] = (paidBy[e.payerId] ?? 0) + e.amountCents;
  const topId = Object.entries(paidBy).sort((a, b) => b[1] - a[1])[0]?.[0];
  const top = trip.people.find((p) => p.id === topId);
  return {
    total,
    perPerson: trip.people.length ? Math.round(total / trip.people.length) : 0,
    pix: settle(trip).length,
    expenses: trip.expenses.length,
    top: top ? { name: top.name, cents: paidBy[top.id] } : null,
  };
}

export async function makeShareCard(trip: Trip): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext("2d")!;
  const theme = THEMES[trip.kind] ?? THEMES.viagem;
  const f = cardFacts(trip);
  await document.fonts?.ready;
  const bric = getComputedStyle(document.body).getPropertyValue("--font-bricolage").trim();
  const display = bric ? `${bric}, sans-serif` : "sans-serif";
  const body = getComputedStyle(document.body).fontFamily || "sans-serif";

  // fundo
  c.fillStyle = "#F4EEE3";
  c.fillRect(0, 0, W, H);

  // bilhete
  const x = 70, y = 90, w = W - 140, h = H - 260;
  c.fillStyle = theme.bg;
  roundRect(c, x, y, w, h, 48);
  c.fill();
  // recortes do bilhete
  c.fillStyle = "#F4EEE3";
  const cut = y + 560;
  c.beginPath();
  c.arc(x, cut, 34, 0, Math.PI * 2);
  c.arc(x + w, cut, 34, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = "rgba(255,255,255,0.35)";
  c.lineWidth = 4;
  c.setLineDash([14, 14]);
  c.beginPath();
  c.moveTo(x + 60, cut);
  c.lineTo(x + w - 60, cut);
  c.stroke();
  c.setLineDash([]);

  // sol
  c.fillStyle = theme.accent;
  c.globalAlpha = 0.9;
  c.beginPath();
  c.arc(x + w - 150, y + 150, 80, 0, Math.PI * 2);
  c.fill();
  c.globalAlpha = 1;

  c.fillStyle = "rgba(255,255,255,0.75)";
  c.font = `700 30px ${body}`;
  c.fillText("RACHA DA VIAGEM", x + 70, y + 110);

  c.fillStyle = "#fff";
  c.font = `800 76px ${display}`;
  c.fillText(fit(c, trip.name, w - 300), x + 70, y + 215);

  c.font = `600 40px ${body}`;
  c.fillStyle = "rgba(255,255,255,0.9)";
  c.fillText("Conta fechada! ✓", x + 70, y + 290);

  c.fillStyle = "rgba(255,255,255,0.65)";
  c.font = `700 28px ${body}`;
  c.fillText("TOTAL DA VIAGEM", x + 70, y + 400);
  c.fillStyle = "#fff";
  c.font = `800 110px ${display}`;
  c.fillText(fit(c, formatBRL(f.total), w - 140), x + 70, y + 505);

  // fatos
  const facts: [string, string][] = [
    ["POR PESSOA", formatBRL(f.perPerson)],
    ["PIX PARA ACERTAR", String(f.pix)],
    ["GASTOS LANÇADOS", String(f.expenses)],
    ["QUEM MAIS PAGOU", f.top ? f.top.name : "-"],
  ];
  facts.forEach(([label, value], i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const fx = x + 70 + col * (w / 2 - 20);
    const fy = cut + 110 + row * 170;
    c.fillStyle = "rgba(255,255,255,0.6)";
    c.font = `700 26px ${body}`;
    c.fillText(label, fx, fy);
    c.fillStyle = "#fff";
    c.font = `800 54px ${display}`;
    c.fillText(fit(c, value, w / 2 - 110), fx, fy + 66);
  });

  // pessoas
  const ppl = trip.people.slice(0, 10);
  ppl.forEach((p, i) => {
    const cx = x + 110 + i * 62;
    const cy = y + h - 90;
    c.fillStyle = i % 2 ? "#FDF0D3" : "#DCEBE2";
    c.beginPath();
    c.arc(cx, cy, 38, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = theme.bg;
    c.lineWidth = 6;
    c.stroke();
    c.fillStyle = "#1D1A16";
    c.font = `800 32px ${display}`;
    c.textAlign = "center";
    c.fillText(p.name.trim().charAt(0).toUpperCase(), cx, cy + 11);
    c.textAlign = "left";
  });

  // rodapé
  c.fillStyle = "#0F5B4C";
  c.font = `800 40px ${display}`;
  c.textAlign = "center";
  c.fillText("Viajou junto? Racha no Pix.", W / 2, H - 95);
  c.fillStyle = "#675D51";
  c.font = `500 30px ${body}`;
  c.fillText(window.location.host, W / 2, H - 50);
  c.textAlign = "left";

  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("Não deu para criar a imagem"))), "image/png"));
}

/** Compartilha a imagem (WhatsApp, Instagram...) ou baixa, se o celular não deixar */
export async function shareCard(trip: Trip): Promise<"shared" | "downloaded" | "cancelled"> {
  const blob = await makeShareCard(trip);
  const file = new File([blob], `racha-${trip.id}.png`, { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: trip.name, text: `Conta fechada: ${trip.name}` });
      return "shared";
    } catch (e) {
      if ((e as Error).name === "AbortError") return "cancelled";
    }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  return "downloaded";
}
