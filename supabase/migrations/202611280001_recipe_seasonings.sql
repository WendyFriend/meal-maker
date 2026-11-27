-- Spices and seasonings a recipe uses, one per line, each a name and an
-- optional amount in words: [{"name": "Salt", "amount": "a pinch"}].
-- Shown under its ingredients, with no weights or nutrition.
alter table public.recipes
    add column if not exists seasonings jsonb;

-- An earlier version of this migration made it a list of names (text[]):
-- keep them (as ["Salt"], which the app reads as names without amounts).
do $$
begin
    if (
        select data_type
        from information_schema.columns
        where table_schema = 'public'
            and table_name = 'recipes'
            and column_name = 'seasonings'
    ) = 'ARRAY' then
        alter table public.recipes
            alter column seasonings type jsonb
            using to_jsonb(seasonings);
    end if;
end
$$;
