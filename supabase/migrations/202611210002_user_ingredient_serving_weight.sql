-- Grams in one serving, for a food counted in servings (a bread roll saved
-- from a batch recipe). Nutrition stays per 100 g; null means grams.
alter table public.user_ingredients
    add column if not exists serving_weight numeric
    constraint user_ingredients_serving_weight_positive
        check (serving_weight is null or serving_weight > 0);

notify pgrst, 'reload schema';
