-- A Changeover or Page Audit row may be created after a task was assigned.
-- Publishing must carry the task's author across even when author_id did not
-- change during the status update. An unassigned task must not erase an author.
create or replace function public.sync_published_task_to_changeover()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_author_label text;
begin
  if new.status in ('published', 'updated') then
    update public.changeover_entries
       set status = 'published',
           assigned_author_id = coalesce(new.author_id, assigned_author_id),
           updated_at = now()
     where model_year_vehicle_id = new.model_year_vehicle_id;

    if new.author_id is not null then
      select label into v_author_label from public.authors where id = new.author_id;

      update public.page_audit_entries
         set author_id = new.author_id,
             author_names = coalesce(v_author_label, '')
       where model_year_vehicle_id = new.model_year_vehicle_id
         and (author_id is distinct from new.author_id
           or author_names is distinct from coalesce(v_author_label, ''));
    end if;
  end if;
  return new;
end;
$$;
