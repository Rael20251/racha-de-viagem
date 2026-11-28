-- Racha da Viagem: melhorias (pessoas, chave Pix protegida, quem lançou, moedas, fotos)
-- Rode depois do 001. Pode rodar de novo sem problema.

-- Colunas novas
alter table public.trips    add column if not exists creator_hash text;
alter table public.people   add column if not exists pix_owner_hash text;
alter table public.people   add column if not exists pix_changed_at timestamptz;
alter table public.expenses add column if not exists created_by text;
alter table public.expenses add column if not exists updated_by text;
alter table public.expenses add column if not exists updated_at timestamptz;
alter table public.expenses add column if not exists currency text not null default 'BRL'
  check (currency ~ '^[A-Z]{3}$');
alter table public.expenses add column if not exists original_cents bigint
  check (original_cents is null or (original_cents > 0 and original_cents <= 100000000000));
alter table public.expenses add column if not exists rate_e6 bigint
  check (rate_e6 is null or (rate_e6 > 0 and rate_e6 <= 100000000000));
revoke all on public.trips, public.people, public.expenses, public.payments from anon, authenticated;

-- "Segredo do aparelho" vira um resumo (hash): o banco nunca guarda o segredo em si
create or replace function public.secret_hash(p_secret text) returns text
language sql immutable as $$
  select case when p_secret is null or char_length(p_secret) < 16 then null
              else encode(sha256(convert_to(p_secret, 'UTF8')), 'hex') end;
$$;

create or replace function public.trip_json(p_id text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'id', t.id, 'name', t.name, 'kind', t.kind,
    'startDate', t.start_date, 'endDate', t.end_date,
    'closedAt', t.closed_at, 'createdAt', t.created_at, 'updatedAt', t.updated_at
  )) || jsonb_build_object(
    'people', coalesce((
      select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
        'id', p.id, 'name', p.name, 'pixKey', p.pix_key, 'pixKeyType', p.pix_key_type,
        'pixLocked', case when p.pix_owner_hash is not null then true end,
        'pixChangedAt', p.pix_changed_at
      )) order by p.position)
      from people p where p.trip_id = t.id), '[]'::jsonb),
    'expenses', coalesce((
      select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
        'id', e.id, 'description', e.description, 'amountCents', e.amount_cents,
        'payerId', e.payer_id, 'split', e.split, 'receipt', e.receipt, 'createdAt', e.created_at,
        'createdBy', e.created_by, 'updatedBy', e.updated_by, 'updatedAt', e.updated_at,
        'currency', case when e.currency <> 'BRL' then e.currency end,
        'originalCents', e.original_cents, 'rateE6', e.rate_e6
      )) order by e.created_at, e.id)
      from expenses e where e.trip_id = t.id), '[]'::jsonb),
    'paid', coalesce((
      select jsonb_object_agg(m.key, m.paid) from payments m where m.trip_id = t.id and m.paid
    ), '{}'::jsonb)
  )
  from trips t where t.id = p_id;
$$;

-- Cria a viagem; quem cria guarda o "segredo de criador" (pode apagar a viagem e liberar chaves)
drop function if exists public.create_trip(jsonb);
create or replace function public.create_trip(p_trip jsonb, p_secret text default null) returns jsonb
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

  insert into trips (id, name, kind, start_date, end_date, closed_at, created_at, creator_hash)
  values (
    v_id, p_trip->>'name', p_trip->>'kind',
    nullif(p_trip->>'startDate', '')::date, nullif(p_trip->>'endDate', '')::date,
    (p_trip->>'closedAt')::timestamptz, coalesce((p_trip->>'createdAt')::timestamptz, now()),
    public.secret_hash(p_secret)
  );

  for v_person in select * from jsonb_array_elements(p_trip->'people') loop
    insert into people (trip_id, id, name, pix_key, pix_key_type, position)
    values (v_id, v_person->>'id', v_person->>'name', v_person->>'pixKey', v_person->>'pixKeyType', v_pos);
    v_pos := v_pos + 1;
  end loop;

  for v_expense in select * from jsonb_array_elements(coalesce(p_trip->'expenses', '[]')) loop
    insert into expenses (trip_id, id, description, amount_cents, payer_id, split, receipt, created_at,
                          created_by, currency, original_cents, rate_e6)
    values (v_id, v_expense->>'id', v_expense->>'description', (v_expense->>'amountCents')::bigint,
            v_expense->>'payerId', v_expense->'split', v_expense->>'receipt',
            coalesce((v_expense->>'createdAt')::timestamptz, now()),
            v_expense->>'createdBy', coalesce(v_expense->>'currency', 'BRL'),
            (v_expense->>'originalCents')::bigint, (v_expense->>'rateE6')::bigint);
  end loop;

  insert into payments (trip_id, key, paid)
  select v_id, k, true from jsonb_each_text(coalesce(p_trip->'paid', '{}')) as x(k, v) where v = 'true';

  return public.trip_json(v_id);
end;
$$;

-- Adiciona ou edita um gasto, guardando quem lançou e quem editou
drop function if exists public.upsert_expense(text, jsonb);
create or replace function public.upsert_expense(p_trip_id text, p_expense jsonb, p_by text default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_currency text := coalesce(nullif(p_expense->>'currency', ''), 'BRL');
begin
  if not exists (select 1 from trips where id = p_trip_id) then raise exception 'Viagem não encontrada'; end if;
  if (select count(*) from expenses where trip_id = p_trip_id) >= 500
     and not exists (select 1 from expenses where trip_id = p_trip_id and id = p_expense->>'id') then
    raise exception 'Gastos demais';
  end if;
  if not exists (select 1 from people where trip_id = p_trip_id and id = p_expense->>'payerId') then
    raise exception 'Pessoa não encontrada';
  end if;
  if p_by is not null and not exists (select 1 from people where trip_id = p_trip_id and id = p_by) then
    p_by := null;
  end if;

  insert into expenses (trip_id, id, description, amount_cents, payer_id, split, receipt, created_at,
                        created_by, currency, original_cents, rate_e6)
  values (p_trip_id, p_expense->>'id', p_expense->>'description', (p_expense->>'amountCents')::bigint,
          p_expense->>'payerId', p_expense->'split', p_expense->>'receipt',
          coalesce((p_expense->>'createdAt')::timestamptz, now()),
          p_by, v_currency,
          case when v_currency <> 'BRL' then (p_expense->>'originalCents')::bigint end,
          case when v_currency <> 'BRL' then (p_expense->>'rateE6')::bigint end)
  on conflict (trip_id, id) do update set
    description = excluded.description, amount_cents = excluded.amount_cents,
    payer_id = excluded.payer_id, split = excluded.split, receipt = excluded.receipt,
    currency = excluded.currency, original_cents = excluded.original_cents, rate_e6 = excluded.rate_e6,
    updated_by = p_by, updated_at = now();

  delete from payments where trip_id = p_trip_id;
  update trips set closed_at = null, updated_at = now() where id = p_trip_id;
  return public.trip_json(p_trip_id);
end;
$$;

-- Dados da viagem (nome, tipo, datas)
create or replace function public.update_trip(p_trip_id text, p_fields jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  update trips set
    name = coalesce(nullif(p_fields->>'name', ''), name),
    kind = coalesce(p_fields->>'kind', kind),
    start_date = nullif(p_fields->>'startDate', '')::date,
    end_date = nullif(p_fields->>'endDate', '')::date,
    updated_at = now()
  where id = p_trip_id;
  return public.trip_json(p_trip_id);
end;
$$;

-- Pessoas: adicionar, renomear, tirar
create or replace function public.add_person(p_trip_id text, p_person jsonb) returns jsonb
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
  perform public.touch_trip(p_trip_id);
  return public.trip_json(p_trip_id);
end;
$$;

create or replace function public.rename_person(p_trip_id text, p_person_id text, p_name text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from people where trip_id = p_trip_id and id <> p_person_id and lower(name) = lower(trim(p_name))) then
    raise exception 'Já tem alguém com esse nome. Use um apelido para diferenciar';
  end if;
  update people set name = trim(p_name) where trip_id = p_trip_id and id = p_person_id;
  perform public.touch_trip(p_trip_id);
  return public.trip_json(p_trip_id);
end;
$$;

create or replace function public.remove_person(p_trip_id text, p_person_id text) returns jsonb
language plpgsql security definer set search_path = public as $$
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
  delete from people where trip_id = p_trip_id and id = p_person_id;
  perform public.touch_trip(p_trip_id);
  return public.trip_json(p_trip_id);
end;
$$;

-- Chave Pix protegida: o primeiro aparelho que cadastra vira o "dono" da chave daquela pessoa.
-- Só esse aparelho troca a chave (ou quem criou a viagem libera para cadastrar de novo).
drop function if exists public.update_person(text, jsonb);
create or replace function public.set_pix_key(
  p_trip_id text, p_person_id text, p_key text, p_type text, p_secret text
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_hash text := public.secret_hash(p_secret);
  v_person people%rowtype;
begin
  if v_hash is null then raise exception 'Aparelho não identificado'; end if;
  select * into v_person from people where trip_id = p_trip_id and id = p_person_id;
  if not found then raise exception 'Pessoa não encontrada'; end if;
  if v_person.pix_owner_hash is not null and v_person.pix_owner_hash <> v_hash then
    raise exception 'A chave Pix de % foi cadastrada em outro celular. Só esse celular pode trocar, ou quem criou a viagem libera nos Ajustes', v_person.name;
  end if;
  update people set
    pix_key = nullif(p_key, ''),
    pix_key_type = case when nullif(p_key, '') is null then null else p_type end,
    pix_owner_hash = v_hash,
    pix_changed_at = case
      when v_person.pix_key is not null and v_person.pix_key is distinct from nullif(p_key, '') then now()
      else v_person.pix_changed_at end
  where trip_id = p_trip_id and id = p_person_id;
  perform public.touch_trip(p_trip_id);
  return public.trip_json(p_trip_id);
end;
$$;

create or replace function public.release_pix(p_trip_id text, p_person_id text, p_secret text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from trips where id = p_trip_id and creator_hash = public.secret_hash(p_secret)) then
    raise exception 'Só quem criou a viagem pode liberar a chave';
  end if;
  update people set pix_owner_hash = null where trip_id = p_trip_id and id = p_person_id;
  perform public.touch_trip(p_trip_id);
  return public.trip_json(p_trip_id);
end;
$$;

create or replace function public.delete_trip(p_trip_id text, p_secret text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from trips where id = p_trip_id and creator_hash = public.secret_hash(p_secret)) then
    raise exception 'Só quem criou a viagem pode apagar para todos';
  end if;
  delete from trips where id = p_trip_id;
  return true;
end;
$$;

create or replace function public.trip_exists(p_id text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from trips where id = p_id);
$$;

-- Fotos das notas: pasta pública "notas" (só aceita imagem até 2 MB; ninguém lista os arquivos)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('notas', 'notas', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "notas: enviar" on storage.objects;
create policy "notas: enviar" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'notas' and public.trip_exists((storage.foldername(name))[1]));

-- Só as funções ficam liberadas para o app
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function
  public.get_trip(text), public.get_trips(text[]), public.create_trip(jsonb, text),
  public.upsert_expense(text, jsonb, text), public.delete_expense(text, text),
  public.update_trip(text, jsonb), public.add_person(text, jsonb), public.rename_person(text, text, text),
  public.remove_person(text, text), public.set_pix_key(text, text, text, text, text),
  public.release_pix(text, text, text), public.delete_trip(text, text),
  public.set_paid(text, text, boolean), public.close_trip(text), public.trip_exists(text)
to anon, authenticated;
