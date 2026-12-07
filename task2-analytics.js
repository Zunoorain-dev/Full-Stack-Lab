const GRADE_POINTS = {
  A: 4.0, 'A-': 3.7, 'B+': 3.3, B: 3.0, 'B-': 2.7, 'C+': 2.3, C: 2.0, F: 0
};

export function gradeForMarks(marks) {
  if (typeof marks !== 'number' || !Number.isFinite(marks) || marks < 0 || marks > 100) {
    return { grade: 'INVALID', status: 'INVALID', gradePoints: null };
  }
  let grade;
  if (marks >= 85) grade = 'A';
  else if (marks >= 80) grade = 'A-';
  else if (marks >= 75) grade = 'B+';
  else if (marks >= 70) grade = 'B';
  else if (marks >= 65) grade = 'B-';
  else if (marks >= 60) grade = 'C+';
  else if (marks >= 50) grade = 'C';
  else grade = 'F';
  return { grade, status: marks >= 50 ? 'PASS' : 'FAIL', gradePoints: GRADE_POINTS[grade] };
}

export function analyzeResults(results) {
  if (!Array.isArray(results)) throw new TypeError('Results must be an array');
  const processed = results.map((student) => ({ ...student, ...gradeForMarks(student.marks) }));
  const ranked = processed
    .filter((student) => student.status !== 'INVALID')
    .slice()
    .sort((a, b) => b.marks - a.marks || a.name.localeCompare(b.name));

  const departmentStats = processed.reduce((stats, student) => {
    const department = student.department || 'UNKNOWN';
    const entry = stats[department] ??= {
      students: 0, validStudents: 0, totalMarks: 0, highest: null, passed: 0
    };
    entry.students += 1;
    if (student.status !== 'INVALID') {
      entry.validStudents += 1;
      entry.totalMarks += student.marks;
      entry.highest = entry.highest === null ? student.marks : Math.max(entry.highest, student.marks);
      if (student.status === 'PASS') entry.passed += 1;
    }
    return stats;
  }, {});
  Object.values(departmentStats).forEach((entry) => {
    entry.average = entry.validStudents ? entry.totalMarks / entry.validStudents : null;
    delete entry.totalMarks;
    delete entry.validStudents;
  });

  const validMarks = processed.filter((student) => student.status !== 'INVALID');
  const overallAverage = validMarks.length
    ? validMarks.reduce((sum, student) => sum + student.marks, 0) / validMarks.length
    : null;

  return {
    students: processed,
    ranked,
    departmentStats,
    queries: {
      firstAbove85: processed.find((student) => student.marks > 85) ?? null,
      firstFailedIndex: processed.findIndex((student) => student.status === 'FAIL'),
      hasFailed: processed.some((student) => student.status === 'FAIL'),
      allMarksInRange: processed.every((student) =>
        typeof student.marks === 'number' && Number.isFinite(student.marks) &&
        student.marks >= 0 && student.marks <= 100),
      aboveAverage: overallAverage === null
        ? []
        : processed.filter((student) => student.status !== 'INVALID' && student.marks > overallAverage),
      topThreeNames: ranked.slice(0, 3).map((student) => student.name),
      overallAverage
    }
  };
}
