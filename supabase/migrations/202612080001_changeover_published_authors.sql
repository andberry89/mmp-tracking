-- Keep existing draft assignments and link published pages to their target-year author.
-- Source priority: linked Page Audit author, then the latest published/updated task author.
-- The existing 2028 draft is repaired separately so it can be reviewed before running.

create or replace function public.prepare_next_changeover_year(p_current_year smallint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_next_year smallint := p_current_year + 1;
  v_result jsonb;
  v_existing_authors jsonb;
begin
  if not public.is_editor() then
    raise exception 'Only Editors can prepare a Changeover year.' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(3471, p_current_year::integer);

  -- The existing preparation function resets authors. Preserve assignments
  -- already made on target-year rows before it runs.
  select coalesce(jsonb_object_agg(entry.model_year_vehicle_id::text, entry.assigned_author_id::text), '{}'::jsonb)
    into v_existing_authors
    from public.changeover_entries as entry
    join public.model_year_vehicles as vehicle on vehicle.id = entry.model_year_vehicle_id
   where vehicle.model_year = v_next_year and entry.assigned_author_id is not null;

  v_result := public.prepare_next_changeover_year_single_segment(p_current_year);

  update public.changeover_entries as entry
     set assigned_author_id = saved.author_id::uuid
    from jsonb_each_text(v_existing_authors) as saved(vehicle_id, author_id)
   where entry.model_year_vehicle_id = saved.vehicle_id::uuid;

  with source_segments as (
    select vehicle.model_id, assignment.segment_id
      from public.changeover_entries as changeover
      join public.model_year_vehicles as vehicle on vehicle.id = changeover.model_year_vehicle_id
      join public.model_year_vehicle_segments as assignment on assignment.model_year_vehicle_id = vehicle.id
     where vehicle.model_year = p_current_year and changeover.status <> 'dead'
    union
    select vehicle.model_id, assignment.segment_id
      from public.page_audit_entries as audit
      join public.model_year_vehicles as vehicle on vehicle.id = audit.model_year_vehicle_id
      join public.model_year_vehicle_segments as assignment on assignment.model_year_vehicle_id = vehicle.id
     where vehicle.model_year = p_current_year
       and not exists (
         select 1 from public.changeover_entries as dead_entry
         join public.model_year_vehicles as dead_vehicle on dead_vehicle.id = dead_entry.model_year_vehicle_id
          where dead_vehicle.model_year = p_current_year
            and dead_vehicle.model_id = vehicle.model_id
            and dead_entry.status = 'dead'
       )
  )
  insert into public.model_year_vehicle_segments
    (model_year_vehicle_id, model_year, segment_id, entry_state)
  select target.id, v_next_year, source.segment_id, 'unranked'
    from source_segments as source
    join public.model_year_vehicles as target
      on target.model_id = source.model_id and target.model_year = v_next_year
  on conflict (model_year_vehicle_id, segment_id) do nothing;

  -- Use an author recorded for the target-year page; never use a prior-year author.
  update public.changeover_entries as entry
     set assigned_author_id = coalesce(audit.author_id, task.author_id)
    from public.model_year_vehicles as vehicle
    left join public.page_audit_entries as audit on audit.model_year_vehicle_id = vehicle.id
    left join lateral (
      select publication.author_id
        from public.mmp_tasks as publication
       where publication.model_year_vehicle_id = vehicle.id
         and publication.status in ('published', 'updated')
         and publication.author_id is not null
       order by publication.published_at desc nulls last, publication.created_at desc, publication.id
       limit 1
    ) as task on true
   where entry.model_year_vehicle_id = vehicle.id
     and vehicle.model_year = v_next_year
     and entry.status = 'published'
     and nullif(btrim(vehicle.public_url), '') is not null
     and entry.assigned_author_id is null
     and coalesce(audit.author_id, task.author_id) is not null;

  return v_result;
end;
$$;
revoke all on function public.prepare_next_changeover_year_single_segment(smallint) from public, anon, authenticated;
revoke all on function public.prepare_next_changeover_year(smallint) from public, anon;
grant execute on function public.prepare_next_changeover_year(smallint) to authenticated;
