# Lab 5 - CampusFlow JavaScript

Dependency-free Node.js ES-module solutions for all eight Advanced JavaScript lab tasks.

## Run

```powershell
cd lab5
npm test
npm start
```

Requires Node.js 20 or newer. No packages need to be installed.

## Contents

- `task1-admissions.js` sanitizes applicant input, validates before merit calculation, decides statuses, and summarizes valid merit.
- `task2-analytics.js` uses array methods for grading, ranking, department statistics, and academic queries. Sorting is performed on a copied array.
- `task3-profile.js` applies immutable shallow/nested updates and demonstrates destructuring, rest/spread, optional chaining, nullish coalescing, and reference identity.
- `task4-users.js` demonstrates constructors, inheritance, overriding, polymorphism, `this`, `call`, `bind`, and detached methods.
- `task5/` implements default/named ES-module exports, defensive JSON transcript validation, grade utilities, and a report serializer.
- `task6-callbacks.js` sequences error-first callback services. The nested control flow and repeated error checks grow harder to scan as dependent stages are added; each stage must explicitly stop on error.
- `task7-promises.js` chains dependent registration steps and uses `Promise.allSettled()` for independent notifications. `Promise.any()` is used because the desired result is the first successful server response; `Promise.race()` can instead settle on a rejection before any server succeeds.
- `task8-dashboard.js` loads independent dashboard endpoints concurrently, includes a Fetch-shaped fake for success and failure cases, and clears timeout timers in `finally`.

The admissions policy selects eligible applicants at merit 85 or above, places eligible applicants below 85 on the waiting list, and rejects applicants failing the eligibility thresholds or fee requirement. Grade-point equivalents are defined in the task files because the handout specifies letter grades but no GPA scale.
