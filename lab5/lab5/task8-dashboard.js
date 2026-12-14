export async function getJSON(url, fetchImplementation) {
  if (typeof fetchImplementation !== 'function') throw new TypeError('fetchImplementation must be a function');
  const response = await fetchImplementation(url);
  if (!response.ok) {
    const error = new Error(`HTTP ${response.status} for ${url}`);
    error.name = 'HttpError';
    error.status = response.status;
    throw error;
  }
  return response.json();
}

const sampleData = {
  '/users': [
    { id: 1, name: 'Ali', department: 'CS' },
    { id: 2, name: 'Sara', department: 'CS' },
    { id: 3, name: 'Usman', department: 'SE' }
  ],
  '/courses': [{ code: 'CS301' }, { code: 'SE202' }],
  '/results': [
    { id: 1, name: 'Ali', department: 'CS', marks: 82 },
    { id: 2, name: 'Sara', department: 'CS', marks: 91 },
    { id: 3, name: 'Usman', department: 'SE', marks: 47 }
  ]
};

export function fakeFetch(url, options = {}) {
  const scenarios = {
    '/not-found': { status: 404, payload: { error: 'Not found' } },
    '/server-error': { status: 500, payload: { error: 'Server error' } },
    '/invalid-json': { status: 200, invalidJson: true },
    '/slow': { status: 200, payload: { slow: true }, delay: 50 }
  };
  const scenario = scenarios[url];
  if (url === '/network-error') return Promise.reject(new TypeError('Simulated network failure'));

  return new Promise((resolve, reject) => {
    const delay = scenario?.delay ?? 2;
    const timer = setTimeout(() => {
      if (options.signal?.aborted) {
        const error = new Error('The operation was aborted');
        error.name = 'AbortError';
        reject(error);
        return;
      }
      const selected = scenario ?? { status: 200, payload: sampleData[url] ?? { ok: true } };
      resolve({
        ok: selected.status >= 200 && selected.status < 300,
        status: selected.status,
        json: async () => {
          if (selected.invalidJson) throw new SyntaxError('Unexpected token in JSON');
          return selected.payload;
        }
      });
    }, delay);
    options.signal?.addEventListener('abort', () => {
      clearTimeout(timer);
      const error = new Error('The operation was aborted');
      error.name = 'AbortError';
      reject(error);
    }, { once: true });
  });
}

export async function loadDashboard(fetchImplementation = fakeFetch) {
  const [users, courses, results] = await Promise.all([
    getJSON('/users', fetchImplementation),
    getJSON('/courses', fetchImplementation),
    getJSON('/results', fetchImplementation)
  ]);
  const validResults = results.filter((result) =>
    typeof result.marks === 'number' && Number.isFinite(result.marks) &&
    result.marks >= 0 && result.marks <= 100);
  const average = validResults.length
    ? validResults.reduce((total, result) => total + result.marks, 0) / validResults.length
    : null;
  const highest = validResults.reduce((best, result) =>
    best === null || result.marks > best.marks ? result : best, null);
  const departments = validResults.reduce((stats, result) => {
    const entry = stats[result.department] ??= { students: 0, totalMarks: 0, highest: null, failed: 0 };
    entry.students += 1;
    entry.totalMarks += result.marks;
    entry.highest = entry.highest === null ? result.marks : Math.max(entry.highest, result.marks);
    if (result.marks < 50) entry.failed += 1;
    return stats;
  }, {});
  Object.values(departments).forEach((entry) => {
    entry.average = entry.totalMarks / entry.students;
    delete entry.totalMarks;
  });
  return {
    totalStudents: users.length,
    totalCourses: courses.length,
    overallAverageMarks: average,
    highestPerformingStudent: highest,
    failedStudents: validResults.filter((result) => result.marks < 50).length,
    departmentStatistics: departments
  };
}

export async function fetchWithTimeout(url, milliseconds, fetchImplementation = fetch) {
  if (!Number.isFinite(milliseconds) || milliseconds <= 0) {
    throw new RangeError('Timeout must be a positive number of milliseconds');
  }
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, milliseconds);
  try {
    return await getJSON(url, (requestUrl) =>
      fetchImplementation(requestUrl, { signal: controller.signal }));
  } catch (error) {
    if (timedOut) {
      const timeoutError = new Error(`Request timed out after ${milliseconds}ms`, { cause: error });
      timeoutError.name = 'TimeoutError';
      throw timeoutError;
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export async function runDashboardDemo() {
  console.log('Dashboard:', await loadDashboard());
  for (const url of ['/not-found', '/network-error', '/invalid-json']) {
    try {
      await getJSON(url, fakeFetch);
    } catch (error) {
      console.log(`${url}:`, error.name);
    }
  }
  try {
    await fetchWithTimeout('/slow', 5, fakeFetch);
  } catch (error) {
    console.log('Timeout example:', error.name);
  }
}
