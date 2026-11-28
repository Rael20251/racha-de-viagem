-- Racha da Viagem: conta (e-mail e senha) para quem organiza.
-- Rode depois do 002. Pode rodar de novo sem problema.
--
-- Como funciona:
-- - Para CRIAR uma viagem é preciso entrar na conta. A viagem fica ligada a ela
--   (trips.creator_id) e aparece em qualquer aparelho em que a pessoa entrar.
-- - Os amigos continuam sem cadastro: abrem o link, escolhem o nome e lançam.
--   A chave Pix deles continua protegida pelo "segredo do aparelho" (002).
-- - Quem tem conta e escolhe o próprio nome na viagem fica ligado a essa pessoa
--   (people.user_id): em outro aparelho, o app já sabe quem é e deixa trocar a chave Pix.
-- - Poderes de quem criou (apagar a viagem, liberar chave Pix): pela conta ou pelo
--   aparelho que criou a viagem antes das contas existirem.

alter table public.trips  add column if not exists creator_id uuid references auth.users (id) on delete set null;
alter table public.people add column if not exists user_id    uuid references auth.users (id) on delete set null;
create unique index if not exists people_one_per_user on public.people (trip_id, user_id) where user_id is not null;
revoke all on public.trips, public.people, public.expenses, public.payments from anon, authenticated;

-- É quem criou? (pela conta ou pelo segredo do aparelho)
create or replace function public.is_creator(p_trip_id text, p_secret text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from trips t where t.id = p_trip_id and (
      (auth.uid() is not null and t.creator_id = auth.uid())
      or (t.creator_hash is not null and t.creator_hash = public.secret_hash(p_secret))));
$$;

create or replace function public.trip_json(p_id text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'id', t.id, 'name', t.name, 'kind', t.kind,
    'startDate', t.start_date, 'endDate', t.end_date,
    'closedAt', t.closed_at, 'createdAt', t.created_at, 'updatedAt', t.updated_at,
    'meId', case when auth.uid() is not null then
              (select p.id from people p where p.trip_id = t.id and p.user_id = auth.uid()) end,
    'isCreator', case when auth.uid() is not null and t.creator_id = auth.uid() then true end
  )) || jsonb_build_object(
    'people', coalesce((
      select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
        'id', p.id, 'name', p.name, 'pixKey', p.pix_key, 'pixKeyType', p.pix_key_type,
        'pixLocked', case when p.pix_owner_hash is not null or p.user_id is not null then true end,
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

-- Criar viagem: só com conta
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
  if auth.uid() is null then raise exception 'Entre na sua conta para criar uma viagem'; end if;
  if jsonb_array_length(coalesce(p_trip->'people', '[]')) not between 1 and 50 then
    raise exception 'Número de pessoas inválido';
  end if;
  if jsonb_array_length(coalesce(p_trip->'expenses', '[]')) > 500 then
    raise exception 'Gastos demais';
  end if;

  insert into trips (id, name, kind, start_date, end_date, closed_at, created_at, creator_hash, creator_id)
  values (
    v_id, p_trip->>'name', p_trip->>'kind',
    nullif(p_trip->>'startDate', '')::date, nullif(p_trip->>'endDate', '')::date,
    (p_trip->>'closedAt')::timestamptz, coalesce((p_trip->>'createdAt')::timestamptz, now()),
    public.secret_hash(p_secret), auth.uid()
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

-- Minhas viagens (criei ou estou nelas com a conta), em qualquer aparelho
create or replace function public.my_trips() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then return '[]'::jsonb; end if;
  return (select coalesce(jsonb_agg(public.trip_json(x.id) order by x.created_at desc), '[]'::jsonb)
          from (select t.id, t.created_at from trips t
                where t.creator_id = auth.uid()
                   or exists (select 1 from people p where p.trip_id = t.id and p.user_id = auth.uid())
                order by t.created_at desc limit 100) x);
end;
$$;

-- Viagens criadas antes das contas: o aparelho que criou passa a viagem para a conta
create or replace function public.claim_creator(p_trip_id text, p_secret text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Entre na sua conta'; end if;
  update trips set creator_id = auth.uid()
  where id = p_trip_id and creator_id is null
    and creator_hash is not null and creator_hash = public.secret_hash(p_secret);
  return public.trip_json(p_trip_id);
end;
$$;

-- Quem tem conta e escolhe o próprio nome fica ligado a essa pessoa
create or replace function public.join_trip(p_trip_id text, p_person_id text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_person people%rowtype;
begin
  if auth.uid() is null then raise exception 'Entre na sua conta'; end if;
  select * into v_person from people where trip_id = p_trip_id and id = p_person_id;
  if not found then raise exception 'Pessoa não encontrada'; end if;
  if v_person.user_id is not null and v_person.user_id <> auth.uid() then
    raise exception 'Esse nome (%) já está ligado a outra conta', v_person.name;
  end if;
  update people set user_id = null where trip_id = p_trip_id and user_id = auth.uid() and id <> p_person_id;
  update people set user_id = auth.uid() where trip_id = p_trip_id and id = p_person_id;
  return public.trip_json(p_trip_id);
end;
$$;

-- Chave Pix: troca quem cadastrou (mesmo aparelho) ou a conta ligada a essa pessoa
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
  v_mine := auth.uid() is not null and v_person.user_id = auth.uid();
  if v_hash is null and not v_mine then raise exception 'Aparelho não identificado'; end if;
  if not v_mine and (
       (v_person.user_id is not null)
       or (v_person.pix_owner_hash is not null and v_person.pix_owner_hash <> v_hash)) then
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
  perform public.touch_trip(p_trip_id);
  return public.trip_json(p_trip_id);
end;
$$;

-- Liberar a chave: solta o aparelho e a conta ligados à pessoa
create or replace function public.release_pix(p_trip_id text, p_person_id text, p_secret text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_creator(p_trip_id, p_secret) then
    raise exception 'Só quem criou a viagem pode liberar a chave';
  end if;
  update people set pix_owner_hash = null, user_id = null where trip_id = p_trip_id and id = p_person_id;
  perform public.touch_trip(p_trip_id);
  return public.trip_json(p_trip_id);
end;
$$;

create or replace function public.delete_trip(p_trip_id text, p_secret text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_creator(p_trip_id, p_secret) then
    raise exception 'Só quem criou a viagem pode apagar para todos';
  end if;
  delete from trips where id = p_trip_id;
  return true;
end;
$$;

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
grant execute on function public.my_trips(), public.claim_creator(text, text), public.join_trip(text, text)
to authenticated;
