-- نسخة مرجعية من دوال النقاط وفرسان الحلقة المطبّقة على القاعدة في 23 ديسمبر 2026، لأجل الاختبارات.
-- لا يُشغَّل هذا الملف على الإنتاج: محتواه مطبَّق فيه أصلاً.
begin;
-- ===== 2) النقاط =====
-- القاعدة وحدها تحدّث المجموع مع كل إضافة أو حذف في السجل، فلا تضيع نقاط عند التسجيل المتزامن
create or replace function public.points_log_apply()
returns trigger language plpgsql security definer set search_path to 'public', 'pg_temp'
as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then
    update public.students set total_points = coalesce(total_points, 0) - old.points where id = old.student_id;
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    update public.students set total_points = coalesce(total_points, 0) + new.points where id = new.student_id;
  end if;
  return null;
end $$;

-- النسخ القديمة المفتوحة من البرنامج تكتب المجموع بنفسها: يُتجاهل ما تكتبه حتى لا يُحسب مرتين
create or replace function public.students_points_guard()
returns trigger language plpgsql set search_path to 'public', 'pg_temp'
as $$
begin
  if current_user in ('authenticated', 'anon') then
    if tg_op = 'INSERT' then new.total_points := 0; else new.total_points := old.total_points; end if;
  end if;
  return new;
end $$;
revoke all on function public.points_log_apply(), public.students_points_guard() from public, anon, authenticated;

drop trigger if exists trg_points_log_apply on public.points_log;
create trigger trg_points_log_apply after insert or update of points, student_id or delete on public.points_log
  for each row execute function public.points_log_apply();
drop trigger if exists trg_students_points_guard on public.students;
create trigger trg_students_points_guard before insert or update of total_points on public.students
  for each row execute function public.students_points_guard();

-- ===== 3) فرسان الحلقة =====
-- الثلاثة الأوائل فقط (الاسم والنقاط)، لولي الأمر عن ابنه أو للطالب عن نفسه
create or replace function public.circle_heroes(p_student uuid)
returns table(place integer, full_name text, points integer, is_mine boolean)
language sql stable security definer set search_path to 'public', 'pg_temp'
as $$
  with me as (
    select s.id, s.circle_id from public.students s
    where s.id = p_student and auth.uid() in (s.parent_id, s.user_id) and s.circle_id is not null
      and public.account_active()
  ), ranked as (
    -- المتساوون في مركز واحد، ولا يُتخطى المركز الذي بعدهم
    select dense_rank() over (order by s.total_points desc)::int as place, s.id, s.full_name, s.total_points::int as points
    from public.students s join me on s.circle_id = me.circle_id
    where s.total_points > 0
  )
  select r.place, r.full_name, r.points, r.id = me.id
  from ranked r cross join me where r.place <= 3
  order by r.place, r.full_name
$$;
revoke all on function public.circle_heroes(uuid) from public, anon, authenticated;
grant execute on function public.circle_heroes(uuid) to authenticated;

commit;
