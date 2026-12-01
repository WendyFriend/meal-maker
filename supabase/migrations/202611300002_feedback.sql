-- Feedback and suggestions sent from Profile › Feedback & Support. People
-- can only send; reading them is for the team (the table view, as the
-- service role), so there is no select policy.
begin;

create table if not exists public.feedback (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null default auth.uid()
        references auth.users (id) on delete cascade,
    -- To reply to; the account's email when it was sent.
    email text,
    message text not null
        check (char_length(btrim(message)) between 1 and 5000),
    app_version text,
    created_at timestamptz not null default now()
);

comment on table public.feedback is
    'Feedback and suggestions people sent from the app.';

alter table public.feedback enable row level security;

drop policy if exists "People can send feedback" on public.feedback;
create policy "People can send feedback"
    on public.feedback
    for insert
    to authenticated
    with check (user_id = (select auth.uid()));

grant insert on public.feedback to authenticated;

notify pgrst, 'reload schema';

commit;
