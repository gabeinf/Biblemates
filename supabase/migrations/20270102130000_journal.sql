-- The `write` step of a guided session, and the journal it writes to: only its owner ever reads it.
-- check_content_script as in 20261227130000_content_schedule.sql, plus `write` and a pick's `sayWhy`.
-- A guided session, as validateScript in apps/mobile/src/lib/session-scripts.ts checks it.
create or replace function public.check_content_script(p jsonb) returns void
language plpgsql stable set search_path = public, pg_temp as $$
declare
  s jsonb;
  i int := 0;
  opts jsonb;
begin
  if jsonb_typeof(p) is distinct from 'object' then raise exception 'script: an object is needed'; end if;
  if not coalesce(p ->> 'quest' in ('read', 'question', 'verse', 'gratitude'), false) then raise exception 'script: quest must be read, question, verse or gratitude'; end if;
  if not coalesce(p ->> 'color' ~ '^#[0-9A-Fa-f]{6}$' and p ->> 'bg' ~ '^#[0-9A-Fa-f]{6}$', false) then raise exception 'script: color and bg must be #RRGGBB'; end if;
  if jsonb_typeof(p -> 'done') is distinct from 'array' or jsonb_array_length(p -> 'done') <> 2
     or not content_text_ok(p -> 'done' -> 0) or not content_text_ok(p -> 'done' -> 1) then raise exception 'script: done must be [headline, line]'; end if;
  if jsonb_typeof(p -> 'steps') is distinct from 'array' or jsonb_array_length(p -> 'steps') not between 1 and 6 then raise exception 'script: 1 to 6 steps are needed'; end if;

  for s in select * from jsonb_array_elements(p -> 'steps') loop
    i := i + 1;
    if jsonb_typeof(s) <> 'object' or not content_text_ok(s -> 'title') or not content_text_ok(s -> 'say') then raise exception 'script step %: title and say are needed', i; end if;
    if s ? 'sub' and not content_text_ok(s -> 'sub') then raise exception 'script step %: sub must be text', i; end if;
    if not coalesce(s ->> 'mood' in ('idle', 'happy', 'excited', 'celebrate', 'sad', 'sleepy', 'surprised', 'determined', 'proud', 'peek', 'jump', 'thinking', 'curious', 'encouraging'), false) then raise exception 'script step %: unknown mood', i; end if;
    opts := s -> 'opts';
    case coalesce(s ->> 'type', '')
      when 'cards' then
        if s -> 'cards' is distinct from '"passage"' then
          if jsonb_typeof(s -> 'cards') is distinct from 'array' or jsonb_array_length(s -> 'cards') = 0
             or exists (select 1 from jsonb_array_elements(s -> 'cards') c where not content_ref_ok(c #>> '{}', true)) then
            raise exception 'script step %: cards must be "passage" or verses like "PSA.23.1-2"', i;
          end if;
        end if;
      when 'pick' then
        if opts is distinct from '"lines"' and opts is distinct from '"friends"' then
          if jsonb_typeof(opts) is distinct from 'array' or jsonb_array_length(opts) < 2
             or exists (select 1 from jsonb_array_elements(opts) o where not content_text_ok(o)) then
            raise exception 'script step %: opts needs 2 or more texts', i;
          end if;
          if s ? 'ok' and not coalesce(s ->> 'ok' ~ '^\d$' and (s ->> 'ok')::int < jsonb_array_length(opts), false) then raise exception 'script step %: ok is outside the options', i; end if;
        elsif s ? 'ok' then raise exception 'script step %: this list cannot be a quiz', i;
        end if;
        if s ? 'ok' and not (content_text_ok(s -> 'yes') and content_text_ok(s -> 'no')) then raise exception 'script step %: a quiz needs yes and no', i; end if;
        if not s ? 'ok' and not content_text_ok(s -> 'key') then raise exception 'script step %: a pick needs a key', i; end if;
        if s ? 'sayWhy' and (jsonb_typeof(s -> 'sayWhy') <> 'boolean' or s ? 'ok') then raise exception 'script step %: sayWhy is true or false, and not for a quiz', i; end if;
      when 'multi' then
        if not content_text_ok(s -> 'key') or jsonb_typeof(opts) is distinct from 'array'
           or exists (select 1 from jsonb_array_elements(opts) o where not content_text_ok(o))
           or not coalesce(s ->> 'n' ~ '^[1-9]$' and (s ->> 'n')::int <= jsonb_array_length(opts), false) then
          raise exception 'script step %: multi needs a key, options, and n of them to pick', i;
        end if;
      when 'hold' then
        if not content_text_ok(s -> 'label') then raise exception 'script step %: hold needs a label', i; end if;
      when 'fill' then
        if not content_ref_ok(s ->> 'ref', true) or jsonb_typeof(s -> 'blanks') is distinct from 'array' or jsonb_array_length(s -> 'blanks') = 0
           or jsonb_typeof(s -> 'bank') is distinct from 'array' or not (s -> 'bank') @> (s -> 'blanks')
           or exists (select 1 from jsonb_array_elements(s -> 'bank') b where not content_text_ok(b)) then
          raise exception 'script step %: fill needs a ref, blanks, and a bank that holds every blank', i;
        end if;
      when 'confirm' then
        if not content_text_ok(s -> 'body') and not content_ref_ok(s ->> 'ref', true) then raise exception 'script step %: confirm needs a body or a ref', i; end if;
      when 'write' then
        if not content_text_ok(s -> 'key') then raise exception 'script step %: write needs a key', i; end if;
        if s ? 'starters' then
          if jsonb_typeof(s -> 'starters') <> 'array' then raise exception 'script step %: starters must be up to 3 texts', i; end if;
          if jsonb_array_length(s -> 'starters') > 3 or exists (select 1 from jsonb_array_elements(s -> 'starters') t where not content_text_ok(t, 60)) then
            raise exception 'script step %: starters must be up to 3 texts', i;
          end if;
        end if;
        if s ? 'fields' and not coalesce(s ->> 'fields' ~ '^[1-3]$', false) then raise exception 'script step %: fields must be 1 to 3', i; end if;
        if s ? 'kind' and not coalesce(s ->> 'kind' in ('gratitude', 'prayer', 'reflection', 'answer', 'journal'), false) then raise exception 'script step %: unknown kind', i; end if;
        if s ? 'ref' and not content_ref_ok(s ->> 'ref', true) then raise exception 'script step %: ref must be a verse like "PSA.23.1"', i; end if;
        if s ? 'private' and jsonb_typeof(s -> 'private') <> 'boolean' then raise exception 'script step %: private is true or false', i; end if;
      else raise exception 'script step %: unknown type', i;
    end case;
  end loop;
end $$;

