import { describe, expect, it } from "vitest";
import { reminderText } from "@/lib/share";
import { formatBRL } from "@/lib/money";

describe("lembrete do WhatsApp", () => {
  it("lista só os Pix que faltam", () => {
    const t = reminderText("Praia", [{ from: "Ana", to: "Bruna", cents: 12050 }], "https://x/v/1", formatBRL);
    expect(t).toContain("Falta 1 Pix");
    expect(t).toContain("Ana → Bruna");
    expect(t).toContain("120,50");
    expect(t).toContain("https://x/v/1");
  });
  it("comemora quando ninguém deve", () => {
    expect(reminderText("Praia", [], "L", formatBRL)).toContain("todo mundo já pagou");
  });
});
