export class Person {
  constructor(name, email) {
    this.name = name;
    this.email = email;
  }

  introduce() {
    return `I am ${this.name}; contact: ${this.email}.`;
  }
}

export class Student extends Person {
  constructor(name, email, rollNo, marks) {
    super(name, email);
    this.rollNo = rollNo;
    this.marks = marks;
  }

  introduce() {
    return `${super.introduce()} Student roll number: ${this.rollNo}.`;
  }

  getResult() {
    return this.marks >= 50 ? 'PASS' : 'FAIL';
  }
}

export class FacultyMember extends Person {
  constructor(name, email, employeeId, department) {
    super(name, email);
    this.employeeId = employeeId;
    this.department = department;
  }

  introduce() {
    return `${super.introduce()} Faculty in ${this.department}; employee ID: ${this.employeeId}.`;
  }
}

export function demonstrateUsers() {
  const students = [
    new Student('Ali', 'ali@university.edu', 'CS-101', 82),
    new Student('Sara', 'sara@university.edu', 'CS-102', 47)
  ];
  const faculty = [
    new FacultyMember('Dr. Hina', 'hina@university.edu', 'F-01', 'Computer Science'),
    new FacultyMember('Dr. Ahmed', 'ahmed@university.edu', 'F-02', 'Artificial Intelligence')
  ];
  const users = [...students, ...faculty];
  users.forEach((user) => console.log(user.introduce()));
  console.log('Result:', students[0].getResult());
  console.log('instanceof:', students[0] instanceof Student, students[0] instanceof Person);

  const guest = { name: 'Dr. Ahmed', email: 'ahmed@example.com' };
  console.log('call():', Person.prototype.introduce.call(guest));

  const fn = students[0].introduce;
  try {
    console.log(fn());
  } catch (error) {
    console.log('Detached method failed as expected:', error.name);
  }
  const safelyBound = students[0].introduce.bind(students[0]);
  console.log('bind():', safelyBound());
  return users;
}
