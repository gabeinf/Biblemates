-- Custom sheep: one jsonb column on profiles. Run by hand in the Supabase SQL editor (not part of the migration chain).
-- Shape (validated on read by the app, unknown ids fall back to defaults):
--   { name (max 14), wool, skin, blush, hat, glasses, neck, ring, lashes }   (fluff / eyes / mouth are reserved for later)
alter table public.profiles
  add column if not exists sheep_look jsonb;

alter table public.profiles
  drop constraint if exists profiles_sheep_look_size;
alter table public.profiles
  add constraint profiles_sheep_look_size check (sheep_look is null or pg_column_size(sheep_look) < 1024);

-- RLS: nothing to add. bm_profiles_read (own row + circle mates) and bm_profiles_update (own row) already cover the new column.
