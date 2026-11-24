-- Optional captions for recipe and saved-food photos, by photo URL
-- (`{"https://…/a.jpg": "Sunday brunch"}`). Null when there are none.
alter table public.recipes
    add column if not exists photo_captions jsonb;

alter table public.user_ingredients
    add column if not exists photo_captions jsonb;
