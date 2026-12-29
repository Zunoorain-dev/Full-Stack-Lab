// /api/teachers - CRUD

import { Router } from 'express';
import { db } from '../db.js';
import { ApiError } from '../lib/errors.js';
import { paginate } from '../lib/collection.js';
import { validate, parseId, required, text, email, matches, oneOf, listOf } from '../lib/validator.js';

export const COURSE_CODE = /^[A-Z]{2,4}-\d{3}$/;
const DESIGNATIONS = ['Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer', 'Lab Engineer'];

const teacherSchema = {
  employeeNo: [required(), matches(/^FAC-\d{2,4}$/, 'must look like FAC-01')],
  name: [required(), text(3, 60)],
  email: [required(), email()],
  department: [required(), text(2, 60)],
  designation: [required(), oneOf(DESIGNATIONS)],
  courses: [listOf(matches(COURSE_CODE, 'must be a course code like CS-305'))]
};

const router = Router();

function getTeacherOr404(rawId) {
  const id = parseId(rawId);
  const teacher = db.teachers.findById(id);
  if (!teacher) throw ApiError.notFound('Teacher', id);
  return teacher;
}

function assertUnique(data, ignoreId = null) {
  const others = (t) => t.id !== ignoreId;
  if (data.employeeNo && db.teachers.exists((t) => others(t) && t.employeeNo === data.employeeNo)) {
    throw ApiError.conflict(`Employee number ${data.employeeNo} already exists`);
  }
  if (data.email && db.teachers.exists((t) => others(t) && t.email === data.email.toLowerCase())) {
    throw ApiError.conflict(`Email ${data.email} already exists`);
  }
}

const clean = (data) => ({
  ...data,
  ...(data.email && { email: data.email.toLowerCase() }),
  ...(data.courses && { courses: [...new Set(data.courses.map((c) => c.trim()))] })
});

// GET /api/teachers?search=&department=&course=CS-305&sort=name
router.get('/', (req, res) => {
  const { search = '', department, course } = req.query;
  const term = String(search).toLowerCase();
  const rows = db.teachers.findAll(
    (t) =>
      (!term || `${t.name} ${t.email} ${t.employeeNo}`.toLowerCase().includes(term)) &&
      (!department || t.department === department) &&
      (!course || t.courses.includes(course))
  );
  res.json({ success: true, ...paginate(rows, req.query, ['name', 'employeeNo', 'department']) });
});

router.get('/:id', (req, res) => {
  res.json({ success: true, data: getTeacherOr404(req.params.id) });
});

router.post('/', (req, res) => {
  const data = clean(validate(teacherSchema, req.body));
  assertUnique(data);
  const teacher = db.teachers.insert({ courses: [], ...data });
  res.status(201).location(`/api/teachers/${teacher.id}`).json({ success: true, data: teacher });
});

router.put('/:id', (req, res) => {
  const existing = getTeacherOr404(req.params.id);
  const data = clean(validate(teacherSchema, req.body));
  assertUnique(data, existing.id);
  res.json({ success: true, data: db.teachers.replace(existing.id, { courses: [], ...data }) });
});

router.patch('/:id', (req, res) => {
  const existing = getTeacherOr404(req.params.id);
  const data = clean(validate(teacherSchema, req.body, { partial: true }));
  assertUnique(data, existing.id);
  res.json({ success: true, data: db.teachers.update(existing.id, data) });
});

// A teacher who has recorded attendance or marks cannot be deleted (history must stay valid)
router.delete('/:id', (req, res) => {
  const teacher = getTeacherOr404(req.params.id);
  const used =
    db.attendance.exists((a) => a.teacherId === teacher.id) || db.marks.exists((m) => m.teacherId === teacher.id);
  if (used) {
    throw ApiError.conflict(`${teacher.name} has recorded attendance/marks and cannot be deleted`);
  }
  db.teachers.remove(teacher.id);
  res.json({ success: true, data: teacher });
});

export default router;
