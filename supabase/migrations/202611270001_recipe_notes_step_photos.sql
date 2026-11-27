-- A recipe's free notes, shown under its steps, and each step's photos as
-- an array of URL arrays in step order (`[["https://…/a.jpg"], []]`).
-- Null when there are none.
alter table public.recipes
    add column if not exists notes text,
    add column if not exists step_photos jsonb;
