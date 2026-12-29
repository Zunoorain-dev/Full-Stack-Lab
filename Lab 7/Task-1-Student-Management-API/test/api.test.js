// End-to-end tests: start the real app on a random port and call it with fetch.
// Run: npm test

import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';
const { createApp } = await import('../src/app.js');
const { resetDatabase } = await import('../src/db.js');

let server;
let base;

before(async () => {
  server = createApp().listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());
beforeEach(() => resetDatabase());

async function call(method, path, body) {
  const res = await fetch(base + path, {
    method,
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body)
  });
  return { status: res.status, body: await res.json() };
}

const newStudent = {
  rollNo: '241950',
  name: 'Hassan Javed',
  email: 'hassan@students.au.edu.pk',
  program: 'BSAI',
  section: 'B',
  semester: 5
};

// ---------------------------------------------------------------- students
test('lists students with paging and filters', async () => {
  const all = await call('GET', '/api/students');
  assert.equal(all.status, 200);
  assert.equal(all.body.meta.total, 4);

  const filtered = await call('GET', '/api/students?program=BSCS&section=A&sort=-name');
  assert.deepEqual(filtered.body.data.map((s) => s.name), ['Shahzeb Hussain', 'Areeba Noor']);

  const paged = await call('GET', '/api/students?limit=2&page=2');
  assert.equal(paged.body.data.length, 2);
  assert.equal(paged.body.meta.pages, 2);
});

test('creates, reads, patches, replaces and deletes a student', async () => {
  const created = await call('POST', '/api/students', newStudent);
  assert.equal(created.status, 201);
  const id = created.body.data.id;

  assert.equal((await call('GET', `/api/students/${id}`)).body.data.name, 'Hassan Javed');

  const patched = await call('PATCH', `/api/students/${id}`, { semester: 6 });
  assert.equal(patched.body.data.semester, 6);
  assert.equal(patched.body.data.program, 'BSAI');

  const replaced = await call('PUT', `/api/students/${id}`, { ...newStudent, name: 'Hassan J. Malik' });
  assert.equal(replaced.body.data.name, 'Hassan J. Malik');
  assert.equal(replaced.body.data.semester, 5);

  assert.equal((await call('DELETE', `/api/students/${id}`)).status, 200);
  assert.equal((await call('GET', `/api/students/${id}`)).status, 404);
});

test('rejects invalid student data with field messages', async () => {
  const res = await call('POST', '/api/students', { rollNo: '12', name: 'A', email: 'nope', semester: 11, extra: 1 });
  assert.equal(res.status, 400);
  assert.equal(res.body.error.code, 'VALIDATION_ERROR');
  for (const field of ['rollNo', 'name', 'email', 'semester', 'program', 'section', 'extra']) {
    assert.ok(res.body.error.fields[field], `expected an error for ${field}`);
  }
});

test('duplicate roll number or email -> 409', async () => {
  const sameRoll = await call('POST', '/api/students', { ...newStudent, rollNo: '241891' });
  assert.equal(sameRoll.status, 409);
  const sameEmail = await call('POST', '/api/students', { ...newStudent, email: 'SHAHZEB@students.au.edu.pk' });
  assert.equal(sameEmail.status, 409);
});

test('delete with records needs ?cascade=true', async () => {
  const blocked = await call('DELETE', '/api/students/1');
  assert.equal(blocked.status, 409);
  const cascaded = await call('DELETE', '/api/students/1?cascade=true');
  assert.equal(cascaded.status, 200);
  assert.deepEqual(cascaded.body.removedRecords, { attendance: 3, marks: 3 });
  assert.equal((await call('GET', '/api/attendance?studentId=1')).body.meta.total, 0);
});

test('report card combines attendance and marks', async () => {
  const res = await call('GET', '/api/students/1/report-card');
  assert.equal(res.status, 200);
  const fswd = res.body.data.courses.find((c) => c.course === 'CS-305');
  assert.equal(fswd.attendance.percentage, 100); // present + late
  assert.equal(fswd.marks.obtained, 33);
  assert.equal(fswd.marks.total, 40);
  assert.equal(typeof res.body.data.gpa, 'number');
});

// ---------------------------------------------------------------- teachers
test('teacher CRUD and protected delete', async () => {
  const created = await call('POST', '/api/teachers', {
    employeeNo: 'FAC-09',
    name: 'Dr Sadia Khan',
    email: 'sadia@au.edu.pk',
    department: 'Artificial Intelligence',
    designation: 'Assistant Professor',
    courses: ['AI-301']
  });
  assert.equal(created.status, 201);
  assert.equal((await call('PATCH', `/api/teachers/${created.body.data.id}`, { designation: 'Professor' })).body.data.designation, 'Professor');
  assert.equal((await call('DELETE', `/api/teachers/${created.body.data.id}`)).status, 200);

  // teacher 1 has attendance + marks -> cannot be deleted
  assert.equal((await call('DELETE', '/api/teachers/1')).status, 409);
});

// ---------------------------------------------------------------- attendance
test('marks attendance and blocks duplicates / wrong teacher / future dates', async () => {
  const record = { studentId: 4, teacherId: 1, course: 'CS-305', date: '2026-11-02', status: 'present' };
  assert.equal((await call('POST', '/api/attendance', record)).status, 201);
  assert.equal((await call('POST', '/api/attendance', record)).status, 409);
  assert.equal((await call('POST', '/api/attendance', { ...record, date: '2026-11-03', teacherId: 2 })).status, 400);
  assert.equal((await call('POST', '/api/attendance', { ...record, date: '2999-01-01' })).status, 400);
  assert.equal((await call('POST', '/api/attendance', { ...record, studentId: 99, date: '2026-11-05' })).status, 400);
});

test('bulk attendance is all-or-nothing', async () => {
  const shared = { teacherId: 1, course: 'CS-305', date: '2026-11-16' };
  const ok = await call('POST', '/api/attendance/bulk', {
    ...shared,
    records: [
      { studentId: 1, status: 'present' },
      { studentId: 2, status: 'late' },
      { studentId: 3, status: 'absent' }
    ]
  });
  assert.equal(ok.status, 201);
  assert.equal(ok.body.data.length, 3);

  const before = (await call('GET', '/api/attendance')).body.meta.total;
  const bad = await call('POST', '/api/attendance/bulk', {
    ...shared,
    date: '2026-11-23',
    records: [{ studentId: 1, status: 'present' }, { studentId: 2, status: 'sleeping' }]
  });
  assert.equal(bad.status, 400);
  assert.match(bad.body.error.message, /records\[1\]/);
  assert.equal((await call('GET', '/api/attendance')).body.meta.total, before);
});

// ---------------------------------------------------------------- marks
test('marks: percentage, grade, obtained <= total and course stats', async () => {
  const created = await call('POST', '/api/marks', {
    studentId: 2, teacherId: 1, course: 'CS-305', assessment: 'mid', obtained: 27, total: 30
  });
  assert.equal(created.status, 201);
  assert.equal(created.body.data.percentage, 90);
  assert.equal(created.body.data.grade, 'A');

  const tooMany = await call('PATCH', `/api/marks/${created.body.data.id}`, { obtained: 35 });
  assert.equal(tooMany.status, 400);

  const stats = await call('GET', '/api/marks/stats/CS-305');
  assert.equal(stats.body.data.students, 3);
  assert.equal(stats.body.data.failed, 1); // Daniyal 3/10
});

// ---------------------------------------------------------------- general errors
test('bad id, unknown route and invalid JSON', async () => {
  assert.equal((await call('GET', '/api/students/abc')).status, 400);
  assert.equal((await call('GET', '/api/students/999')).status, 404);
  assert.equal((await call('GET', '/api/nothing')).status, 404);
  const badJson = await call('POST', '/api/students', '{"name": ');
  assert.equal(badJson.status, 400);
  assert.equal(badJson.body.error.code, 'BAD_JSON');
});
