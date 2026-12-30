-- Ejecutar en el editor SQL de un proyecto Supabase dedicado a Gianduia.
create table if not exists public.vacantes_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  active boolean not null default true
);
alter table public.vacantes_members enable row level security;
revoke all on public.vacantes_members from anon, authenticated;
create or replace function public.vacantes_allowed() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists(select 1 from public.vacantes_members where user_id = (select auth.uid()) and active) $$;
revoke all on function public.vacantes_allowed() from public, anon;
grant execute on function public.vacantes_allowed() to authenticated;

create table if not exists public.vacantes_state (
  id integer primary key check (id = 1),
  rev bigint not null default 1,
  body jsonb not null
);
create table if not exists public.vacantes_cv (
  id text primary key check (id ~ '^[a-f0-9]{64}$'),
  path text not null,
  body jsonb not null
);
alter table public.vacantes_state enable row level security;
alter table public.vacantes_cv enable row level security;
revoke all on public.vacantes_state, public.vacantes_cv from anon, authenticated;
grant select, update on public.vacantes_state to authenticated;
grant select, insert, update on public.vacantes_cv to authenticated;
create policy "members read state" on public.vacantes_state for select to authenticated using ((select public.vacantes_allowed()));
create policy "members update state" on public.vacantes_state for update to authenticated using ((select public.vacantes_allowed())) with check ((select public.vacantes_allowed()));
create policy "members read cv" on public.vacantes_cv for select to authenticated using ((select public.vacantes_allowed()));
create policy "members insert cv" on public.vacantes_cv for insert to authenticated with check ((select public.vacantes_allowed()));
create policy "members update cv" on public.vacantes_cv for update to authenticated using ((select public.vacantes_allowed())) with check ((select public.vacantes_allowed()));
create or replace function public.vacantes_save(expected bigint, new_body jsonb) returns bigint
language plpgsql security invoker set search_path = ''
as $$
declare result bigint;
begin
  update public.vacantes_state set body = new_body, rev = rev + 1
    where id = 1 and rev = expected returning rev into result;
  if result is null then raise exception 'Hay cambios de otra persona. Recargá la página antes de guardar.'; end if;
  return result;
end $$;
revoke all on function public.vacantes_save(bigint,jsonb) from public, anon;
grant execute on function public.vacantes_save(bigint,jsonb) to authenticated;

insert into storage.buckets(id,name,public) values ('vacantes-cv','vacantes-cv',false)
on conflict (id) do update set public = false;
create policy "vacantes members read files" on storage.objects for select to authenticated
using (bucket_id = 'vacantes-cv' and (select public.vacantes_allowed()));
create policy "vacantes members upload files" on storage.objects for insert to authenticated
with check (bucket_id = 'vacantes-cv' and (select public.vacantes_allowed()));

