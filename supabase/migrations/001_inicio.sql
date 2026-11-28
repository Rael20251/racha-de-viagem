-- Racha da Viagem: banco de dados (Fase 2)
-- Cole tudo no SQL Editor do Supabase e clique em Run. Pode rodar de novo sem problema.
--
-- Segurança: as tabelas ficam fechadas (RLS ligado e sem regras), então ninguém
-- consegue listar as viagens dos outros. O app só fala com o banco pelas funções
-- abaixo, e cada função pede o id da viagem, que é o código secreto do link.

create table if not exists public.trips (
  id          text primary key check (char_length(id) between 6 and 40),
  name        text not null check (char_length(name) between 1 and 80),
  kind        text not null check (kind in ('viagem', 'casa', 'churrasco', 'role')),
  start_date  date,
  end_date    date,
  closed_at   timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.people (
  trip_id      text not null references public.trips (id) on delete cascade,
  id           text not null check (char_length(id) between 1 and 40),
  name         text not null check (char_length(name) between 1 and 40),
  pix_key      text check (char_length(pix_key) <= 77),
  pix_key_type text check (pix_key_type in ('cpf', 'celular', 'email', 'aleatoria')),
  position     int  not null default 0,
  primary key (trip_id, id)
);

create table if not exists public.expenses (
  trip_id      text not null references public.trips (id) on delete cascade,
  id           text not null check (char_length(id) between 1 and 40),
  description  text not null check (char_length(description) between 1 and 80),
  amount_cents bigint not null check (amount_cents > 0 and amount_cents <= 100000000),
  payer_id     text not null,
  split        jsonb not null,
  receipt      text check (char_length(receipt) <= 800000),
  created_at   timestamptz not null default now(),
  primary key (trip_id, id)
);

create table if not exists public.payments (
  trip_id text not null references public.trips (id) on delete cascade,
  key     text not null check (char_length(key) <= 90),
  paid    boolean not null default false,
  primary key (trip_id, key)
);

alter table public.trips    enable row level security;
alter table public.people   enable row level security;
alter table public.expenses enable row level security;
alter table public.payments enable row level security;
revoke all on public.trips, public.people, public.expenses, public.payments from anon, authenticated;

-- Monta a viagem inteira no mesmo formato do app (lib/types.ts)
create or replace function public.trip_json(p_id text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'id', t.id,
    'name', t.name,
    'kind', t.kind,
    'startDate', t.start_date,
    'endDate', t.end_date,
    'closedAt', t.closed_at,
    'createdAt', t.created_at,
    'updatedAt', t.updated_at
  )) || jsonb_build_object(
    'people', coalesce((
      select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
        'id', p.id, 'name', p.name, 'pixKey', p.pix_key, 'pixKeyType', p.pix_key_type
      )) order by p.position)
      from people p where p.trip_id = t.id), '[]'::jsonb),
    'expenses', coalesce((
      select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
        'id', e.id, 'description', e.description, 'amountCents', e.amount_cents,
        'payerId', e.payer_id, 'split', e.split, 'receipt', e.receipt, 'createdAt', e.created_at
      )) order by e.created_at, e.id)
      from expenses e where e.trip_id = t.id), '[]'::jsonb),
    'paid', coalesce((
      select jsonb_object_agg(m.key, m.paid) from payments m where m.trip_id = t.id and m.paid
    ), '{}'::jsonb)
  )
  from trips t where t.id = p_id;
$$;

create or replace function public.get_trip(p_id text) returns jsonb
language sql stable security definer set search_path = public as $$
  select public.trip_json(p_id);
$$;

create or replace function public.get_trips(p_ids text[]) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(public.trip_json(t.id) order by t.created_at desc), '[]'::jsonb)
  from trips t where t.id = any (p_ids[1:50]);
$$;

create or replace function public.touch_trip(p_id text) returns void
language sql security definer set search_path = public as $$
  update trips set updated_at = now() where id = p_id;
$$;

-- Cria a viagem (também usada para subir viagens que estavam só no aparelho)
create or replace function public.create_trip(p_trip jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_id text := p_trip->>'id';
  v_person jsonb;
  v_expense jsonb;
  v_pos int := 0;
begin
  if exists (select 1 from trips where id = v_id) then
    return public.trip_json(v_id);
  end if;
  if jsonb_array_length(coalesce(p_trip->'people', '[]')) not between 1 and 50 then
    raise exception 'Número de pessoas inválido';
  end if;
  if jsonb_array_length(coalesce(p_trip->'expenses', '[]')) > 500 then
    raise exception 'Gastos demais';
  end if;

  insert into trips (id, name, kind, start_date, end_date, closed_at, created_at)
  values (
    v_id, p_trip->>'name', p_trip->>'kind',
    nullif(p_trip->>'startDate', '')::date, nullif(p_trip->>'endDate', '')::date,
    (p_trip->>'closedAt')::timestamptz, coalesce((p_trip->>'createdAt')::timestamptz, now())
  );

  for v_person in select * from jsonb_array_elements(p_trip->'people') loop
    insert into people (trip_id, id, name, pix_key, pix_key_type, position)
    values (v_id, v_person->>'id', v_person->>'name', v_person->>'pixKey', v_person->>'pixKeyType', v_pos);
    v_pos := v_pos + 1;
  end loop;

  for v_expense in select * from jsonb_array_elements(coalesce(p_trip->'expenses', '[]')) loop
    insert into expenses (trip_id, id, description, amount_cents, payer_id, split, receipt, created_at)
    values (v_id, v_expense->>'id', v_expense->>'description', (v_expense->>'amountCents')::bigint,
            v_expense->>'payerId', v_expense->'split', v_expense->>'receipt',
            coalesce((v_expense->>'createdAt')::timestamptz, now()));
  end loop;

  insert into payments (trip_id, key, paid)
  select v_id, k, true from jsonb_each_text(coalesce(p_trip->'paid', '{}')) as x(k, v) where v = 'true';

  return public.trip_json(v_id);
end;
$$;

-- Adiciona ou edita um gasto. Mudou a conta: zera os "pago" e reabre a conta.
create or replace function public.upsert_expense(p_trip_id text, p_expense jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from trips where id = p_trip_id) then raise exception 'Viagem não encontrada'; end if;
  if (select count(*) from expenses where trip_id = p_trip_id) >= 500
     and not exists (select 1 from expenses where trip_id = p_trip_id and id = p_expense->>'id') then
    raise exception 'Gastos demais';
  end if;
  if not exists (select 1 from people where trip_id = p_trip_id and id = p_expense->>'payerId') then
    raise exception 'Pessoa não encontrada';
  end if;

  insert into expenses (trip_id, id, description, amount_cents, payer_id, split, receipt, created_at)
  values (p_trip_id, p_expense->>'id', p_expense->>'description', (p_expense->>'amountCents')::bigint,
          p_expense->>'payerId', p_expense->'split', p_expense->>'receipt',
          coalesce((p_expense->>'createdAt')::timestamptz, now()))
  on conflict (trip_id, id) do update set
    description = excluded.description, amount_cents = excluded.amount_cents,
    payer_id = excluded.payer_id, split = excluded.split, receipt = excluded.receipt;

  delete from payments where trip_id = p_trip_id;
  update trips set closed_at = null, updated_at = now() where id = p_trip_id;
  return public.trip_json(p_trip_id);
end;
$$;

create or replace function public.delete_expense(p_trip_id text, p_expense_id text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  delete from expenses where trip_id = p_trip_id and id = p_expense_id;
  delete from payments where trip_id = p_trip_id;
  update trips set closed_at = null, updated_at = now() where id = p_trip_id;
  return public.trip_json(p_trip_id);
end;
$$;

create or replace function public.update_person(p_trip_id text, p_person jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  update people set
    name = coalesce(p_person->>'name', name),
    pix_key = p_person->>'pixKey',
    pix_key_type = p_person->>'pixKeyType'
  where trip_id = p_trip_id and id = p_person->>'id';
  perform public.touch_trip(p_trip_id);
  return public.trip_json(p_trip_id);
end;
$$;

create or replace function public.set_paid(p_trip_id text, p_key text, p_paid boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from trips where id = p_trip_id) then raise exception 'Viagem não encontrada'; end if;
  insert into payments (trip_id, key, paid) values (p_trip_id, p_key, p_paid)
  on conflict (trip_id, key) do update set paid = excluded.paid;
  perform public.touch_trip(p_trip_id);
  return public.trip_json(p_trip_id);
end;
$$;

create or replace function public.close_trip(p_trip_id text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  update trips set closed_at = now(), updated_at = now() where id = p_trip_id;
  return public.trip_json(p_trip_id);
end;
$$;

-- Só as funções ficam liberadas para o app
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function
  public.get_trip(text), public.get_trips(text[]), public.create_trip(jsonb),
  public.upsert_expense(text, jsonb), public.delete_expense(text, text),
  public.update_person(text, jsonb), public.set_paid(text, text, boolean), public.close_trip(text)
to anon, authenticated;
