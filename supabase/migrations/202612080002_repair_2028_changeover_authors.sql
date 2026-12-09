-- Fill empty author assignments on the existing 2028 draft only.
-- Preserve manually assigned authors and all other data. Never use 2027 authors.
with candidates as (
  select entry.id, vehicle.model_id, vehicle.model_year,
         coalesce(audit.author_id, task.author_id) as author_id,
         case when audit.author_id is not null then '2028 Page Audit'
              else '2028 Published/Updated task' end as author_source
    from public.changeover_entries as entry
    join public.model_year_vehicles as vehicle on vehicle.id = entry.model_year_vehicle_id
    join public.model_years as year on year.year = vehicle.model_year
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
   where vehicle.model_year = 2028
     and year.state = 'draft'
     and year.prepared_from_year = 2027
     and entry.status = 'published'
     and nullif(btrim(vehicle.public_url), '') is not null
     and entry.assigned_author_id is null
     and coalesce(audit.author_id, task.author_id) is not null
), updated as (
  update public.changeover_entries as entry
     set assigned_author_id = candidates.author_id
    from candidates
   where entry.id = candidates.id
     and entry.assigned_author_id is null
  returning entry.id, candidates.model_id, candidates.model_year, candidates.author_id, candidates.author_source
)
select updated.model_year, make.name as make, model.name as model,
       author.label as author, updated.author_source
  from updated
  join public.models as model on model.id = updated.model_id
  join public.makes as make on make.id = model.make_id
  join public.authors as author on author.id = updated.author_id
 order by make.name, model.name;
