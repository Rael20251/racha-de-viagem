/** Link do WhatsApp com a mensagem pronta (a pessoa escolhe o grupo). */
export function whatsappUrl(text: string) {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function tripUrl(tripId: string) {
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  return `${origin}/v/${tripId}`;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // navegadores antigos
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  }
}

/** Lembrete para o grupo: quem ainda falta pagar quem. */
export function reminderText(
  tripName: string,
  pending: { from: string; to: string; cents: number }[],
  link: string,
  money: (cents: number) => string,
) {
  if (pending.length === 0) return `"${tripName}": todo mundo já pagou! 🎉 ${link}`;
  const lines = pending.map((p) => `• ${p.from} → ${p.to}: ${money(p.cents)}`);
  return [
    `Oi, gente! Lembrete do acerto de "${tripName}" 💸`,
    `${pending.length === 1 ? "Falta 1 Pix" : `Faltam ${pending.length} Pix`}:`,
    ...lines,
    "",
    `A chave Pix de cada um está aqui: ${link}`,
  ].join("\n");
}
