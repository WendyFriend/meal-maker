-- Feedback from people who aren't signed in (Help & Support › Send
-- Feedback): sent without an account, with an email only if they leave
-- one, and no photos (those live in an account's folder).
begin;

alter table public.feedback alter column user_id drop not null;

drop policy if exists "Guests can send feedback" on public.feedback;
create policy "Guests can send feedback"
    on public.feedback
    for insert
    to anon
    with check (user_id is null and photo_urls is null);

grant insert on public.feedback to anon;

notify pgrst, 'reload schema';

commit;
