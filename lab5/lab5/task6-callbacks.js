const students = [
  { id: 101, name: 'Ali', completedPrerequisites: ['CS301'] },
  { id: 102, name: 'Sara', completedPrerequisites: [] },
  { id: 103, name: 'Zoya', completedPrerequisites: ['CS301'] },
  { id: 104, name: 'Usman', completedPrerequisites: ['CS301'] }
];
const courses = [{ code: 'CS401', prerequisites: ['CS301'], capacity: 2, registered: [] }];

function loadStudent(studentId, callback) {
  setTimeout(() => {
    const student = students.find((item) => item.id === studentId);
    if (!student) return callback(new Error(`Student ${studentId} does not exist`));
    callback(null, student);
  }, 5);
}

function checkPrerequisites(student, course, callback) {
  setTimeout(() => {
    const completed = course.prerequisites.every((required) =>
      student.completedPrerequisites.includes(required));
    if (!completed) return callback(new Error(`${student.name} has not completed prerequisites`));
    callback(null, { student, course });
  }, 5);
}

function checkAvailableSeats(context, callback) {
  setTimeout(() => {
    if (context.course.registered.length >= context.course.capacity) {
      return callback(new Error(`${context.course.code} is full`));
    }
    callback(null, context);
  }, 5);
}

function registerCourse(context, callback) {
  setTimeout(() => {
    if (context.course.registered.includes(context.student.id)) {
      return callback(new Error('Student already registered'));
    }
    context.course.registered.push(context.student.id);
    callback(null, {
      studentId: context.student.id,
      course: context.course.code,
      status: 'REGISTERED'
    });
  }, 5);
}

export function registerWithCallbacks(studentId, courseCode, callback) {
  const course = courses.find((item) => item.code === courseCode);
  if (!course) return setTimeout(() => callback(new Error(`Course ${courseCode} does not exist`)), 0);
  loadStudent(studentId, (studentError, student) => {
    if (studentError) return callback(studentError);
    checkPrerequisites(student, course, (prerequisiteError, context) => {
      if (prerequisiteError) return callback(prerequisiteError);
      checkAvailableSeats(context, (seatError, availableContext) => {
        if (seatError) return callback(seatError);
        registerCourse(availableContext, callback);
      });
    });
  });
}

export function runCallbackDemo() {
  registerWithCallbacks(101, 'CS401', (error, confirmation) => {
    if (error) console.log('Registration error:', error.message);
    else console.log('Registration confirmation:', confirmation);
  });
}
