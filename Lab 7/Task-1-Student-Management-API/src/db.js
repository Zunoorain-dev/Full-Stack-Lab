// In-memory database: one Collection per module.
// resetDatabase() puts the sample data back (used by tests and on server start).

import { Collection } from './lib/collection.js';

export const db = {};

const sampleStudents = [
  { rollNo: '241891', name: 'Shahzeb Hussain', email: 'shahzeb@students.au.edu.pk', phone: '03001234567', program: 'BSCS', section: 'A', semester: 5 },
  { rollNo: '241892', name: 'Areeba Noor', email: 'areeba@students.au.edu.pk', phone: '03111234567', program: 'BSCS', section: 'A', semester: 5 },
  { rollNo: '241893', name: 'Daniyal Raza', email: 'daniyal@students.au.edu.pk', phone: '03211234567', program: 'BSCS', section: 'B', semester: 5 },
  { rollNo: '241901', name: 'Mahnoor Iqbal', email: 'mahnoor@students.au.edu.pk', phone: '03331234567', program: 'BSSE', section: 'A', semester: 3 }
];

const sampleTeachers = [
  { employeeNo: 'FAC-01', name: 'Dr Imran Saeed', email: 'imran.saeed@au.edu.pk', department: 'Computer Science', designation: 'Associate Professor', courses: ['CS-305', 'CS-307'] },
  { employeeNo: 'FAC-02', name: 'Ms Rabia Anwar', email: 'rabia.anwar@au.edu.pk', department: 'Computer Science', designation: 'Lecturer', courses: ['CS-309'] },
  { employeeNo: 'FAC-03', name: 'Mr Faisal Mehmood', email: 'faisal.mehmood@au.edu.pk', department: 'Software Engineering', designation: 'Lab Engineer', courses: [] }
];

// CS-305 Full Stack Web Development, CS-307 Operating Systems, CS-309 Computer Networks
const sampleAttendance = [
  { studentId: 1, teacherId: 1, course: 'CS-305', date: '2026-11-02', status: 'present' },
  { studentId: 2, teacherId: 1, course: 'CS-305', date: '2026-11-02', status: 'present' },
  { studentId: 3, teacherId: 1, course: 'CS-305', date: '2026-11-02', status: 'absent' },
  { studentId: 1, teacherId: 1, course: 'CS-305', date: '2026-11-09', status: 'late' },
  { studentId: 2, teacherId: 1, course: 'CS-305', date: '2026-11-09', status: 'absent' },
  { studentId: 1, teacherId: 2, course: 'CS-309', date: '2026-11-04', status: 'present' }
];

const sampleMarks = [
  { studentId: 1, teacherId: 1, course: 'CS-305', assessment: 'quiz', obtained: 9, total: 10 },
  { studentId: 1, teacherId: 1, course: 'CS-305', assessment: 'mid', obtained: 24, total: 30 },
  { studentId: 2, teacherId: 1, course: 'CS-305', assessment: 'quiz', obtained: 6, total: 10 },
  { studentId: 3, teacherId: 1, course: 'CS-305', assessment: 'quiz', obtained: 3, total: 10 },
  { studentId: 1, teacherId: 2, course: 'CS-309', assessment: 'assignment', obtained: 17, total: 20 }
];

export function resetDatabase() {
  db.students = new Collection(sampleStudents);
  db.teachers = new Collection(sampleTeachers);
  db.attendance = new Collection(sampleAttendance);
  db.marks = new Collection(sampleMarks);
  return db;
}

resetDatabase();
