// In-memory table backed by a Map (id -> row).
// Rows are copied on the way in and on the way out, so callers can never
// change stored data by accident.

export class Collection {
  #rows = new Map();
  #nextId = 1;

  constructor(seedRows = []) {
    seedRows.forEach((row) => this.insert(row));
  }

  insert(data) {
    const now = new Date().toISOString();
    const row = { id: this.#nextId++, ...data, createdAt: now, updatedAt: now };
    this.#rows.set(row.id, row);
    return { ...row };
  }

  findById(id) {
    const row = this.#rows.get(id);
    return row ? { ...row } : null;
  }

  findAll(predicate = () => true) {
    return [...this.#rows.values()].filter(predicate).map((row) => ({ ...row }));
  }

  exists(predicate) {
    for (const row of this.#rows.values()) if (predicate(row)) return true;
    return false;
  }

  count(predicate = () => true) {
    return this.findAll(predicate).length;
  }

  update(id, changes) {
    const row = this.#rows.get(id);
    if (!row) return null;
    const updated = { ...row, ...changes, id, createdAt: row.createdAt, updatedAt: new Date().toISOString() };
    this.#rows.set(id, updated);
    return { ...updated };
  }

  replace(id, data) {
    const row = this.#rows.get(id);
    if (!row) return null;
    const replaced = { id, ...data, createdAt: row.createdAt, updatedAt: new Date().toISOString() };
    this.#rows.set(id, replaced);
    return { ...replaced };
  }

  remove(id) {
    const row = this.#rows.get(id);
    if (!row) return null;
    this.#rows.delete(id);
    return { ...row };
  }

  removeWhere(predicate) {
    let removed = 0;
    for (const [id, row] of this.#rows) {
      if (predicate(row)) {
        this.#rows.delete(id);
        removed++;
      }
    }
    return removed;
  }
}

/** Shared list helper: ?sort=name or ?sort=-name, ?page=1&limit=10 */
export function paginate(rows, query, allowedSort = []) {
  let list = rows;
  const sortKey = String(query.sort ?? '');
  const field = sortKey.replace(/^-/, '');
  if (field && allowedSort.includes(field)) {
    const dir = sortKey.startsWith('-') ? -1 : 1;
    list = [...list].sort((a, b) => {
      const x = a[field];
      const y = b[field];
      return (typeof x === 'number' ? x - y : String(x).localeCompare(String(y))) * dir;
    });
  }
  const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 100);
  const page = Math.max(Number(query.page) || 1, 1);
  const start = (page - 1) * limit;
  return {
    data: list.slice(start, start + limit),
    meta: { total: list.length, page, limit, pages: Math.max(Math.ceil(list.length / limit), 1) }
  };
}
