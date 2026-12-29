import { useState } from 'react';
import { useStore } from '../context/StoreContext';
import { CATEGORIES } from '../data/seedData';

const EMPTY_FORM = {
  name: '',
  category: 'Textiles',
  origin: '',
  price: '',
  stock: '',
  description: '',
};

export function AdminPanel() {
  const { state, actions } = useStore();
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');

  if (state.session.role !== 'admin') {
    return (
      <div className="empty-state">
        <h3>403 — Admin Role Required</h3>
        <p>Switch Role to "Role: Admin" in the navbar to send admin CRUD requests.</p>
      </div>
    );
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const payload = {
      name: form.name.trim(),
      category: form.category,
      origin: form.origin.trim(),
      price: Number(form.price),
      stock: Number(form.stock),
      ...(form.description.trim() ? { description: form.description.trim() } : {}),
    };

    const result = editingId
      ? await actions.updateProduct(editingId, payload)
      : await actions.createProduct(payload);

    if (result.ok) {
      setForm(EMPTY_FORM);
      setEditingId(null);
    } else if (result.error) {
      setError(result.error);
    }
  };

  const startEdit = (product) => {
    setEditingId(product.id);
    setForm({
      name: product.name,
      category: product.category,
      origin: product.origin,
      price: String(product.price),
      stock: String(product.stock),
      description: product.description || '',
    });
    setError('');
  };

  return (
    <section className="panel-section">
      <div className="section-head">
        <div>
          <h2>Admin Catalogue CRUD (POST / PATCH / DELETE /api/products)</h2>
          <p className="muted">
            Validated by NestJS ValidationPipe + RolesGuard (<code>x-role: admin</code>).
          </p>
        </div>
      </div>

      <div className="admin-grid">
        <form className="admin-form" onSubmit={handleSubmit}>
          <h3>{editingId ? `PATCH /api/products/${editingId}` : 'POST /api/products'}</h3>
          <input
            type="text"
            placeholder="Product Name (e.g. Kashmiri Pashmina Stole)"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <div className="form-split">
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            >
              {CATEGORIES.filter((c) => c !== 'All').map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Origin (e.g. Neelum Valley)"
              value={form.origin}
              onChange={(e) => setForm({ ...form, origin: e.target.value })}
            />
          </div>
          <div className="form-split">
            <input
              type="number"
              min="50"
              placeholder="Price (Rs.)"
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
            />
            <input
              type="number"
              min="0"
              placeholder="Stock Qty"
              value={form.stock}
              onChange={(e) => setForm({ ...form, stock: e.target.value })}
            />
          </div>
          <textarea
            rows={3}
            placeholder="Craft description..."
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
          {error && <p className="form-error">{error}</p>}
          <div className="form-actions">
            <button type="submit" className="btn-primary" disabled={state.busyAction}>
              {editingId ? 'Save Changes' : 'Create Product'}
            </button>
            {editingId && (
              <button
                type="button"
                className="btn-ghost"
                onClick={() => {
                  setEditingId(null);
                  setForm(EMPTY_FORM);
                  setError('');
                }}
              >
                Cancel
              </button>
            )}
          </div>
        </form>

        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Craft</th>
                <th>Category</th>
                <th>Price</th>
                <th>Stock</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {state.products.map((p) => (
                <tr key={p.id}>
                  <td>
                    <strong>{p.name}</strong>
                    <div className="muted">{p.origin}</div>
                  </td>
                  <td>{p.category}</td>
                  <td>Rs. {p.price.toLocaleString()}</td>
                  <td>{p.stock}</td>
                  <td className="table-actions">
                    <button
                      className="btn-ghost btn-sm"
                      disabled={state.busyAction}
                      onClick={() => startEdit(p)}
                    >
                      Edit
                    </button>
                    <button
                      className="btn-danger btn-sm"
                      disabled={state.busyAction}
                      onClick={() => actions.deleteProduct(p)}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
