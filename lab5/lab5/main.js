import { processApplicants } from './task1-admissions.js';
import { analyzeResults } from './task2-analytics.js';
import { updateStudent, sameReferences } from './task3-profile.js';
import { demonstrateUsers } from './task4-users.js';
import { runTranscriptDemo } from './task5/main.js';
import { runCallbackDemo } from './task6-callbacks.js';
import { runPromiseDemo } from './task7-promises.js';
import { runDashboardDemo } from './task8-dashboard.js';

const task1 = [
  { id: 'A101', name: 'Sara Khan', age: '19', matricMarks: '91', intermediateMarks: '87', entryTest: '78', program: 'BSCS', feePaid: 'true' },
  { id: 'A102', name: 'Ahmed Ali', age: 'twenty', matricMarks: '88', intermediateMarks: '', entryTest: '72', program: 'BSSE', feePaid: 'false' },
  { id: 'A103', name: 'Hassan', age: '18', matricMarks: '76', intermediateMarks: '83', entryTest: '91', program: 'BSAI', feePaid: 'true' }
];

const results = [
  { id: 1, name: 'Ali', department: 'CS', course: 'FSWD', marks: 82 },
  { id: 2, name: 'Sara', department: 'CS', course: 'FSWD', marks: 91 },
  { id: 3, name: 'Usman', department: 'SE', course: 'FSWD', marks: 47 },
  { id: 4, name: 'Hina', department: 'AI', course: 'FSWD', marks: 73 },
  { id: 5, name: 'Ahmed', department: 'SE', course: 'FSWD', marks: 64 },
  { id: 6, name: 'Zoya', department: 'AI', course: 'FSWD', marks: 91 }
];

const student = {
  id: 101,
  name: 'Ali',
  marks: 0,
  scholarship: false,
  address: { city: 'Islamabad', sector: 'F-10' },
  contact: { email: 'ali@university.edu' }
};

async function main() {
  console.log('\nTASK 1 - Admission decisions');
  console.log(JSON.stringify(processApplicants(task1), null, 2));

  console.log('\nTASK 2 - Academic analytics');
  console.log(JSON.stringify(analyzeResults(results), null, 2));

  console.log('\nTASK 3 - Immutable profile update');
  const updatedStudent = updateStudent(student, {
    name: 'Ali Khan',
    address: { city: 'Rawalpindi' },
    contact: { phone: '03001234567' }
  });
  console.log({ updatedStudent, references: sameReferences(student, updatedStudent) });

  console.log('\nTASK 4 - User hierarchy');
  demonstrateUsers();

  console.log('\nTASK 5 - Modular transcript processing');
  runTranscriptDemo();

  console.log('\nTASK 6 - Callback registration');
  runCallbackDemo();

  console.log('\nTASK 7 - Promise registration');
  await runPromiseDemo();

  console.log('\nTASK 8 - Concurrent dashboard');
  await runDashboardDemo();
}

main().catch((error) => {
  console.error('Lab demonstration failed:', error);
  process.exitCode = 1;
});
