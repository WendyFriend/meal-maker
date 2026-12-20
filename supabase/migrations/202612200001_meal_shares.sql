-- Share a meal made on Create (/m/<id>): a copy of the meal and what made it
-- (the ingredients, their nutrition, the goals and preferences), so whoever
-- opens the link sees the recipe on Create, with the form above it filled in
-- to change and make their own. A snapshot, not live: it is what was shared.
begin;

alter table public.shares
    add column if not exists meal jsonb;

comment on column public.shares.meal is
    'A meal shared from Create, with its ingredients, goals and preferences.';

-- Exactly one of a recipe, a day or a meal (a meal at most 256 kB).
alter table public.shares drop constraint if exists shares_one_target;
alter table public.shares add constraint shares_one_target check (
    (
        recipe_id is not null and meal is null
        and day is null and day_start is null and day_end is null
    )
    or (
        meal is not null and recipe_id is null
        and day is null and day_start is null and day_end is null
        and jsonb_typeof(meal) = 'object'
        and pg_column_size(meal) <= 262144
    )
    or (
        recipe_id is null and meal is null
        and day is not null and day_start is not null
        and day_end > day_start and day_end - day_start <= interval '26 hours'
    )
);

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
        when s.meal is not null then jsonb_build_object(
            'kind', 'meal',
            'meal', s.meal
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
                        'plan_position', e.plan_position,
                        'note', e.note,
                        'photo_urls', e.photo_urls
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
