// Endereço do projeto no Supabase e a chave "publishable".
// Essa chave é feita para ficar no navegador: as tabelas são fechadas e o app só
// consegue chamar as funções de supabase/schema.sql. Nunca coloque aqui a chave "secret".
// Para usar outro projeto, defina NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY.
// Para rodar só no navegador (sem nuvem), defina NEXT_PUBLIC_SUPABASE_URL=off.

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://nalkoyxygysvgasdjulv.supabase.co";
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "sb_publishable_wboAQ0aRAuc5GbQ5QDZbpg_Z_R3raLA";

export const supabaseConfig = url === "off" ? null : { url, key };
