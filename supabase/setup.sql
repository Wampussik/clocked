-- Questlog — one-off Supabase setup, run AFTER `npm run db:migrate`.
-- Apply via the Supabase SQL Editor (or psql on DIRECT_URL).
--
-- Drizzle owns the tables + RLS policies. This file holds the pieces Drizzle
-- can't express: the auth.users trigger that seeds a profile on sign-up.

-- Automatically create a profile row for every new auth user. The username is a
-- unique placeholder derived from the user id; the user renames it during
-- onboarding (Stage 1).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, username, display_name)
  values (
    new.id,
    'user_' || substr(new.id::text, 1, 8),
    coalesce(
      new.raw_user_meta_data ->> 'display_name',
      split_part(coalesce(new.email, ''), '@', 1)
    )
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();
