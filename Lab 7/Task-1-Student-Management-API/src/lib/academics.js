// Grading and summary rules shared by marks, attendance and report cards.

export const ATTENDANCE_STATUSES = ['present', 'absent', 'late', 'leave'];
export const ASSESSMENTS = ['quiz', 'assignment', 'lab', 'project', 'mid', 'final'];
export const MIN_ATTENDANCE = 75; // below this a student is "short" and may not sit the final

const GRADE_SCALE = [
  [85, 'A', 4.0],
  [80, 'A-', 3.67],
  [75, 'B+', 3.33],
  [70, 'B', 3.0],
  [65, 'B-', 2.67],
  [60, 'C+', 2.33],
  [55, 'C', 2.0],
  [50, 'D', 1.0],
  [0, 'F', 0.0]
];

const round1 = (n) => Math.round(n * 10) / 10;

export function gradeFor(percentage) {
  const [, grade, points] = GRADE_SCALE.find(([min]) => percentage >= min);
  return { grade, points };
}

export function withPercentage(markRow) {
  const percentage = round1((markRow.obtained / markRow.total) * 100);
  return { ...markRow, percentage, ...gradeFor(percentage) };
}

/** present + late count as attended; leave is excused (not counted against the student). */
export function attendanceSummary(records) {
  const counts = Object.fromEntries(ATTENDANCE_STATUSES.map((s) => [s, 0]));
  records.forEach((r) => counts[r.status]++);
  const counted = records.length - counts.leave;
  const attended = counts.present + counts.late;
  const percentage = counted > 0 ? round1((attended / counted) * 100) : null;
  return {
    classesHeld: records.length,
    ...counts,
    percentage,
    shortAttendance: percentage !== null && percentage < MIN_ATTENDANCE
  };
}

export function marksSummary(records) {
  const obtained = records.reduce((sum, r) => sum + r.obtained, 0);
  const total = records.reduce((sum, r) => sum + r.total, 0);
  if (total === 0) return { assessments: 0, obtained: 0, total: 0, percentage: null, grade: null, points: null };
  const percentage = round1((obtained / total) * 100);
  return { assessments: records.length, obtained, total, percentage, ...gradeFor(percentage) };
}

export function groupBy(rows, key) {
  return rows.reduce((groups, row) => {
    (groups[row[key]] ??= []).push(row);
    return groups;
  }, {});
}
