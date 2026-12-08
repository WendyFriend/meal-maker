-- Meal Maker Plus: each person's Stripe subscription, kept up to date by
-- Stripe's webhook (api/stripe-webhook.ts, as the service role). People
-- can read only their own row; nothing in the app writes it.
begin;

create table if not exists public.memberships (
    user_id uuid primary key references auth.users (id) on delete cascade,
    -- Stripe's subscription status: trialing, active, past_due, canceled…
    status text not null,
    plan text check (plan in ('monthly', 'yearly')),
    -- When the trial or the paid period ends (and renews, unless cancelled).
    current_period_end timestamptz,
    cancel_at_period_end boolean not null default false,
    stripe_customer_id text unique,
    stripe_subscription_id text unique,
    updated_at timestamptz not null default now()
);

comment on table public.memberships is
    'Meal Maker Plus subscriptions, written by the Stripe webhook.';

alter table public.memberships enable row level security;

drop policy if exists "People can read their own membership"
    on public.memberships;
create policy "People can read their own membership"
    on public.memberships
    for select
    to authenticated
    using (user_id = (select auth.uid()));

grant select on public.memberships to authenticated;

notify pgrst, 'reload schema';

commit;
