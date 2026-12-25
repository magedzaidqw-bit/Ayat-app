// اختبار أن كل الشاشات والتقارير تعرض الأرقام المعتمدة نفسها، ببيانات وهمية: node checks/screens.test.mjs
// التعريفات المعتمدة (23 ديسمبر 2026): الحضور = حاضر ÷ (حاضر + غائب) و«بعذر» ليس غياباً؛
// الآيات بلا تكرار لكل طالب؛ فرسان الحلقة من القاعدة، والقاعدة وحدها تجمع النقاط.
import assert from 'node:assert/strict';
import { boot, read, text, suite } from './harness.mjs';
const { ok, known, done } = suite();

// «اليوم» الأربعاء 16 ديسمبر 2026، والأسبوع يبدأ الأحد 13
const att = (student_id, date, status) => ({ id: `a-${student_id}-${date}`, student_id, circle_id: 'c1', date, status });
const memo = (student_id, date, surah_from, ayah_from, surah_to, ayah_to, mastery, verses_count = 1) => ({ id: `m-${student_id}-${date}-${ayah_from}-${surah_from}`, student_id, date, surah_from, ayah_from, surah_to, ayah_to, mastery, verses_count, created_at: date });
const data = () => ({
  circles: [{ id: 'c1', name: 'حلقة وهمية', teacher_name: 'محفظ وهمي', teacher_id: 'u1' }],
  students: [
    { id: 's1', full_name: 'طالب أ', circle_id: 'c1', parent_id: 'p1', parent_phone: '50000001', total_points: 30 },
    { id: 's2', full_name: 'طالب ب', circle_id: 'c1', parent_id: 'p2', parent_phone: '50000002', total_points: 90 },
    { id: 's3', full_name: 'طالب ج', circle_id: 'c1', parent_id: 'p3', parent_phone: '50000003', total_points: 0 }],
  attendance: [
    att('s1', '2026-12-08', 'excused'), att('s1', '2026-12-09', 'absent'), att('s1', '2026-12-10', 'present'), att('s1', '2026-12-14', 'present'), att('s1', '2026-12-15', 'present'), att('s1', '2026-12-16', 'excused'), // 3 ÷ 4 = 75%
    att('s2', '2026-12-14', 'absent'), att('s2', '2026-12-15', 'present'), // 50%
    att('s3', '2026-12-15', 'excused'), // لا نسبة
    att('s1', '2026-11-20', 'absent')], // خارج الشهر
  memorization_log: [
    memo('s1', '2026-12-10', 'البقرة', 1, 'البقرة', 10, 'excellent', 10), memo('s1', '2026-12-14', 'البقرة', 6, 'البقرة', 15, 'very_good', 10), // 20 مكتوبة، 15 بلا تكرار
    memo('s2', '2026-12-15', 'البقرة', 1, 'البقرة', 10, 'good', 10), memo('s2', '2026-12-15', 'الفلق', 1, 'الناس', 6, 'good', 11), // 10 + 11
    memo('s1', '2026-11-20', 'البقرة', 1, 'البقرة', 20, 'good', 20)],
  review_log: [{ id: 'r1', student_id: 's1', date: '2026-12-15', mastery: 'good' }],
  behavior_log: [{ id: 'b1', student_id: 's1', date: '2026-12-10', score: 5 }, { id: 'b2', student_id: 's1', date: '2026-12-15', score: 4 }, { id: 'b3', student_id: 's2', date: '2026-12-15', score: 3 }],
  donor_circles: [{ donor_id: 'd1', circle_id: 'c1' }], supervisor_circles: [{ supervisor_id: 'u1', circle_id: 'c1' }], monthly_reports: [], weekly_report_sends: [],
});
const MONTH = { rate: 67, present: 4, absent: 2, excused: 3, verses: 36 }; // 4 ÷ 6؛ ولو حُسب «بعذر» غياباً لصارت 44%
const heroes = [{ place: 1, full_name: 'طالب ب', points: 90, is_mine: false }, { place: 2, full_name: 'طالب أ', points: 30, is_mine: true }];
const sub = (o, ks) => Object.fromEntries(ks.map(k => [k, o[k]]));
const J = x => JSON.parse(JSON.stringify(x));
const wait = () => new Promise(r => setTimeout(r, 20));

await ok('شاشة ولي الأمر: حضور 75%، و15 آية بلا تكرار، وفرسان الحلقة كما رتّبتها القاعدة', async () => {
  const e = boot({ db: data(), role: 'parent', user: { id: 'p1' }, rpc: { circle_heroes: () => heroes } });
  await e.ev('loadParent()'); const t = text(e.html('parent-content'));
  assert.match(t, /75%/); assert.match(t, /15 آية/); assert.doesNotMatch(t, /20 آية/);
  assert.match(t, /فرسان الحلقة — حلقة وهمية 1 طالب ب ⭐ 90 2 طالب أ 👈 ⭐ 30 ترتيب طالب في الحلقة: #2/);
  assert.deepEqual(e.log.find(o => o.op === 'circle_heroes').payload, { p_student: 's1' });
});
await ok('شاشة ولي الأمر: طالب كل سجله «بعذر» لا تظهر له 0%', async () => {
  const e = boot({ db: data(), role: 'parent', user: { id: 'p3' }, rpc: { circle_heroes: () => [] } });
  await e.ev('loadParent()'); const t = text(e.html('parent-content'));
  assert.doesNotMatch(t, /(^|\s)0%/); assert.doesNotMatch(t, /فرسان الحلقة/);
});
await ok('شاشة ولي الأمر: إن تعذّر الترتيب يختفي القسم ولا يظهر ترتيب خاطئ', async () => {
  const e = boot({ db: data(), role: 'parent', user: { id: 'p1' } });
  await e.ev('loadParent()'); assert.doesNotMatch(text(e.html('parent-content')), /فرسان الحلقة/);
});
await ok('شاشة المحفظ: حضور الشهر 67%، وأرقام الأسبوع: 3 حضور، غياب 1، 31 آية', async () => {
  const e = boot({ db: data() }); await e.ev('loadTeacherHome()'); const t = text(e.html('teacher-content'));
  assert.match(t, /نسبة الحضور هذا الشهر 67%/); assert.match(t, /3 حضور هذا الأسبوع/); assert.match(t, /1 غياب هذا الأسبوع/); assert.match(t, /31 آي/);
});
const donor = async (db, month = 12) => { const e = boot({ db }); e.el('donor-report-month').value = month; e.el('donor-report-month')._set = true; e.el('donor-report-year').value = 2026; e.el('donor-report-year')._set = true;
  await e.ev("showDonorReport('d1','متبرع وهمي','50000009')"); await wait(); return e; };
await ok('تقرير المتبرع: 36 آية و67% حضور، والمطبوع مطابق للشاشة لكل طالب', async () => {
  const e = await donor(data()), t = text(e.html('donor-report-body')), p = J(e.ev('_donorPrintData'));
  assert.match(t, /67% نسبة الحضور/); assert.match(t, /36 آية محفوظة/); assert.match(t, /✓ 4 ✗ 2 ~ 3/);
  assert.deepEqual(sub(p, ['totalStudents', 'totalVerses', 'attRate', 'behAvg']), { totalStudents: 3, totalVerses: MONTH.verses, attRate: MONTH.rate, behAvg: '4.0' });
  assert.deepEqual(p.circles[0].students.map(s => [s.attRate, s.verses]), [[75, 15], [50, 21], [null, 0]]);
});
await ok('تقرير المتبرع: الرسم يحمل الأشهر الستة كلها لا الشهر المختار وحده', async () => {
  const e = await donor(data()); const line = e.charts.find(c => c.labels.length === 6);
  assert.deepEqual(line.data[0], [0, 0, 0, 0, 20, 36]);
  assert.deepEqual(e.charts.find(c => c.labels[2] === 'بعذر').data[0], [4, 2, 3]);
});
await known('تقرير المتبرع: حلقة فيها أكثر من 1000 سجل حضور تُبتر عند 1000', async () => {
  const db = data(); db.attendance = Array.from({ length: 1500 }, (_, i) => ({ id: 'x' + String(i).padStart(5, '0'), student_id: 's1', circle_id: 'c1', date: '2026-12-05', status: i < 1000 ? 'present' : 'absent' }));
  assert.equal((await donor(db)).ev('_donorPrintData').attRate, 67); // 1000 ÷ 1500
});
await ok('التقرير الأسبوعي للمحفظ: آيات الأسبوع بلا تكرار، والغائب كلياً لا يدخل', async () => {
  const e = boot({ db: data() }); e.el('weekly-from').value = '2026-12-13'; e.el('weekly-to').value = '2026-12-16'; e.el('weekly-circle').value = 'c1';
  await e.ev('generateWeeklyReport()'); const t = text(e.html('weekly-preview'));
  assert.match(t, /طالب أ .*?✓ 2 حضور ✗ 0 غياب ~ 1 بعذر .*?\(10 آية\)/); assert.match(t, /طالب ب .*?\(21 آية\)/); assert.doesNotMatch(t, /طالب ج .*?✓/);
});
await ok('رسالة واتساب الأسبوعية: «بعذر» لا يُنقص النسبة', () => {
  const e = boot(); e.ev("sendWeeklyWA('50000001','طالب أ',2,0,3,1,10,'4.5','4.0','2026-12-13','2026-12-16','c1','s1')");
  assert.match(e.opened[0], /نسبة الحضور: 100%/); assert.match(e.opened[0], /بعذر: 3/);
});
await ok('إرسال التقرير الأسبوعي لكل الأهالي: إجمالي الآيات بلا تكرار', async () => {
  const db = data(); db.memorization_log.push(memo('s1', '2026-12-15', 'البقرة', 11, 'البقرة', 20, 'good', 10)); // 6–15 ثم 11–20 = 15
  const e = boot({ db }); await e.ev('sendWeeklyReportWA()');
  assert.match(e.opened.find(m => /طالب أ/.test(m)), /حاضر: 2 \| ❌ غائب: 0[^]*إجمالي الآيات: 15 آية/); assert.ok(!e.opened.some(m => /طالب ج/.test(m)));
});
const monthly = async db => { const e = boot({ db }); e.el('report-month').value = '12'; e.el('report-year').value = '2026'; await e.ev('generateMonthlyReport()'); return e; };
await ok('التقرير الشهري المحفوظ: الحضور والغياب و«بعذر» منفصلة، والآيات بلا تكرار', async () => {
  const e = await monthly(data()), r = e.db.monthly_reports[0].report_data;
  assert.deepEqual(r.students.map(s => [s.present, s.absent, s.excused, s.memoVerses]), [[3, 1, 2, 15], [1, 1, 0, 21], [0, 0, 1, 0]]);
  assert.deepEqual(sub(r.totals, ['totalPresent', 'totalAbsent', 'totalMemoVerses']), { totalPresent: 4, totalAbsent: 2, totalMemoVerses: 36 });
  assert.match(text(e.html('report-preview')), /4 إجمالي الحضور 2 إجمالي الغياب 36 آيات محفوظة/);
});
await ok('رسالة واتساب الشهرية: 75%', () => {
  const e = boot(); e.ev("sendStudentWA('50000001','طالب أ',3,1,15,'البقرة آية 1','البقرة آية 15',1,12,2026)");
  assert.match(e.opened[0], /نسبة الحضور: 75%/);
});
await known('رسالة واتساب الشهرية: من لا سجل له تظهر له 0% بدل شرطة', () => {
  const e = boot(); e.ev("sendStudentWA('50000001','طالب ج',0,0,0,'—','—',0,12,2026)");
  assert.doesNotMatch(e.opened[0], /نسبة الحضور: 0%/);
});
await known('التقرير الشهري: إعادة إنشائه بعد إرساله تُعيده مسودة', async () => {
  const db = data(); db.monthly_reports = [{ id: 'rep', teacher_id: 'u1', month: 12, year: 2026, circle_id: 'c1', status: 'submitted', submitted_at: '2026-12-15' }];
  await monthly(db); assert.equal(db.monthly_reports[0].status, 'submitted');
});
const card = async sid => { const e = boot({ db: data() }); e.ev(`_achSid='${sid}';_achName='طالب';_achPoints=30`); e.el('ach-period').value = 'month'; e.el('ach-month').value = '12'; e.el('ach-year').value = '2026'; await e.ev('generateAchievementCard()'); return text(e.html('achievement-card-content')); };
await ok('بطاقة الإنجاز: 75% و15 آية', async () => { const t = await card('s1'); assert.match(t, /75%/); assert.match(t, /15 📖 آية محفوظة/); });
await ok('بطاقة الإنجاز: من كل سجله «بعذر» لا تظهر له 0%', async () => { const t = await card('s3'); assert.doesNotMatch(t, /(^|\s)0%/); });
await ok('مقارنة الحلقات للمشرف: 67% و36 آية، والمجموع من 15', async () => {
  const e = boot({ db: data(), role: 'supervisor' }); e.el('cmp-period').value = 'month'; await e.ev('loadSupCompare()'); const c = J(e.ev('_cmpData')).stats[0];
  assert.deepEqual([c.attRate, c.totalVerses, c.memoAvg.toFixed(3), c.total.toFixed(2)], [67, 36, '4.375', '11.72']); // 3.35 + 17.5÷4 + 4 = 11.725
});
await ok('فرسان الحلقة للمحفظ: درجة الحضور لا تتأثر بـ«بعذر»، والترتيب بالمجموع', async () => {
  const e = boot({ db: data() }); e.el('top3-circle').value = 'c1'; e.el('top3-circle').options = [1, 2]; e.el('top3-period').value = '30'; await e.ev('loadTop3()');
  const s = J(e.ev('_top3AllScored')); assert.deepEqual(s.map(x => [x.student.id, x.attScore]), [['s1', 3], ['s2', 2.5], ['s3', 0]]); // أ: 3 من 5 لأن غياب 20 نوفمبر ضمن آخر 30 يوماً
});
await known('فرسان الحلقة للمحفظ والتقرير الأسبوعي: بين 12 و3 فجراً يُحسب اليوم بتوقيت غير الكويت', async () => {
  const db = data(); db.attendance.push(att('s2', '2026-12-17', 'present')); const e = boot({ db, now: '2026-12-17T01:00:00' }); await e.ev('sendWeeklyReportWA()');
  assert.match(e.opened.find(m => /طالب ب/.test(m)), /حاضر: 2/);
});

// ===== التسجيل نفسه: العدد المخزَّن =====
const form = (e, o) => { for (const [k, v] of Object.entries(o)) e.el(k).value = String(v); };
const memoForm = { 'memo-type': 'hifz', 'memo-student': 's1', 'memo-date': '2026-12-16', 'memo-m': 'excellent' };
await ok('التسجيل الفردي: من سورة إلى سورة قبلها (الفيل إلى التكاثر) 25 آية', async () => {
  const e = boot({ db: data() }); form(e, { ...memoForm, 'memo-sf': 'الفيل', 'memo-af': 1, 'memo-st': 'التكاثر', 'memo-at': 8 }); await e.ev('saveMemo()');
  assert.equal(e.writes().find(w => w.table === 'memorization_log').payload.verses_count, 25);
});
await ok('التسجيل الفردي: العدد المعروض أثناء الإدخال يساوي المحفوظ', () => {
  const e = boot(); form(e, { 'memo-sf': 'الفيل', 'memo-af': 1, 'memo-st': 'التكاثر', 'memo-at': 8 }); e.ev('calcTotalVerses()'); assert.equal(+e.el('memo-v').value, 25);
});
await ok('التسجيل الجماعي: من سورة إلى سورة قبلها، المعروض والمحفوظ 25 آية', async () => {
  const e = boot({ db: data() }); form(e, { 'bulk-date': '2026-12-16', 'bulk-sf': 'الفيل', 'bulk-af': 1, 'bulk-st': 'التكاثر', 'bulk-at': 8, 'bulk-m': 'good' });
  e.ev('calcBulkVerses()'); assert.equal(+e.el('bulk-v').value, 25);
});
await ok('التسجيل الفردي: المدى المقلوب داخل السورة مرفوض ولا يُحفظ', async () => {
  const e = boot({ db: data() }); form(e, { ...memoForm, 'memo-sf': 'البقرة', 'memo-af': 30, 'memo-st': 'البقرة', 'memo-at': 21 }); await e.ev('saveMemo()');
  assert.equal(e.writes().length, 0); assert.match(e.alerts[0], /ترتيب الآيات غير صحيح/);
});
const edit = async (tbl = 'memorization_log', o = {}) => { const e = boot({ db: data() }); const id = e.db[tbl][0].id; e.ev(`_editMemoTbl='${tbl}';_editMemoId='${id}'`);
  form(e, { 'edit-memo-date': '2026-12-10', 'edit-memo-sf': 'البقرة', 'edit-memo-af': 30, 'edit-memo-st': 'البقرة', 'edit-memo-at': 21, 'edit-memo-mastery': 'good', ...o }); await e.ev('saveEditMemo()'); return e; };
await ok('تعديل السجل: المدى المقلوب مرفوض برسالة ولا يُحفظ، في الحفظ والمراجعة', async () => {
  for (const tbl of ['memorization_log', 'review_log']) { const e = await edit(tbl); assert.equal(e.writes().length, 0, tbl); assert.match(e.alerts[0], /ترتيب الآيات غير صحيح/); }
});
await ok('تعديل السجل: المدى الصحيح يُحفظ بعدده، في الاتجاهين', async () => {
  assert.equal((await edit('memorization_log', { 'edit-memo-at': 35 })).writes()[0].payload.verses_count, 6);
  assert.equal((await edit('memorization_log', { 'edit-memo-sf': 'الفيل', 'edit-memo-af': 1, 'edit-memo-st': 'التكاثر', 'edit-memo-at': 8 })).writes()[0].payload.verses_count, 25);
});
await ok('التسجيل السريع: المقاطع سورةً سورة صحيحة في الاتجاهين، والمدى الخاطئ مرفوض', () => {
  const e = boot(); const n = (...a) => J(e.ev(`qkSegments(${a.map(x => JSON.stringify(x)).join(',')})`) || []).reduce((t, x) => t + x.t - x.f + 1, 0);
  for (const r of [['النبأ', 5, 'عبس', 10], ['الملك', 3, 'الملك', 9]]) assert.equal(n(...r), e.ev(`countVerses(${r.map(x => JSON.stringify(x)).join(',')})`));
  assert.equal(n('الفيل', 1, 'التكاثر', 8), 25); assert.equal(n('البقرة', 30, 'البقرة', 21), 0); assert.equal(n('الفاتحة', 1, 'الفاتحة', 8), 0);
});
// ===== النقاط =====
const pts = e => e.writes().filter(w => w.table === 'points_log').map(w => [w.payload.student_id, w.payload.points]);
await ok('النقاط: ممتاز 10، جيد جداً 7، جيد 5، ضعيف بلا نقاط', async () => {
  for (const [m, p] of [['excellent', 10], ['very_good', 7], ['good', 5], ['weak', null]]) {
    const e = boot({ db: data() }); form(e, { ...memoForm, 'memo-m': m, 'memo-sf': 'البقرة', 'memo-af': 21, 'memo-st': 'البقرة', 'memo-at': 25 }); await e.ev('saveMemo()');
    assert.deepEqual(pts(e), p ? [['s1', p]] : [], m);
  }
});
await ok('النقاط: البرنامج يضيف إلى السجل فقط ولا يكتب مجموع الطالب بنفسه (كان يُضيّع نقاطاً)', async () => {
  const e = boot({ db: data() }); await e.ev("Promise.all([addPts('s1',10,'أ'),addPts('s1',5,'ب'),addPts('s2',7,'ج')])");
  assert.deepEqual(pts(e), [['s1', 10], ['s1', 5], ['s2', 7]]); assert.ok(!e.writes().some(w => w.table === 'students'));
  assert.doesNotMatch(read('index.html'), /update\(\{[^}]*total_points/);
});
await ok('التسجيل السريع: يحفظ الآيات والحضور ونقاط كل طالب معاً دون فقد', async () => {
  const e = boot({ db: data() });
  e.ev("_qk = { students: [{ id: 's1', full_name: 'طالب أ' }, { id: 's2', full_name: 'طالب ب' }, { id: 's3', full_name: 'طالب ج' }], att: {}, attDb: {}, absent: new Set(), last: { hifz: {}, muraja: {} }, done: new Set(), leave: {}, back: new Set() }");
  const row = (kind, sid, s, f, ts, t, m) => ({ [`qk-${kind}-s-${sid}`]: s, [`qk-${kind}-f-${sid}`]: f, [`qk-${kind}-ts-${sid}`]: ts, [`qk-${kind}-t-${sid}`]: t, [`qk-${kind === 'hifz' ? 'mh' : 'mm'}-${sid}`]: m });
  form(e, { 'qk-date': '2026-12-15', 'qk-circle': 'c1', ...row('hifz', 's1', 'الفيل', 1, 'التكاثر', 8, 'excellent'), ...row('muraja', 's1', 'البقرة', 1, 'البقرة', 20, 'good'), ...row('hifz', 's2', 'الملك', 1, 'الملك', 10, 'very_good'), ...row('hifz', 's3', 'الملك', 1, 'الملك', 5, 'weak') });
  await e.ev('quickSave()');
  const rows = t => e.writes().filter(w => w.table === t).flatMap(w => w.payload);
  const sum = sid => rows('memorization_log').filter(r => r.student_id === sid).reduce((n, r) => n + r.verses_count, 0);
  assert.deepEqual(['s1', 's2', 's3'].map(sum), [25, 10, 5]);
  assert.deepEqual(pts(e), [['s1', 10], ['s1', 5], ['s2', 7]]);
  assert.deepEqual([...new Set(rows('attendance').map(r => r.status))], ['present']);
});
done();
