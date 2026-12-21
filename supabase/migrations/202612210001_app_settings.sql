-- How Meal Maker is paid for, switched from Profile by the app's owner:
-- 'donations' (everything free for everyone, with an optional tip jar) or
-- 'plus' (free weekly limits and the Meal Maker Plus subscription). One
-- row anyone can read (the app and the server follow it); only accounts
-- listed in app_admins can change it.
begin;

create table if not exists public.app_admins (
    user_id uuid primary key references auth.users (id) on delete cascade
);

comment on table public.app_admins is
    'Accounts that can change app_settings (added by hand in SQL).';

alter table public.app_admins enable row level security;

drop policy if exists "Admins can see they are admins" on public.app_admins;
create policy "Admins can see they are admins"
    on public.app_admins
    for select
    to authenticated
    using (user_id = (select auth.uid()));

grant select on public.app_admins to authenticated;

create table if not exists public.app_settings (
    id boolean primary key default true check (id),
    payment_model text not null default 'donations'
        check (payment_model in ('donations', 'plus')),
    updated_at timestamptz not null default now()
);

comment on table public.app_settings is
    'App-wide settings (one row), read by everyone, changed by app_admins.';

insert into public.app_settings (id) values (true) on conflict (id) do nothing;

alter table public.app_settings enable row level security;

drop policy if exists "Anyone can read app settings" on public.app_settings;
create policy "Anyone can read app settings"
    on public.app_settings
    for select
    to anon, authenticated
    using (true);

drop policy if exists "Admins can change app settings" on public.app_settings;
create policy "Admins can change app settings"
    on public.app_settings
    for update
    to authenticated
    using (exists (
        select 1 from public.app_admins where user_id = (select auth.uid())
    ))
    with check (exists (
        select 1 from public.app_admins where user_id = (select auth.uid())
    ));

grant select on public.app_settings to anon, authenticated;
grant update (payment_model, updated_at) on public.app_settings to authenticated;

notify pgrst, 'reload schema';

commit;

-- Then make your own account the admin (run once, with your sign-in email):
-- insert into public.app_admins (user_id)
--     select id from auth.users where email = 'you@example.com';
