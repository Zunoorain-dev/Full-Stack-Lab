// /api/students - CRUD + attendance, marks and report card of one student

import { Router } from 'express';
import { db } from '../db.js';
import { ApiError } from '../lib/errors.js';
import { paginate } from '../lib/collection.js';
import { validate, parseId, required, text, email, int, matches, oneOf } from '../lib/validator.js';
import { attendanceSummary, marksSummary, withPercentage, groupBy } from '../lib/academics.js';

const PROGRAMS = ['BSCS', 'BSSE', 'BSAI', 'BSDS', 'BSIT'];

const studentSchema = {
  rollNo: [required(), matches(/^\d{6}$/, 'must be a 6-digit roll number like 241891')],
  name: [required(), text(3, 60)],
  email: [required(), email()],
  phone: [matches(/^03\d{9}$/, 'must be 11 digits like 03001234567')],
  program: [required(), oneOf(PROGRAMS)],
  section: [required(), matches(/^[A-F]$/, 'must be a single letter A-F')],
  semester: [required(), int(1, 8)]
};

const router = Router();

function getStudentOr404(rawId) {
  const id = parseId(rawId);
  const student = db.students.findById(id);
  if (!student) throw ApiError.notFound('Student', id);
  return student;
}

function assertUnique(data, ignoreId = null) {
  const others = (s) => s.id !== ignoreId;
  if (data.rollNo && db.students.exists((s) => others(s) && s.rollNo === data.rollNo)) {
    throw ApiError.conflict(`Roll number ${data.rollNo} is already registered`);
  }
  if (data.email && db.students.exists((s) => others(s) && s.email === data.email.toLowerCase())) {
    throw ApiError.conflict(`Email ${data.email} is already registered`);
  }
}

const clean = (data) => ({
  ...data,
  ...(data.email && { email: data.email.toLowerCase() }),
  ...(data.semester !== undefined && { semester: Number(data.semester) })
});

// GET /api/students?search=&program=&section=&semester=&sort=-name&page=1&limit=10
router.get('/', (req, res) => {
  const { search = '', program, section, semester } = req.query;
  const term = String(search).toLowerCase();
  const rows = db.students.findAll(
    (s) =>
      (!term || `${s.name} ${s.rollNo} ${s.email}`.toLowerCase().includes(term)) &&
      (!program || s.program === program) &&
      (!section || s.section === section) &&
      (!semester || s.semester === Number(semester))
  );
  res.json({ success: true, ...paginate(rows, req.query, ['name', 'rollNo', 'semester', 'createdAt']) });
});

router.get('/:id', (req, res) => {
  res.json({ success: true, data: getStudentOr404(req.params.id) });
});

router.post('/', (req, res) => {
  const data = clean(validate(studentSchema, req.body));
  assertUnique(data);
  const student = db.students.insert(data);
  res.status(201).location(`/api/students/${student.id}`).json({ success: true, data: student });
});

// PUT = full replacement (all required fields must be sent)
router.put('/:id', (req, res) => {
  const existing = getStudentOr404(req.params.id);
  const data = clean(validate(studentSchema, req.body));
  assertUnique(data, existing.id);
  res.json({ success: true, data: db.students.replace(existing.id, data) });
});

// PATCH = partial update (only the sent fields)
router.patch('/:id', (req, res) => {
  const existing = getStudentOr404(req.params.id);
  const data = clean(validate(studentSchema, req.body, { partial: true }));
  assertUnique(data, existing.id);
  res.json({ success: true, data: db.students.update(existing.id, data) });
});

// DELETE refuses if the student has records, unless ?cascade=true
router.delete('/:id', (req, res) => {
  const student = getStudentOr404(req.params.id);
  const linked = {
    attendance: db.attendance.count((a) => a.studentId === student.id),
    marks: db.marks.count((m) => m.studentId === student.id)
  };
  const hasRecords = linked.attendance + linked.marks > 0;

  if (hasRecords && req.query.cascade !== 'true') {
    throw ApiError.conflict(
      `Student has ${linked.attendance} attendance and ${linked.marks} marks records. Use ?cascade=true to delete them too`
    );
  }
  db.attendance.removeWhere((a) => a.studentId === student.id);
  db.marks.removeWhere((m) => m.studentId === student.id);
  db.students.remove(student.id);
  res.json({ success: true, data: student, removedRecords: linked });
});

// GET /api/students/:id/attendance?course=CS-305
router.get('/:id/attendance', (req, res) => {
  const student = getStudentOr404(req.params.id);
  const records = db.attendance
    .findAll((a) => a.studentId === student.id && (!req.query.course || a.course === req.query.course))
    .sort((a, b) => a.date.localeCompare(b.date));
  res.json({ success: true, student: { id: student.id, name: student.name }, summary: attendanceSummary(records), data: records });
});

// GET /api/students/:id/marks?course=CS-305
router.get('/:id/marks', (req, res) => {
  const student = getStudentOr404(req.params.id);
  const records = db.marks.findAll((m) => m.studentId === student.id && (!req.query.course || m.course === req.query.course));
  res.json({ success: true, student: { id: student.id, name: student.name }, summary: marksSummary(records), data: records.map(withPercentage) });
});

// GET /api/students/:id/report-card - per-course attendance + marks, and a GPA
router.get('/:id/report-card', (req, res) => {
  const student = getStudentOr404(req.params.id);
  const attendanceByCourse = groupBy(db.attendance.findAll((a) => a.studentId === student.id), 'course');
  const marksByCourse = groupBy(db.marks.findAll((m) => m.studentId === student.id), 'course');
  const courseCodes = [...new Set([...Object.keys(attendanceByCourse), ...Object.keys(marksByCourse)])].sort();

  const courses = courseCodes.map((course) => ({
    course,
    attendance: attendanceSummary(attendanceByCourse[course] ?? []),
    marks: marksSummary(marksByCourse[course] ?? [])
  }));

  const graded = courses.filter((c) => c.marks.points !== null);
  const gpa = graded.length ? Math.round((graded.reduce((s, c) => s + c.marks.points, 0) / graded.length) * 100) / 100 : null;

  res.json({
    success: true,
    data: {
      student,
      courses,
      gpa,
      warnings: courses.filter((c) => c.attendance.shortAttendance).map((c) => `Short attendance in ${c.course}`)
    }
  });
});

export default router;
