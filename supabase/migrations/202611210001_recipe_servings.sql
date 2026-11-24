-- How many servings a recipe makes (e.g. a batch of 6 bread rolls), so a
-- diary entry can copy just the servings eaten.
alter table public.recipes
    add column if not exists servings integer not null default 1
    constraint recipes_servings_range check (servings between 1 and 99);
