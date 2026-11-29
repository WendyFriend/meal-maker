-- A note and photos on a My Diary meal: how it went ("so yummy, again!",
-- "less salt next time"), to look back on. Both optional; the app writes
-- them only for meals that have them.
begin;

alter table public.journal_entries
    add column if not exists note text,
    add column if not exists photo_urls text[];

comment on column public.journal_entries.note is
    'How the meal went, in the person''s own words.';
comment on column public.journal_entries.photo_urls is
    'Photos of the meal (public URLs in the photos bucket), in order.';

-- A shared day shows each meal's note and photos too.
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
