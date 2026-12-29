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
  const { state, dispatch, notify } = useStore();
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');

  if (state.session.role !== 'admin') {
    return (
      <div className="empty-state">
        <h3>403 — Admin Role Required</h3>
        <p>Switch the Role selector in the top navbar to "Role: Admin" to manage products.</p>
      </div>
    );
  }

  const handleSubmit = (e) => {
    e.preventDefault();
    const price = Number(form.price);
    const stock = Number(form.stock);

    if (form.name.trim().length < 3 || !form.origin.trim()) {
      setError('Product name (min 3 chars) and origin city are required.');
      return;
    }
    if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(stock) || stock < 0) {
      setError('Price must be > 0 and stock must be >= 0.');
      return;
    }

    const duplicate = state.products.some(
      (p) => p.name.toLowerCase() === form.name.trim().toLowerCase() && p.id !== editingId,
    );
    if (duplicate) {
      setError('A product with this name already exists (unique constraint).');
      return;
    }

    if (editingId) {
      dispatch({
        type: 'ADMIN_UPDATE_PRODUCT',
        payload: { id: editingId, updates: { ...form, price, stock } },
      });
      notify(`Updated "${form.name}" in global store.`, 'success');
    } else {
      dispatch({
        type: 'ADMIN_CREATE_PRODUCT',
        payload: { ...form, price, stock },
      });
      notify(`Created "${form.name}" in Kaarigar catalogue.`, 'success');
    }

    setForm(EMPTY_FORM);
    setEditingId(null);
    setError('');
  };

  const startEdit = (product) => {
    setEditingId(product.id);
    setForm({
      name: product.name,
      category: product.category,
      origin: product.origin,
      price: String(product.price),
      stock: String(product.stock),
      description: product.description,
    });
    setError('');
  };

  const handleDelete = (product) => {
    dispatch({ type: 'ADMIN_DELETE_PRODUCT', payload: product.id });
    notify(`Deleted "${product.name}" and cascaded its reviews.`, 'info');
  };

  return (
    <section className="panel-section">
      <div className="section-head">
        <div>
          <h2>Admin Catalogue Management (x-role: admin)</h2>
          <p className="muted">
            Controlled forms with validation, unique product name checks, live stock updates, and
            cascading deletes.
          </p>
        </div>
      </div>

      <div className="admin-grid">
        <form className="admin-form" onSubmit={handleSubmit}>
          <h3>{editingId ? `Edit Product #${editingId}` : 'Add New Craft'}</h3>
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
              min="1"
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
            <button type="submit" className="btn-primary">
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
                    <button className="btn-ghost btn-sm" onClick={() => startEdit(p)}>
                      Edit
                    </button>
                    <button className="btn-danger btn-sm" onClick={() => handleDelete(p)}>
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
