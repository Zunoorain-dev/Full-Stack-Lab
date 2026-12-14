const studentRecords = [
  { id: 101, name: 'Ali', completedPrerequisites: ['CS301'] },
  { id: 102, name: 'Sara', completedPrerequisites: [] }
];
const courseRecord = { code: 'CS401', prerequisites: ['CS301'], capacity: 2, registered: [] };

function serviceResult(operation, value, delay = 5) {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      try {
        const result = operation();
        resolve(result ?? value);
      } catch (error) {
        reject(error);
      }
    }, delay);
  });
}

export function getStudent(studentId) {
  return serviceResult(() => {
    const student = studentRecords.find((item) => item.id === studentId);
    if (!student) throw new Error(`Student ${studentId} does not exist`);
    return student;
  });
}

export function getCourse(courseCode) {
  return serviceResult(() => {
    if (courseRecord.code !== courseCode) throw new Error(`Course ${courseCode} does not exist`);
    return courseRecord;
  });
}

export function checkPrerequisites(student, course) {
  return serviceResult(() => {
    if (!course.prerequisites.every((item) => student.completedPrerequisites.includes(item))) {
      throw new Error('Prerequisite not completed');
    }
    return { student, course };
  });
}

export function checkSeats(context) {
  return serviceResult(() => {
    if (context.course.registered.length >= context.course.capacity) throw new Error('Course is full');
    return context;
  });
}

export function registerStudent(context) {
  return serviceResult(() => {
    if (context.course.registered.includes(context.student.id)) throw new Error('Already registered');
    context.course.registered.push(context.student.id);
    return { studentId: context.student.id, course: context.course.code, status: 'REGISTERED' };
  });
}

export const sendEmail = () => Promise.resolve('Email sent');
export const sendSMS = () => Promise.reject(new Error('SMS provider unavailable'));
export const writeAuditLog = () => Promise.resolve('Audit written');

export function getCourseFromPrimary() {
  return new Promise((resolve, reject) => {
    setTimeout(() => reject(new Error('Primary server unavailable')), 4);
  });
}

export function getCourseFromBackup() {
  return new Promise((resolve) => {
    setTimeout(() => resolve({ code: courseRecord.code, source: 'backup' }), 8);
  });
}

export function runRegistration(studentId, courseCode) {
  return getStudent(studentId)
    .then((student) => getCourse(courseCode).then((course) => ({ student, course })))
    .then(({ student, course }) => checkPrerequisites(student, course))
    .then((context) => checkSeats(context))
    .then((context) => registerStudent(context))
    .then((confirmation) => Promise.allSettled([
      sendEmail(confirmation),
      sendSMS(confirmation),
      writeAuditLog(confirmation)
    ]).then((outcomes) => ({
      confirmation,
      postRegistration: outcomes.map((outcome, index) => ({
        service: ['Email', 'SMS', 'Audit'][index],
        status: outcome.status
      }))
    })))
    .catch((error) => {
      console.error('Promise registration failed:', error.message);
      throw error;
    })
    .finally(() => console.log('Promise registration workflow finished.'));
}

export function firstSuccessfulCourse() {
  return Promise.any([getCourseFromPrimary(), getCourseFromBackup()]);
}

export async function runPromiseDemo() {
  try {
    console.log('Registration report:', await runRegistration(101, 'CS401'));
    console.log('First successful course source:', await firstSuccessfulCourse());
  } catch (error) {
    console.error('Promise demo error:', error.message);
  }
}
