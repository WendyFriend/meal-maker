-- Photos (screenshots of a problem, say) sent with feedback: public URLs in
-- the `photos` bucket, under the sender's folder like every other photo.
begin;

alter table public.feedback
    add column if not exists photo_urls text[]
        check (photo_urls is null or cardinality(photo_urls) <= 6);

notify pgrst, 'reload schema';

commit;
