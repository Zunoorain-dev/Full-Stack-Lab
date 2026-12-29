// /api/marks - CRUD + course result statistics

import { Router } from 'express';
import { db } from '../db.js';
import { ApiError } from '../lib/errors.js';
import { paginate } from '../lib/collection.js';
import { validate, parseId, required, int, num, matches, oneOf } from '../lib/validator.js';
import { ASSESSMENTS, withPercentage, marksSummary, groupBy } from '../lib/academics.js';
import { COURSE_CODE } from './teachers.routes.js';

const marksSchema = {
  studentId: [required(), int(1, Number.MAX_SAFE_INTEGER)],
  teacherId: [required(), int(1, Number.MAX_SAFE_INTEGER)],
  course: [required(), matches(COURSE_CODE, 'must be a course code like CS-305')],
  assessment: [required(), oneOf(ASSESSMENTS)],
  obtained: [required(), num(0, 100)],
  total: [required(), num(1, 100)]
};

const router = Router();

const toNumbers = (data) => {
  const out = { ...data };
  for (const key of ['studentId', 'teacherId', 'obtained', 'total']) {
    if (out[key] !== undefined) out[key] = Number(out[key]);
  }
  return out;
};

function checkRules(record) {
  if (!db.students.findById(record.studentId)) throw ApiError.badRequest(`Student ${record.studentId} does not exist`);
  const teacher = db.teachers.findById(record.teacherId);
  if (!teacher) throw ApiError.badRequest(`Teacher ${record.teacherId} does not exist`);
  if (!teacher.courses.includes(record.course)) throw ApiError.badRequest(`${teacher.name} does not teach ${record.course}`);
  if (record.obtained > record.total) {
    throw ApiError.badRequest(`obtained (${record.obtained}) cannot be greater than total (${record.total})`, {
      obtained: 'must be less than or equal to total'
    });
  }
}

function getMarksOr404(rawId) {
  const id = parseId(rawId);
  const record = db.marks.findById(id);
  if (!record) throw ApiError.notFound('Marks record', id);
  return record;
}

// GET /api/marks?studentId=&teacherId=&course=&assessment=&sort=-percentage
router.get('/', (req, res) => {
  const q = req.query;
  const rows = db.marks
    .findAll(
      (m) =>
        (!q.studentId || m.studentId === Number(q.studentId)) &&
        (!q.teacherId || m.teacherId === Number(q.teacherId)) &&
        (!q.course || m.course === q.course) &&
        (!q.assessment || m.assessment === q.assessment)
    )
    .map(withPercentage);
  res.json({ success: true, ...paginate(rows, q, ['percentage', 'obtained', 'studentId', 'course']) });
});

// GET /api/marks/stats/CS-305 - class result of one course
router.get('/stats/:course', (req, res) => {
  const course = req.params.course;
  const rows = db.marks.findAll((m) => m.course === course);
  if (rows.length === 0) throw ApiError.notFound('Marks for course', course);

  const perStudent = Object.entries(groupBy(rows, 'studentId')).map(([studentId, list]) => ({
    studentId: Number(studentId),
    name: db.students.findById(Number(studentId))?.name ?? 'Unknown',
    ...marksSummary(list)
  }));
  perStudent.sort((a, b) => b.percentage - a.percentage);

  const average = perStudent.reduce((s, p) => s + p.percentage, 0) / perStudent.length;
  res.json({
    success: true,
    data: {
      course,
      students: perStudent.length,
      classAverage: Math.round(average * 10) / 10,
      highest: perStudent[0],
      passed: perStudent.filter((p) => p.grade !== 'F').length,
      failed: perStudent.filter((p) => p.grade === 'F').length,
      ranking: perStudent
    }
  });
});

router.get('/:id', (req, res) => {
  res.json({ success: true, data: withPercentage(getMarksOr404(req.params.id)) });
});

router.post('/', (req, res) => {
  const data = toNumbers(validate(marksSchema, req.body));
  checkRules(data);
  const record = db.marks.insert(data);
  res.status(201).location(`/api/marks/${record.id}`).json({ success: true, data: withPercentage(record) });
});

router.patch('/:id', (req, res) => {
  const existing = getMarksOr404(req.params.id);
  const changes = toNumbers(validate(marksSchema, req.body, { partial: true }));
  checkRules({ ...existing, ...changes });
  res.json({ success: true, data: withPercentage(db.marks.update(existing.id, changes)) });
});

router.put('/:id', (req, res) => {
  const existing = getMarksOr404(req.params.id);
  const data = toNumbers(validate(marksSchema, req.body));
  checkRules(data);
  res.json({ success: true, data: withPercentage(db.marks.replace(existing.id, data)) });
});

router.delete('/:id', (req, res) => {
  const record = getMarksOr404(req.params.id);
  db.marks.remove(record.id);
  res.json({ success: true, data: record });
});

export default router;
