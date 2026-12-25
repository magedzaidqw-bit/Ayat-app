// اختبار دوال القاعدة على PostgreSQL محلي ببيانات وهمية (لا يتصل بالإنتاج): node checks/db.test.mjs
import assert from 'node:assert/strict';
import { boot, read, suite } from './harness.mjs';
import { tempDb, uid, randomMemo, insertMemo } from './db-harness.mjs';
const { ok, done } = suite(), db = tempDb();
try {
  const e = boot(), SURAHS = e.ev('SURAHS'), total = e.ev('totalUniqueVerses');
  db.sql(`create table circles(id uuid primary key); create table students(id uuid primary key, full_name text, circle_id uuid, parent_id uuid, user_id uuid, total_points int default 0);
    create table points_log(id uuid primary key default gen_random_uuid(), student_id uuid, points int not null, reason text);
    create table memorization_log(id uuid primary key default gen_random_uuid(), student_id uuid, date date, surah_from text, ayah_from int, surah_to text, ayah_to int, verses_count int);
    alter table students enable row level security; create policy own on students using (parent_id = auth.uid()); grant select, insert, update on students, points_log to authenticated; create policy upd on students for update using (true);
    insert into circles values (u(1)),(u(2));`);
  db.sql(read('db/2026-12-23-points-and-heroes.sql')); db.sql(read('db/2026-12-23-donate-page-verses.sql')); db.sql(read('db/2026-12-25-donate-page-descending.sql'));
  db.sql(`insert into students(id,full_name,circle_id,parent_id,user_id) values (u(11),'أ',u(1),u(21),u(31)),(u(12),'ب',u(1),u(22),null),(u(13),'ج',u(1),u(23),null),(u(14),'د',u(1),u(24),null),(u(15),'هـ',u(1),u(25),null),(u(16),'و',u(2),u(26),null),(u(17),'ز',null,u(27),null)`);
  const pts = n => +db.sql(`select total_points from students where id=u(${n})`);

  await ok('النقاط: المجموع يساوي السجل بعد إضافة وتعديل ونقل وحذف', () => {
    db.sql(`insert into points_log(student_id,points) values (u(11),10),(u(11),5),(u(12),7)`); assert.deepEqual([pts(11), pts(12)], [15, 7]);
    db.sql(`update points_log set points=8 where points=5`); assert.equal(pts(11), 18);
    db.sql(`update points_log set student_id=u(12) where points=8`); assert.deepEqual([pts(11), pts(12)], [10, 15]);
    db.sql(`delete from points_log where points=7`); assert.equal(pts(12), 8);
  });
  await ok('النقاط: كتابة المجموع مباشرة من نسخة قديمة مفتوحة تُتجاهل، فلا يُحسب مرتين', () => {
    db.sql(`set t.uid='${uid(21)}'; set role authenticated; update students set total_points=999 where id=u(11)`); assert.equal(pts(11), 10);
  });
  await ok('النقاط: 8 جلسات تسجّل في اللحظة نفسها لا يضيع منها شيء (كان هذا سبب ضياع النقاط)', async () => {
    await db.parallel(Array(8).fill(`do $$ begin for i in 1..25 loop insert into points_log(student_id,points) values (u(13), 5); perform pg_sleep(0.002); end loop; end $$`)); assert.equal(pts(13), 1000);
  });
  const got = (viewer, student) => db.sql(`set t.uid='${uid(viewer)}'; set role authenticated; select string_agg(place||full_name||points||case when is_mine then '*' else '' end,' ' order by place,full_name) from circle_heroes(u(${student}))`);
  await ok('فرسان الحلقة: الثلاثة الأوائل، والمتساوون في مركز واحد، ولا يُتخطى مركز، ومن بلا نقاط لا يظهر', () => {
    db.sql(`update students set total_points = case id when u(11) then 80 when u(12) then 80 when u(13) then 60 when u(14) then 40 else 0 end where circle_id=u(1); update students set total_points=500 where id=u(16)`);
    assert.equal(got(23, 13), '1أ80 1ب80 2ج60* 3د40'); assert.equal(got(25, 15), '1أ80 1ب80 2ج60 3د40'); // الأخير يرى الثلاثة دون ترتيبه
  });
  await ok('فرسان الحلقة: الطالب عن نفسه، وولي الأمر عن ابنه فقط، وبلا حلقة لا شيء، والزائر ممنوع', () => {
    assert.match(got(31, 11), /1أ80\*/); assert.equal(got(21, 13), ''); assert.equal(got(27, 17), '');
    assert.throws(() => db.sql(`set role anon; select * from circle_heroes(u(11))`), /permission denied/);
  });
  const stats = () => JSON.parse(db.sql('select public_stats__acct_base()'));
  await ok('صفحة التبرع: أعداد الحلقات والطلاب، والآيات بلا تكرار، والشهر الماضي خارجها', () => {
    const m = (student_id, a, b) => ({ student_id, surah_from: 'البقرة', ayah_from: a, surah_to: 'البقرة', ayah_to: b, verses_count: b - a + 1 });
    db.sql(insertMemo([m(uid(11), 1, 10), m(uid(11), 6, 15), m(uid(12), 1, 10)]) + insertMemo([m(uid(11), 100, 200)], "date_trunc('month', current_date)::date - 1"));
    assert.deepEqual(stats(), { circles_count: 2, students_count: 7, total_verses_memorized: 25 });
  });
  await ok('صفحة التبرع تساوي حساب البرنامج نفسه على 600 سجل عشوائي', () => {
    db.sql('truncate memorization_log'); const rows = randomMemo(SURAHS, 600, [11, 12, 13, 16].map(uid)); db.sql(insertMemo(rows));
    const want = total(rows); assert.ok(want > 500); assert.equal(stats().total_verses_memorized, want);
  });
} finally { db.drop(); }
done();
