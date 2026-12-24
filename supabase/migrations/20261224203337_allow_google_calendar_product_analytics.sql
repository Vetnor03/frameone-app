-- Keep the live analytics validation, ownership and grants intact.
-- The original migration and the deployed function differ in whitespace.
do $migration$
declare
  original text := pg_get_functiondef(
    'public.record_product_analytics_event(text,text,text,text,text,text,jsonb)'::regprocedure
  );
  revised text;
begin
  revised := regexp_replace(original,
    $match$array\['spond',\s*'teams',\s*'calendar',\s*'local_events'\]$match$,
    $providers$array['spond', 'teams', 'calendar', 'google-calendar', 'local_events']$providers$);
  if revised <> original then
    execute revised;
  elsif strpos(original, $providers$array['spond', 'teams', 'calendar', 'google-calendar', 'local_events']$providers$) = 0 then
    raise exception 'Unexpected analytics provider list. Review before migrating.';
  end if;
end
$migration$;
