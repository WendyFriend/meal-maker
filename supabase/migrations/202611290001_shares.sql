-- Share links: a recipe or one day of My Diary that anyone with the link can
-- see, without an account (/s/<id>). The id is the link: a random UUID, so
-- links cannot be guessed. A share shows the recipe or the day as it is now
-- (live), never the owner's other data, and goes when the recipe, or the
-- account, does.
begin;

create table if not exists public.shares (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
    recipe_id uuid references public.recipes(id) on delete cascade,
    -- A diary day: its local date (for the title) and the local-day bounds
    -- the app uses, so the day matches what the owner saw.
    day date,
    day_start timestamptz,
    day_end timestamptz,
    created_at timestamptz not null default now(),
    constraint shares_one_target check (
        (recipe_id is not null and day is null and day_start is null and day_end is null)
        or (
            recipe_id is null and day is not null and day_start is not null
            and day_end > day_start and day_end - day_start <= interval '26 hours'
        )
    )
);

create index if not exists shares_user_idx on public.shares (user_id);

alter table public.shares enable row level security;
revoke all on public.shares from anon;
grant select, insert, delete on public.shares to authenticated;

create policy "Read own shares" on public.shares
    for select to authenticated using ((select auth.uid()) = user_id);
-- Only for the owner's own recipe.
create policy "Create own shares" on public.shares
    for insert to authenticated with check (
        (select auth.uid()) = user_id
        and (
            recipe_id is null
            or exists (
                select 1 from public.recipes r
                where r.id = recipe_id and r.user_id = (select auth.uid())
            )
        )
    );
create policy "Delete own shares" on public.shares
    for delete to authenticated using ((select auth.uid()) = user_id);

-- What a link shows, for anyone (anon included). Runs as the owner of the
-- function so it can read the shared rows, and only those: the recipe the
-- share names, or that user's meals within the share's day. No user id or
-- email is returned.
create or replace function public.get_share(p_share_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
    select case
        when s.recipe_id is not null then (
            select jsonb_build_object(
                'kind', 'recipe',
                'recipe', to_jsonb(r) - 'user_id'
            )
            from public.recipes r
            where r.id = s.recipe_id and r.user_id = s.user_id
        )
        else jsonb_build_object(
            'kind', 'day',
            'day', s.day,
            'entries', coalesce((
                select jsonb_agg(
                    jsonb_build_object(
                        'id', e.id,
                        'eaten_at', e.eaten_at,
                        'meal_name', e.meal_name,
                        'ingredients', e.ingredients,
                        'plan_position', e.plan_position
                    )
                    order by e.plan_position nulls last, e.eaten_at, e.id
                )
                from public.journal_entries e
                where e.user_id = s.user_id
                    and e.eaten_at >= s.day_start
                    and e.eaten_at < s.day_end
            ), '[]'::jsonb)
        )
    end
    from public.shares s
    where s.id = p_share_id;
$$;

revoke all on function public.get_share(uuid) from public;
grant execute on function public.get_share(uuid) to anon, authenticated;

notify pgrst, 'reload schema';

commit;
