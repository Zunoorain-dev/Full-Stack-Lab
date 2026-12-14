export function updateStudent(student, update = {}) {
  if (student === null || typeof student !== 'object' ||
      update === null || typeof update !== 'object' || Array.isArray(update)) {
    throw new TypeError('Student and update must be objects');
  }

  const { address: addressUpdate = {}, contact: contactUpdate = {}, ...topLevelUpdate } = update;
  const {
    id: originalId,
    address: { city: originalCity = 'Unknown', sector: originalSector = 'Unknown' } = {},
    contact: { email: originalEmail = 'not-provided' } = {},
    ...remainingStudent
  } = student;
  const { city = originalCity, sector = originalSector, ...otherAddressFields } = addressUpdate ?? {};
  const { email = originalEmail, ...otherContactFields } = contactUpdate ?? {};

  return {
    ...remainingStudent,
    ...topLevelUpdate,
    id: originalId,
    address: { ...otherAddressFields, city, sector, ...student.address, ...addressUpdate },
    contact: { ...otherContactFields, email, ...student.contact, ...contactUpdate }
  };
}

export function sameReferences(original, updated) {
  return {
    student: original === updated,
    address: original.address === updated.address,
    contact: original.contact === updated.contact
  };
}

export function getStudentLabel(student) {
  const city = student?.address?.city ?? 'Unknown city';
  const name = student?.name ?? 'Unnamed student';
  return `${name} (${city})`;
}

export function describeScores(first, ...remaining) {
  const [firstScore, secondScore = 0] = [first, ...remaining];
  const [highest, ...rest] = [firstScore, secondScore, ...remaining.slice(1)];
  return { firstScore, secondScore, highest: Math.max(...[highest, ...rest]), remaining };
}
