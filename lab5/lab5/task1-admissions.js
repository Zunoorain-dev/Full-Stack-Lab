const SUPPORTED_PROGRAMS = new Set(['BSCS', 'BSSE', 'BSAI']);
const NUMERIC_FIELDS = ['age', 'matricMarks', 'intermediateMarks', 'entryTest'];

function parseRequiredNumber(value, field, errors) {
  if (value === undefined || value === null || String(value).trim() === '') {
    errors.push(`${field} is missing`);
    return null;
  }

  const converted = Number(value);
  if (!Number.isFinite(converted)) {
    errors.push(`${field} is not a valid number`);
    return null;
  }
  return converted;
}

export function processApplicant(applicant) {
  const errors = [];
  if (applicant === null || typeof applicant !== 'object' || Array.isArray(applicant)) {
    return { applicant: null, status: 'INVALID DATA', errors: ['Applicant must be an object'] };
  }

  for (const field of ['id', 'name', 'program', 'feePaid']) {
    if (applicant[field] === undefined || applicant[field] === null || String(applicant[field]).trim() === '') {
      errors.push(`${field} is missing`);
    }
  }

  const numeric = Object.fromEntries(
    NUMERIC_FIELDS.map((field) => [field, parseRequiredNumber(applicant[field], field, errors)])
  );
  const { age, matricMarks, intermediateMarks, entryTest } = numeric;

  if (age !== null && (age < 17 || age > 30)) errors.push('age must be between 17 and 30');
  for (const field of ['matricMarks', 'intermediateMarks', 'entryTest']) {
    const value = numeric[field];
    if (value !== null && (value < 0 || value > 100)) errors.push(`${field} must be between 0 and 100`);
  }

  const program = typeof applicant.program === 'string' ? applicant.program.trim().toUpperCase() : '';
  if (program && !SUPPORTED_PROGRAMS.has(program)) errors.push(`Unsupported program: ${program}`);
  const feePaid = applicant.feePaid === true || applicant.feePaid === 'true';
  if (applicant.feePaid !== true && applicant.feePaid !== false &&
      applicant.feePaid !== 'true' && applicant.feePaid !== 'false') {
    errors.push('feePaid must be true or false');
  }

  if (errors.length > 0) {
    return { applicant: { ...applicant, ...numeric, program }, merit: null, status: 'INVALID DATA', errors };
  }

  const merit = matricMarks * 0.2 + intermediateMarks * 0.3 + entryTest * 0.5;
  const academicallyEligible = merit >= 70 && entryTest >= 60 && intermediateMarks >= 60;
  let status;
  if (!academicallyEligible || !feePaid) {
    status = 'REJECTED';
  } else {
    status = merit >= 85 ? 'SELECTED' : 'WAITING';
  }

  return { applicant: { ...applicant, ...numeric, program, feePaid }, merit, status, errors: [] };
}

export function processApplicants(applicants) {
  if (!Array.isArray(applicants)) throw new TypeError('Applicants must be an array');
  const decisions = applicants.map(processApplicant);
  const valid = decisions.filter((decision) => decision.status !== 'INVALID DATA');
  const validMerits = valid.map((decision) => decision.merit);
  const byProgram = Object.fromEntries([...SUPPORTED_PROGRAMS].map((program) => [program, 0]));
  decisions.forEach(({ applicant }) => {
    const program = applicant?.program;
    if (Object.hasOwn(byProgram, program)) byProgram[program] += 1;
  });

  const highestMerit = valid.reduce((best, decision) =>
    best === null || decision.merit > best.merit ? decision : best, null);
  const summary = {
    validApplicants: valid.length,
    invalidApplicants: decisions.length - valid.length,
    highestMeritApplicant: highestMerit?.applicant ?? null,
    highestMerit: highestMerit?.merit ?? null,
    lowestMeritAmongValid: validMerits.length ? Math.min(...validMerits) : null,
    averageMerit: validMerits.length
      ? validMerits.reduce((total, merit) => total + merit, 0) / validMerits.length
      : null,
    applicantsByProgram: byProgram
  };
  return { decisions, summary };
}
