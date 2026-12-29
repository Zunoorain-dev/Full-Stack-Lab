import { CATEGORIES } from '../data/seedData';

/**
 * Controlled filter bar receiving lifted state & callbacks via props.
 */
export function FilterBar({ filters, onChange, onReset, resultCount }) {
  return (
    <section className="filter-bar" aria-label="Catalogue filters">
      <div className="filter-top">
        <input
          type="search"
          className="search-input"
          placeholder="Search crafts by name, city (e.g. Multan), or material..."
          value={filters.q}
          onChange={(e) => onChange({ q: e.target.value })}
        />

        <select
          aria-label="Sort products"
          className="select-input"
          value={filters.sort}
          onChange={(e) => onChange({ sort: e.target.value })}
        >
          <option value="featured">Sort: Featured</option>
          <option value="price">Price: Low to High</option>
          <option value="-price">Price: High to Low</option>
          <option value="rating">Top Rated</option>
          <option value="stock">Highest Stock</option>
        </select>

        <label className="price-range">
          <span>Max: Rs. {filters.maxPrice.toLocaleString()}</span>
          <input
            type="range"
            min="1500"
            max="10000"
            step="500"
            value={filters.maxPrice}
            onChange={(e) => onChange({ maxPrice: Number(e.target.value) })}
          />
        </label>

        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={filters.inStockOnly}
            onChange={(e) => onChange({ inStockOnly: e.target.checked })}
          />
          In stock only
        </label>
      </div>

      <div className="filter-bottom">
        <div className="category-chips" role="group" aria-label="Categories">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              className={`chip ${filters.category === cat ? 'active' : ''}`}
              onClick={() => onChange({ category: cat })}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="filter-meta">
          <span>Showing {resultCount} product{resultCount === 1 ? '' : 's'}</span>
          <button className="link-btn" onClick={onReset}>
            Clear filters
          </button>
        </div>
      </div>
    </section>
  );
}
