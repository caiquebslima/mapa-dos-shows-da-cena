-- Local development only (`supabase db reset`); never run against production.
-- Lets password sign-ins act as admins locally so tests can log in without Google.
insert into public.dev_settings (key, value) values ('allow_password_admins', 'true')
on conflict (key) do update set value = excluded.value;
