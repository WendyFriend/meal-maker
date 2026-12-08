-- Meal Maker Plus: free accounts' meals and scans, counted on the account
-- (not the device) so the weekly allowance follows the person. The app adds
-- a row after each meal plan or scan that worked, and reads the last week's.
-- Only the kind is written (the account and time are the defaults), and
-- rows can't be changed or deleted, so uses can't be backdated or undone.
begin;

create table if not exists public.plus_usage (
    id bigint generated always as identity primary key,
    user_id uuid not null default auth.uid()
        references auth.users (id) on delete cascade,
    kind text not null check (kind in ('meal', 'scan')),
    used_at timestamptz not null default now()
);

create index if not exists plus_usage_user_used_at
    on public.plus_usage (user_id, used_at desc);

comment on table public.plus_usage is
    'Free weekly allowance uses (meal plans, scans) per account.';

alter table public.plus_usage enable row level security;

drop policy if exists "People can read their own usage" on public.plus_usage;
create policy "People can read their own usage"
    on public.plus_usage
    for select
    to authenticated
    using (user_id = (select auth.uid()));

drop policy if exists "People can add their own usage" on public.plus_usage;
create policy "People can add their own usage"
    on public.plus_usage
    for insert
    to authenticated
    with check (user_id = (select auth.uid()));

grant select, insert (kind) on public.plus_usage to authenticated;

notify pgrst, 'reload schema';

commit;
