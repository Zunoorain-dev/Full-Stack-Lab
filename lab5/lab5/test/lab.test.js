import test from 'node:test';
import assert from 'node:assert/strict';
import { processApplicant } from '../task1-admissions.js';
import { analyzeResults } from '../task2-analytics.js';
import { updateStudent, sameReferences } from '../task3-profile.js';
import { processTranscriptJSON } from '../task5/transcriptService.js';
import { getJSON, fakeFetch, loadDashboard, fetchWithTimeout } from '../task8-dashboard.js';
import { registerWithCallbacks } from '../task6-callbacks.js';
import { firstSuccessfulCourse } from '../task7-promises.js';

test('admissions distinguish invalid data, rejection, waiting and selection', () => {
  assert.equal(processApplicant({ age: 'twenty' }).status, 'INVALID DATA');
  const waiting = processApplicant({
    id: 'x', name: 'A', age: '19', matricMarks: '80', intermediateMarks: '80',
    entryTest: '70', program: 'BSCS', feePaid: 'true'
  });
  assert.equal(waiting.status, 'WAITING');
  assert.equal(waiting.merit, 75);
  const selected = processApplicant({
    id: 'y', name: 'B', age: '19', matricMarks: '90', intermediateMarks: '90',
    entryTest: '90', program: 'BSAI', feePaid: 'true'
  });
  assert.equal(selected.status, 'SELECTED');
});

test('analytics sort without mutating the source and handle new departments', () => {
  const source = [{ name: 'Zoe', marks: 90, department: 'DS' }, { name: 'Amy', marks: 90, department: 'DS' }];
  const original = source.slice();
  const report = analyzeResults(source);
  assert.deepEqual(source, original);
  assert.deepEqual(report.ranked.map((student) => student.name), ['Amy', 'Zoe']);
  assert.equal(report.departmentStats.DS.students, 2);
});

test('profile updates preserve false, zero, nested values, and original references', () => {
  const original = { name: 'Ali', marks: 0, scholarship: false, address: { city: 'Islamabad', sector: 'F-10' }, contact: { email: 'a@u.edu' } };
  const updated = updateStudent(original, {
    marks: 0, scholarship: false, address: { city: 'Rawalpindi' }, contact: { phone: '123' }
  });
  assert.equal(updated.marks, 0);
  assert.equal(updated.scholarship, false);
  assert.equal(updated.address.sector, 'F-10');
  assert.equal(updated.contact.email, 'a@u.edu');
  assert.deepEqual(sameReferences(original, updated), { student: false, address: false, contact: false });
  assert.equal(original.address.city, 'Islamabad');
});

test('transcript service rejects invalid and duplicate records', () => {
  assert.throws(() => processTranscriptJSON('{'), SyntaxError);
  assert.throws(() => processTranscriptJSON(JSON.stringify([
    { id: 1, name: 'A', courses: [{ code: 'CS1', marks: 90 }] },
    { id: 1, name: 'B', courses: [{ code: 'CS2', marks: 80 }] }
  ])), /Duplicate student ID/);
  assert.throws(() => processTranscriptJSON(JSON.stringify([
    { id: 1, name: 'A', courses: [{ code: 'CS1', marks: 101 }] }
  ])), RangeError);
});

test('callback registration calls back once and stops on each failure', async () => {
  const invoke = (studentId) => new Promise((resolve) => {
    let calls = 0;
    const watchdog = setTimeout(() => resolve({ error: new Error('Callback timed out'), calls }), 1000);
    registerWithCallbacks(studentId, 'CS401', (error, value) => {
      calls += 1;
      if (calls === 1) {
        setTimeout(() => {
          clearTimeout(watchdog);
          resolve({ error, value, calls });
        }, 20);
      }
    });
  });

  const success = await invoke(101);
  assert.equal(success.value.status, 'REGISTERED');
  assert.equal(success.calls, 1);
  assert.match((await invoke(101)).error.message, /already registered/);
  assert.match((await invoke(999)).error.message, /does not exist/);
  assert.match((await invoke(102)).error.message, /prerequisites/);
  assert.equal((await invoke(103)).value.status, 'REGISTERED');
  assert.match((await invoke(104)).error.message, /is full/);
});

test('promise.any returns a successful backup even after primary failure', async () => {
  assert.equal((await firstSuccessfulCourse()).source, 'backup');
});

test('dashboard runs on sample APIs and distinguishes HTTP, parse, and timeout errors', async () => {
  const report = await loadDashboard();
  assert.equal(report.totalStudents, 3);
  assert.equal(report.failedStudents, 1);
  await assert.rejects(getJSON('/not-found', fakeFetch), { name: 'HttpError', status: 404 });
  await assert.rejects(getJSON('/invalid-json', fakeFetch), SyntaxError);
  await assert.rejects(fetchWithTimeout('/slow', 5, fakeFetch), { name: 'TimeoutError' });
});
