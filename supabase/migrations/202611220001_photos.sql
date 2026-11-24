-- Photos for recipes and saved foods, shown as their pictures everywhere.
-- Files live in the public "photos" bucket under the owner's id
-- (<user id>/<random uuid>.jpg): anyone with a link can view one, only the
-- owner can add or remove theirs.
alter table public.recipes add column if not exists photo_url text;
alter table public.user_ingredients add column if not exists photo_url text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 2097152, array['image/jpeg'])
on conflict (id) do update
    set public = excluded.public,
        file_size_limit = excluded.file_size_limit,
        allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Users add their own photos" on storage.objects;
create policy "Users add their own photos" on storage.objects
    for insert to authenticated
    with check (
        bucket_id = 'photos'
        and (storage.foldername(name))[1] = (select auth.uid())::text
    );

drop policy if exists "Users see their own photos" on storage.objects;
create policy "Users see their own photos" on storage.objects
    for select to authenticated
    using (
        bucket_id = 'photos'
        and (storage.foldername(name))[1] = (select auth.uid())::text
    );

drop policy if exists "Users remove their own photos" on storage.objects;
create policy "Users remove their own photos" on storage.objects
    for delete to authenticated
    using (
        bucket_id = 'photos'
        and (storage.foldername(name))[1] = (select auth.uid())::text
    );

notify pgrst, 'reload schema';
