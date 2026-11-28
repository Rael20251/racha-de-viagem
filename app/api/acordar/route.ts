// Despertador: a Vercel chama esta rota uma vez por dia (vercel.json) para o
// projeto grátis do Supabase não "dormir" depois de 7 dias sem uso.
import { supabaseConfig } from "@/lib/supabase-config";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!supabaseConfig) return Response.json({ ok: true, cloud: false });
  try {
    const res = await fetch(`${supabaseConfig.url}/rest/v1/rpc/ping`, {
      method: "POST",
      headers: { apikey: supabaseConfig.key, "Content-Type": "application/json" },
      body: "{}",
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    return Response.json({ ok: res.ok, status: res.status });
  } catch {
    return Response.json({ ok: false }, { status: 502 });
  }
}
