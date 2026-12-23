// اختبار تعريف الآيات ونسبة الحضور وحده، ببيانات وهمية: node checks/numbers.test.mjs
import assert from 'node:assert/strict';
import { boot, read, suite } from './harness.mjs';
const { ok, known, done } = suite();
const e = boot(), f = n => e.ev(n);
const [countVerses, uniqueVerses, totalUniqueVerses, attRateOf, attPct] = ['countVerses', 'uniqueVerses', 'totalUniqueVerses', 'attRateOf', 'attPct'].map(f);
const r = (surah_from, ayah_from, surah_to, ayah_to, verses_count = 0, student_id = 1) => ({ surah_from, ayah_from, surah_to, ayah_to, verses_count, student_id });

await ok('جدول السور: 114 سورة و6236 آية', () => assert.deepEqual([f('SURAHS.length'), f('SURAHS.reduce((t,s)=>t+s.v,0)'), f('SURAHS.every((s,i)=>s.n===i+1)')], [114, 6236, true]));
await ok('العدّ داخل السورة وبين سورتين نحو الناس', () => {
  assert.equal(countVerses('البقرة', 21, 'البقرة', 30), 10); assert.equal(countVerses('الفلق', 1, 'الناس', 6), 11);
  assert.equal(countVerses('النبأ', 1, 'الناس', 6), 564); // جزء عمّ
});
await ok('المقطع المعاد يُحسب مرة، والمتداخل لا يُضاعف', () => {
  assert.equal(uniqueVerses([r('البقرة', 21, 'البقرة', 30), r('البقرة', 21, 'البقرة', 30)]), 10);
  assert.equal(uniqueVerses([r('البقرة', 1, 'البقرة', 10), r('البقرة', 6, 'البقرة', 15)]), 15);
  assert.equal(uniqueVerses([]), 0); assert.equal(uniqueVerses(null), 0);
});
await ok('طالبان حفظا المقطع نفسه: يُحسب لكل واحد', () => assert.equal(totalUniqueVerses([r('البقرة', 1, 'البقرة', 10, 0, 1), r('البقرة', 1, 'البقرة', 10, 0, 2)]), 20));
await ok('سجل قديم بلا مدى يُحسب من عدده المخزَّن', () => assert.equal(uniqueVerses([{ verses_count: 7 }]), 7));
await ok('«بعذر» لا يدخل النسبة، ومن لا سجل له شرطة لا صفر', () => {
  assert.equal(attRateOf(3, 1), 75); assert.equal(attRateOf(0, 2), 0); assert.equal(attRateOf(0, 0), null); assert.equal(attPct(null), '—'); assert.equal(attPct(0), '0%');
});
await ok('لا جمع مباشر لعدد الآيات ولا «بعذر» في مقام الحضور خارج التعريف الموحّد', () => {
  const html = read('index.html');
  assert.doesNotMatch(html, /\+\s*\(m\.verses_count\s*\|\|\s*0\)/); assert.doesNotMatch(html, /present\s*\/\s*totalAtt/); assert.doesNotMatch(html, /present\s*\/\s*\(?\s*att\.length/);
});
await known('العدّ من سورة إلى سورة قبلها يُسقط السور التي بينهما (13 بدل 25)', () => assert.equal(countVerses('الفيل', 1, 'التكاثر', 8), 25));
await known('المدى النازل المعاد يُحسب مرتين', () => assert.equal(uniqueVerses([r('الناس', 1, 'الفلق', 5, 11), r('الناس', 1, 'الفلق', 5, 11)]), 11));
await known('سجل بعدد سالب يُنقص مجموع الطالب', () => assert.equal(uniqueVerses([r('البقرة', 1, 'البقرة', 10), r('البقرة', 30, 'البقرة', 21, -8)]), 10));
// في تراث: سجل واحد فوق 600 آية لا يدخل المجموع. لم يُعتمد ذلك لآيات بعد
await known('سجل واحد فوق 600 آية (خطأ إدخال غالباً) يدخل المجموع كاملاً، بخلاف تراث', () => assert.equal(uniqueVerses([r('طه', 1, 'الفتح', 16, 2251)]), 0));
done();
