-- Racha da Viagem: confiança do grupo.
-- Rode depois do 003. Pode rodar de novo sem problema.
--
-- 1) Nome reservado: quando alguém escolhe "quem é você", aquele nome fica preso ao celular
--    (segredo do aparelho) ou à conta. Outro celular não consegue se passar por essa pessoa.
--    Quem criou a viagem libera o nome nos Ajustes (trocou de celular, escolheu errado...).
-- 2) "Pago": só quem paga, quem recebe ou quem criou marca.
-- 3) Trava do acerto: com algum Pix marcado como pago (ou a conta fechada), os gastos ficam
--    travados. Para mudar, alguém da viagem "reabre" e os "pago" voltam a zero.
-- 4) Histórico: cada mudança fica registrada (quem, quando, o quê).
-- 5) Apagar a própria conta (LGPD) e registro de erros do app.
-- 6) Fotos de notas que ninguém usa mais podem ser apagadas.

-- Histórico
create table if not exists public.trip_log (
  id      bigserial primary key,
  trip_id text not null references public.trips (id) on delete cascade,
  at      timestamptz not null default now(),
  who     text,
  action  text not null,
  detail  jsonb not null default '{}'::jsonb
);
create index if not exists trip_log_trip on public.trip_log (trip_id, at desc);

-- Erros do app (para consertar antes de alguém reclamar)
create table if not exists public.app_errors (
  id      bigserial primary key,
  at      timestamptz not null default now(),
  message text not null,
  url     text,
  agent   text
);

alter table public.trip_log   enable row level security;
alter table public.app_errors enable row level security;
revoke all on public.trips, public.people, public.expenses, public.payments, public.trip_log, public.app_errors
  from anon, authenticated;

-- Essa pessoa é "minha"? (pela conta ou pelo segredo deste celular)
create or replace function public.owns(p_trip_id text, p_person_id text, p_secret text) returns boolean
language sql stable security definer set search_path = public as $$
  select p_person_id is not null and exists (
    select 1 from people p where p.trip_id = p_trip_id and p.id = p_person_id and (
      (auth.uid() is not null and p.user_id = auth.uid())
      or (p.pix_owner_hash is not null and p.pix_owner_hash = public.secret_hash(p_secret))));
$$;

-- Quem está fazendo a mudança (só se for de verdade essa pessoa)
create or replace function public.who(p_trip_id text, p_by text, p_secret text) returns text
language sql stable security definer set search_path = public as $$
  select case when public.owns(p_trip_id, p_by, p_secret) then p_by end;
$$;

create or replace function public.add_log(p_trip_id text, p_who text, p_action text, p_detail jsonb default '{}')
returns void language sql security definer set search_path = public as $$
  insert into trip_log (trip_id, who, action, detail) values (p_trip_id, p_who, p_action, coalesce(p_detail, '{}'));
$$;

create or replace function public.is_locked(p_trip_id text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from trips where id = p_trip_id and closed_at is not null)
      or exists (select 1 from payments where trip_id = p_trip_id and paid);
$$;

create or replace function public.require_unlocked(p_trip_id text) returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if public.is_locked(p_trip_id) then
    raise exception 'A conta já está no acerto. Para mudar os gastos, toque em "Reabrir a conta" (os Pix marcados como pagos voltam a zero)';
  end if;
end;
$$;

-- A viagem + quais pessoas são deste celular/conta
drop function if exists public.get_trip(text);
create or replace function public.get_trip(p_id text, p_secret text default null) returns jsonb
language sql stable security definer set search_path = public as $$
  select public.trip_json(p_id) || jsonb_build_object(
    'mine', coalesce((select jsonb_agg(p.id) from people p where p.trip_id = p_id and public.owns(p_id, p.id, p_secret)), '[]'::jsonb),
    'locked', public.is_locked(p_id))
  where exists (select 1 from trips where id = p_id);
$$;

-- "Quem é você?": reserva o nome para este celular (e para a conta, se tiver)
create or replace function public.claim_person(p_trip_id text, p_person_id text, p_secret text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_hash text := public.secret_hash(p_secret);
  v_person people%rowtype;
begin
  if v_hash is null and auth.uid() is null then raise exception 'Aparelho não identificado'; end if;
  select * into v_person from people where trip_id = p_trip_id and id = p_person_id;
  if not found then raise exception 'Pessoa não encontrada'; end if;
  if not public.owns(p_trip_id, p_person_id, p_secret) and (
       (v_person.user_id is not null and v_person.user_id is distinct from auth.uid())
       or (v_person.pix_owner_hash is not null and v_person.pix_owner_hash <> coalesce(v_hash, ''))) then
    raise exception 'Esse nome já foi escolhido em outro celular. Se é você, peça para quem criou a viagem liberar nos Ajustes';
  end if;
  -- trocou de nome neste celular: solta o nome antigo (se ele ainda não cadastrou chave Pix)
  update people set pix_owner_hash = null
  where trip_id = p_trip_id and id <> p_person_id and pix_owner_hash = v_hash and pix_key is null;
  if auth.uid() is not null then
    update people set user_id = null where trip_id = p_trip_id and user_id = auth.uid() and id <> p_person_id;
  end if;
  update people set
    pix_owner_hash = coalesce(v_hash, pix_owner_hash),
    user_id = coalesce(auth.uid(), user_id)
  where trip_id = p_trip_id and id = p_person_id;
  if v_person.pix_owner_hash is null and v_person.user_id is null then
    perform public.add_log(p_trip_id, p_person_id, 'entrou');
  end if;
  return public.get_trip(p_trip_id, p_secret);
end;
$$;

-- Gastos (travados durante o acerto)
drop function if exists public.upsert_expense(text, jsonb, text);
create or replace function public.upsert_expense(p_trip_id text, p_expense jsonb, p_by text default null, p_secret text default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_currency text := coalesce(nullif(p_expense->>'currency', ''), 'BRL');
  v_who text := public.who(p_trip_id, p_by, p_secret);
  v_old expenses%rowtype;
begin
  if not exists (select 1 from trips where id = p_trip_id) then raise exception 'Viagem não encontrada'; end if;
  perform public.require_unlocked(p_trip_id);
  if (select count(*) from expenses where trip_id = p_trip_id) >= 500
     and not exists (select 1 from expenses where trip_id = p_trip_id and id = p_expense->>'id') then
    raise exception 'Gastos demais';
  end if;
  if not exists (select 1 from people where trip_id = p_trip_id and id = p_expense->>'payerId') then
    raise exception 'Pessoa não encontrada';
  end if;
  select * into v_old from expenses where trip_id = p_trip_id and id = p_expense->>'id';

  insert into expenses (trip_id, id, description, amount_cents, payer_id, split, receipt, created_at,
                        created_by, currency, original_cents, rate_e6)
  values (p_trip_id, p_expense->>'id', p_expense->>'description', (p_expense->>'amountCents')::bigint,
          p_expense->>'payerId', p_expense->'split', p_expense->>'receipt',
          coalesce((p_expense->>'createdAt')::timestamptz, now()),
          v_who, v_currency,
          case when v_currency <> 'BRL' then (p_expense->>'originalCents')::bigint end,
          case when v_currency <> 'BRL' then (p_expense->>'rateE6')::bigint end)
  on conflict (trip_id, id) do update set
    description = excluded.description, amount_cents = excluded.amount_cents,
    payer_id = excluded.payer_id, split = excluded.split, receipt = excluded.receipt,
    currency = excluded.currency, original_cents = excluded.original_cents, rate_e6 = excluded.rate_e6,
    updated_by = v_who, updated_at = now();

  if v_old.id is null then
    perform public.add_log(p_trip_id, v_who, 'gasto_novo', jsonb_build_object(
      'description', p_expense->>'description', 'amountCents', (p_expense->>'amountCents')::bigint));
  elsif v_old.amount_cents <> (p_expense->>'amountCents')::bigint
     or v_old.description <> p_expense->>'description'
     or v_old.payer_id <> p_expense->>'payerId'
     or v_old.split <> p_expense->'split' then
    perform public.add_log(p_trip_id, v_who, 'gasto_editado', jsonb_build_object(
      'description', p_expense->>'description',
      'oldDescription', v_old.description,
      'amountCents', (p_expense->>'amountCents')::bigint,
      'oldAmountCents', v_old.amount_cents,
      'payerChanged', v_old.payer_id <> p_expense->>'payerId',
      'splitChanged', v_old.split <> p_expense->'split'));
  end if;

  update trips set closed_at = null, updated_at = now() where id = p_trip_id;
  return public.trip_json(p_trip_id);
end;
$$;

drop function if exists public.delete_expense(text, text);
create or replace function public.delete_expense(p_trip_id text, p_expense_id text, p_by text default null, p_secret text default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_old expenses%rowtype;
begin
  perform public.require_unlocked(p_trip_id);
  select * into v_old from expenses where trip_id = p_trip_id and id = p_expense_id;
  if not found then return public.trip_json(p_trip_id); end if;
  delete from expenses where trip_id = p_trip_id and id = p_expense_id;
  perform public.add_log(p_trip_id, public.who(p_trip_id, p_by, p_secret), 'gasto_apagado',
    jsonb_build_object('description', v_old.description, 'amountCents', v_old.amount_cents));
  update trips set closed_at = null, updated_at = now() where id = p_trip_id;
  return public.trip_json(p_trip_id);
end;
$$;

-- "Pago": só quem paga, quem recebe ou quem criou
drop function if exists public.set_paid(text, text, boolean);
create or replace function public.set_paid(p_trip_id text, p_key text, p_paid boolean, p_by text default null, p_secret text default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_from text := split_part(p_key, '>', 1);
  v_to text := split_part(p_key, '>', 2);
  v_who text := public.who(p_trip_id, p_by, p_secret);
begin
  if not exists (select 1 from trips where id = p_trip_id) then raise exception 'Viagem não encontrada'; end if;
  if not public.is_creator(p_trip_id, p_secret) and (v_who is null or v_who not in (v_from, v_to)) then
    raise exception 'Só quem paga ou quem recebe pode marcar esse Pix';
  end if;
  insert into payments (trip_id, key, paid) values (p_trip_id, p_key, p_paid)
  on conflict (trip_id, key) do update set paid = excluded.paid;
  perform public.add_log(p_trip_id, v_who, case when p_paid then 'pix_pago' else 'pix_desmarcado' end,
    jsonb_build_object('from', v_from, 'to', v_to));
  perform public.touch_trip(p_trip_id);
  return public.trip_json(p_trip_id);
end;
$$;

-- Reabrir: destrava os gastos e zera os "pago"
create or replace function public.reopen_trip(p_trip_id text, p_by text default null, p_secret text default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_who text := public.who(p_trip_id, p_by, p_secret);
begin
  if v_who is null and not public.is_creator(p_trip_id, p_secret) then
    raise exception 'Escolha quem é você na viagem para reabrir a conta';
  end if;
  delete from payments where trip_id = p_trip_id;
  update trips set closed_at = null, updated_at = now() where id = p_trip_id;
  perform public.add_log(p_trip_id, v_who, 'reaberta');
  return public.trip_json(p_trip_id);
end;
$$;

drop function if exists public.close_trip(text);
create or replace function public.close_trip(p_trip_id text, p_by text default null, p_secret text default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  update trips set closed_at = now(), updated_at = now() where id = p_trip_id;
  perform public.add_log(p_trip_id, public.who(p_trip_id, p_by, p_secret), 'fechada');
  return public.trip_json(p_trip_id);
end;
$$;

-- Pessoas e dados da viagem: mesmas regras de antes, agora com histórico
drop function if exists public.update_trip(text, jsonb);
create or replace function public.update_trip(p_trip_id text, p_fields jsonb, p_by text default null, p_secret text default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_old trips%rowtype;
begin
  select * into v_old from trips where id = p_trip_id;
  if not found then raise exception 'Viagem não encontrada'; end if;
  update trips set
    name = coalesce(nullif(p_fields->>'name', ''), name),
    kind = coalesce(p_fields->>'kind', kind),
    start_date = nullif(p_fields->>'startDate', '')::date,
    end_date = nullif(p_fields->>'endDate', '')::date,
    updated_at = now()
  where id = p_trip_id;
  perform public.add_log(p_trip_id, public.who(p_trip_id, p_by, p_secret), 'viagem_editada',
    jsonb_build_object('name', coalesce(nullif(p_fields->>'name', ''), v_old.name), 'oldName', v_old.name));
  return public.trip_json(p_trip_id);
end;
$$;

drop function if exists public.add_person(text, jsonb);
create or replace function public.add_person(p_trip_id text, p_person jsonb, p_by text default null, p_secret text default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from trips where id = p_trip_id) then raise exception 'Viagem não encontrada'; end if;
  if (select count(*) from people where trip_id = p_trip_id) >= 50 then raise exception 'Pessoas demais'; end if;
  if exists (select 1 from people where trip_id = p_trip_id and lower(name) = lower(trim(p_person->>'name'))) then
    raise exception 'Já tem alguém com esse nome. Use um apelido para diferenciar';
  end if;
  insert into people (trip_id, id, name, position)
  values (p_trip_id, p_person->>'id', trim(p_person->>'name'),
          coalesce((select max(position) + 1 from people where trip_id = p_trip_id), 0));
  perform public.add_log(p_trip_id, public.who(p_trip_id, p_by, p_secret), 'pessoa_nova',
    jsonb_build_object('name', trim(p_person->>'name')));
  perform public.touch_trip(p_trip_id);
  return public.trip_json(p_trip_id);
end;
$$;

drop function if exists public.rename_person(text, text, text);
create or replace function public.rename_person(p_trip_id text, p_person_id text, p_name text, p_by text default null, p_secret text default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_old text;
begin
  if exists (select 1 from people where trip_id = p_trip_id and id <> p_person_id and lower(name) = lower(trim(p_name))) then
    raise exception 'Já tem alguém com esse nome. Use um apelido para diferenciar';
  end if;
  select name into v_old from people where trip_id = p_trip_id and id = p_person_id;
  update people set name = trim(p_name) where trip_id = p_trip_id and id = p_person_id;
  perform public.add_log(p_trip_id, public.who(p_trip_id, p_by, p_secret), 'pessoa_renomeada',
    jsonb_build_object('name', trim(p_name), 'oldName', v_old));
  perform public.touch_trip(p_trip_id);
  return public.trip_json(p_trip_id);
end;
$$;

drop function if exists public.remove_person(text, text);
create or replace function public.remove_person(p_trip_id text, p_person_id text, p_by text default null, p_secret text default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_old text;
begin
  if exists (
    select 1 from expenses e where e.trip_id = p_trip_id and (
      e.payer_id = p_person_id
      or e.split->'participants' ? p_person_id
      or e.split->'shares' ? p_person_id
      or e.split->'percents' ? p_person_id)
  ) then
    raise exception 'Essa pessoa já está em algum gasto. Tire ela dos gastos primeiro';
  end if;
  if (select count(*) from people where trip_id = p_trip_id) <= 2 then
    raise exception 'A viagem precisa de pelo menos 2 pessoas';
  end if;
  select name into v_old from people where trip_id = p_trip_id and id = p_person_id;
  delete from people where trip_id = p_trip_id and id = p_person_id;
  perform public.add_log(p_trip_id, public.who(p_trip_id, p_by, p_secret), 'pessoa_saiu', jsonb_build_object('name', v_old));
  perform public.touch_trip(p_trip_id);
  return public.trip_json(p_trip_id);
end;
$$;

-- Chave Pix: igual ao 003, agora com histórico (sem guardar a chave no histórico)
create or replace function public.set_pix_key(
  p_trip_id text, p_person_id text, p_key text, p_type text, p_secret text
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_hash text := public.secret_hash(p_secret);
  v_person people%rowtype;
  v_mine boolean;
begin
  select * into v_person from people where trip_id = p_trip_id and id = p_person_id;
  if not found then raise exception 'Pessoa não encontrada'; end if;
  v_mine := public.owns(p_trip_id, p_person_id, p_secret);
  if v_hash is null and not v_mine then raise exception 'Aparelho não identificado'; end if;
  if not v_mine and (v_person.user_id is not null or v_person.pix_owner_hash is not null) then
    raise exception 'A chave Pix de % foi cadastrada em outro celular. Só esse celular pode trocar, ou quem criou a viagem libera nos Ajustes', v_person.name;
  end if;
  update people set
    pix_key = nullif(p_key, ''),
    pix_key_type = case when nullif(p_key, '') is null then null else p_type end,
    pix_owner_hash = coalesce(v_hash, pix_owner_hash),
    pix_changed_at = case
      when v_person.pix_key is not null and v_person.pix_key is distinct from nullif(p_key, '') then now()
      else v_person.pix_changed_at end
  where trip_id = p_trip_id and id = p_person_id;
  if v_person.pix_key is distinct from nullif(p_key, '') then
    perform public.add_log(p_trip_id, p_person_id,
      case when v_person.pix_key is null then 'pix_cadastrado' else 'pix_trocado' end);
  end if;
  perform public.touch_trip(p_trip_id);
  return public.trip_json(p_trip_id);
end;
$$;

create or replace function public.release_pix(p_trip_id text, p_person_id text, p_secret text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_creator(p_trip_id, p_secret) then
    raise exception 'Só quem criou a viagem pode liberar o nome';
  end if;
  update people set pix_owner_hash = null, user_id = null where trip_id = p_trip_id and id = p_person_id;
  perform public.add_log(p_trip_id, null, 'nome_liberado',
    jsonb_build_object('name', (select name from people where trip_id = p_trip_id and id = p_person_id)));
  perform public.touch_trip(p_trip_id);
  return public.trip_json(p_trip_id);
end;
$$;

-- Histórico da viagem (mais novo primeiro)
create or replace function public.get_log(p_trip_id text) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
    'at', l.at, 'who', l.who, 'action', l.action, 'detail', l.detail)) order by l.at desc, l.id desc), '[]'::jsonb)
  from (select * from trip_log where trip_id = p_trip_id order by at desc, id desc limit 200) l;
$$;

-- LGPD: apagar a própria conta (as viagens continuam para os amigos, sem ligação com a conta)
create or replace function public.delete_my_account() returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Entre na sua conta'; end if;
  update people set user_id = null where user_id = auth.uid();
  update trips set creator_id = null where creator_id = auth.uid();
  delete from auth.users where id = auth.uid();
  return true;
end;
$$;

-- Erros do app (no máximo 300 por hora, mensagens curtas)
create or replace function public.report_error(p_message text, p_url text default null, p_agent text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from app_errors where at > now() - interval '1 hour') >= 300 then return; end if;
  insert into app_errors (message, url, agent)
  values (left(coalesce(p_message, '?'), 1000), left(p_url, 300), left(p_agent, 300));
  delete from app_errors where at < now() - interval '30 days';
end;
$$;

-- Despertador: uma chamada leve para o projeto não "dormir" no plano grátis
create or replace function public.ping() returns text
language sql stable security definer set search_path = public as $$
  select 'ok:' || (select count(*) from trips)::text;
$$;

-- Fotos de notas que nenhum gasto usa mais (gasto apagado, foto trocada, viagem apagada)
create or replace function public.receipt_orphan(p_name text) returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (select 1 from expenses where receipt like '%/notas/' || p_name);
$$;

drop policy if exists "notas: limpar" on storage.objects;
create policy "notas: limpar" on storage.objects for delete to anon, authenticated
  using (bucket_id = 'notas' and public.receipt_orphan(name));
drop policy if exists "notas: ver sobras" on storage.objects;
create policy "notas: ver sobras" on storage.objects for select to anon, authenticated
  using (bucket_id = 'notas' and public.receipt_orphan(name));

-- Só as funções ficam liberadas para o app
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function
  public.get_trip(text, text), public.get_trips(text[]), public.create_trip(jsonb, text),
  public.claim_person(text, text, text), public.get_log(text),
  public.upsert_expense(text, jsonb, text, text), public.delete_expense(text, text, text, text),
  public.set_paid(text, text, boolean, text, text), public.reopen_trip(text, text, text),
  public.close_trip(text, text, text), public.update_trip(text, jsonb, text, text),
  public.add_person(text, jsonb, text, text), public.rename_person(text, text, text, text, text),
  public.remove_person(text, text, text, text), public.set_pix_key(text, text, text, text, text),
  public.release_pix(text, text, text), public.delete_trip(text, text),
  public.trip_exists(text), public.receipt_orphan(text), public.report_error(text, text, text), public.ping()
to anon, authenticated;
grant execute on function public.my_trips(), public.claim_creator(text, text), public.join_trip(text, text),
  public.delete_my_account()
to authenticated;
