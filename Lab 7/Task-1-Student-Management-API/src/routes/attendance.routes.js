// /api/attendance - CRUD + bulk marking for a whole class

import { Router } from 'express';
import { db } from '../db.js';
import { ApiError } from '../lib/errors.js';
import { paginate } from '../lib/collection.js';
import { validate, parseId, required, int, matches, oneOf, isoDate } from '../lib/validator.js';
import { ATTENDANCE_STATUSES, attendanceSummary } from '../lib/academics.js';
import { COURSE_CODE } from './teachers.routes.js';

const attendanceSchema = {
  studentId: [required(), int(1, Number.MAX_SAFE_INTEGER)],
  teacherId: [required(), int(1, Number.MAX_SAFE_INTEGER)],
  course: [required(), matches(COURSE_CODE, 'must be a course code like CS-305')],
  date: [required(), isoDate({ notFuture: true })],
  status: [required(), oneOf(ATTENDANCE_STATUSES)]
};

const router = Router();

const toNumbers = (data) => ({
  ...data,
  ...(data.studentId !== undefined && { studentId: Number(data.studentId) }),
  ...(data.teacherId !== undefined && { teacherId: Number(data.teacherId) })
});

/** Business rules that need other collections. */
function checkRelations(record, ignoreId = null) {
  if (!db.students.findById(record.studentId)) throw ApiError.badRequest(`Student ${record.studentId} does not exist`);
  const teacher = db.teachers.findById(record.teacherId);
  if (!teacher) throw ApiError.badRequest(`Teacher ${record.teacherId} does not exist`);
  if (!teacher.courses.includes(record.course)) {
    throw ApiError.badRequest(`${teacher.name} does not teach ${record.course}`);
  }
  const duplicate = db.attendance.exists(
    (a) => a.id !== ignoreId && a.studentId === record.studentId && a.course === record.course && a.date === record.date
  );
  if (duplicate) {
    throw ApiError.conflict(`Attendance already marked for student ${record.studentId} in ${record.course} on ${record.date}`);
  }
}

function getRecordOr404(rawId) {
  const id = parseId(rawId);
  const record = db.attendance.findById(id);
  if (!record) throw ApiError.notFound('Attendance record', id);
  return record;
}

// GET /api/attendance?studentId=&teacherId=&course=&date=&from=&to=&status=
router.get('/', (req, res) => {
  const q = req.query;
  const rows = db.attendance.findAll(
    (a) =>
      (!q.studentId || a.studentId === Number(q.studentId)) &&
      (!q.teacherId || a.teacherId === Number(q.teacherId)) &&
      (!q.course || a.course === q.course) &&
      (!q.status || a.status === q.status) &&
      (!q.date || a.date === q.date) &&
      (!q.from || a.date >= q.from) &&
      (!q.to || a.date <= q.to)
  );
  res.json({ success: true, summary: attendanceSummary(rows), ...paginate(rows, { sort: 'date', ...q }, ['date', 'studentId']) });
});

router.get('/:id', (req, res) => {
  res.json({ success: true, data: getRecordOr404(req.params.id) });
});

router.post('/', (req, res) => {
  const data = toNumbers(validate(attendanceSchema, req.body));
  checkRelations(data);
  const record = db.attendance.insert(data);
  res.status(201).location(`/api/attendance/${record.id}`).json({ success: true, data: record });
});

/**
 * POST /api/attendance/bulk - mark a whole class in one request.
 * { teacherId, course, date, records: [{ studentId, status }, ...] }
 * All-or-nothing: every record is checked first, then all are saved.
 */
router.post('/bulk', (req, res) => {
  const { records, ...shared } = req.body ?? {};
  if (!Array.isArray(records) || records.length === 0) {
    throw ApiError.badRequest('records must be a non-empty array of { studentId, status }');
  }

  const prepared = records.map((r, index) => {
    try {
      const data = toNumbers(validate(attendanceSchema, { ...shared, ...r }));
      checkRelations(data);
      return data;
    } catch (error) {
      if (error instanceof ApiError) error.message = `records[${index}]: ${error.message}`;
      throw error;
    }
  });

  const ids = prepared.map((r) => r.studentId);
  if (new Set(ids).size !== ids.length) throw ApiError.badRequest('The same student appears twice in records');

  const saved = prepared.map((data) => db.attendance.insert(data));
  res.status(201).json({ success: true, summary: attendanceSummary(saved), data: saved });
});

router.patch('/:id', (req, res) => {
  const existing = getRecordOr404(req.params.id);
  const changes = toNumbers(validate(attendanceSchema, req.body, { partial: true }));
  checkRelations({ ...existing, ...changes }, existing.id);
  res.json({ success: true, data: db.attendance.update(existing.id, changes) });
});

router.put('/:id', (req, res) => {
  const existing = getRecordOr404(req.params.id);
  const data = toNumbers(validate(attendanceSchema, req.body));
  checkRelations(data, existing.id);
  res.json({ success: true, data: db.attendance.replace(existing.id, data) });
});

router.delete('/:id', (req, res) => {
  const record = getRecordOr404(req.params.id);
  db.attendance.remove(record.id);
  res.json({ success: true, data: record });
});

export default router;
