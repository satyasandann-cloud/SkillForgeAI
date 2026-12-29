-- Integration test in a single transaction. No application records persist.
-- Run as a test database owner with Supabase Auth and the app schema installed.
begin;
do $test$
declare
  fixture uuid := gen_random_uuid();
  draft uuid;
  score uuid;
begin
  insert into auth.users(id,email,raw_user_meta_data)
    values (fixture, fixture::text || '@example.invalid', '{"full_name":"Test Student"}');
  perform set_config('request.jwt.claim.sub', fixture::text, true);
  set local role authenticated;
  if auth.uid() is distinct from fixture then
    raise exception 'Unexpected identity for test fixture';
  end if;
  update public.profiles set full_name='Updated Student',college='Example College',
    course='CS',year='2nd Year' where id=fixture;
  if not exists (select 1 from public.profiles where id=fixture and full_name='Updated Student') then
    raise exception 'Profile trigger or write failed';
  end if;
  insert into public.resumes(user_id,title,template,data)
    values (fixture,'SkillForge • Working draft','modern','{"fields":["Test Student"]}')
    returning id into draft;
  update public.resumes set template='classic' where id=draft and user_id=fixture;
  if not exists (select 1 from public.resumes where id=draft and template='classic') then
    raise exception 'Resume write failed';
  end if;
  insert into public.mock_interview_sessions(user_id, interview_type, difficulty, overall_score, feedback)
    values (fixture,'behavioral','medium',70,'Test feedback') returning id into score;
  if not exists (select 1 from public.mock_interview_sessions where id=score and user_id=fixture) then
    raise exception 'Interview write failed';
  end if;
  insert into public.study_tasks(user_id,title,status,priority,scheduled_date,estimated_minutes)
    values (fixture,'Example task','pending','medium',current_date,30);
  update public.study_tasks set status='completed' where user_id=fixture and title='Example task';
  if not exists (select 1 from public.study_tasks where user_id=fixture and status='completed') then
    raise exception 'Study task update failed';
  end if;
  insert into public.user_skills(user_id,skill) values(fixture,'SQL');
  if not exists (select 1 from public.user_skills where user_id=fixture and skill='SQL') then
    raise exception 'Skill write failed';
  end if;
end
$test$;
rollback;
