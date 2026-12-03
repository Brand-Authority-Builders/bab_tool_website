-- Three free, first-page searches per Supabase user while both credit
-- balances are zero. The backend uses its service-role client to call these
-- functions after authenticating the user's Supabase access token.

create table if not exists public.user_free_search_usage (
  user_id uuid primary key references auth.users (id) on delete cascade,
  search_count integer not null default 0 check (search_count >= 0),
  updated_at timestamptz not null default now()
);

alter table public.user_free_search_usage enable row level security;

create or replace function public.reserve_user_free_search(p_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  reserved_user_id uuid;
begin
  insert into public.user_free_search_usage (user_id, search_count)
  values (p_user_id, 1)
  on conflict (user_id) do update
    set search_count = public.user_free_search_usage.search_count + 1,
        updated_at = now()
    where public.user_free_search_usage.search_count < 3
  returning user_id into reserved_user_id;

  return reserved_user_id is not null;
end;
$$;

create or replace function public.release_user_free_search(p_user_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.user_free_search_usage
  set search_count = greatest(search_count - 1, 0),
      updated_at = now()
  where user_id = p_user_id;
$$;

revoke all on function public.reserve_user_free_search(uuid) from public, anon, authenticated;
revoke all on function public.release_user_free_search(uuid) from public, anon, authenticated;
grant execute on function public.reserve_user_free_search(uuid) to service_role;
grant execute on function public.release_user_free_search(uuid) to service_role;
