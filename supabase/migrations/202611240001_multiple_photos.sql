-- Several photos per recipe and saved food. `photo_url` stays the cover
-- (the picture shown everywhere); `photo_urls` lists every photo, cover
-- included, in the order they were added.
alter table public.recipes
    add column if not exists photo_urls text[];

alter table public.user_ingredients
    add column if not exists photo_urls text[];

update public.recipes
set photo_urls = array[photo_url]
where photo_url is not null and photo_urls is null;

update public.user_ingredients
set photo_urls = array[photo_url]
where photo_url is not null and photo_urls is null;
