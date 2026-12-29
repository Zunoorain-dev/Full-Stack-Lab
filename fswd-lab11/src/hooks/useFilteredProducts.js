import { useMemo } from 'react';
import { useStore } from '../context/StoreContext';

/**
 * Custom hook demonstrating memoized derived state from global products,
 * reviews, and controlled filter controls.
 */
export function useFilteredProducts() {
  const {
    state: { products, reviews, filters },
  } = useStore();

  return useMemo(() => {
    // Group ratings in a single pass (mirrors Lab 10 SQL AVG/COUNT GROUP BY)
    const ratingMap = new Map();
    for (const r of reviews) {
      const bucket = ratingMap.get(r.productId) || { sum: 0, count: 0 };
      bucket.sum += r.rating;
      bucket.count += 1;
      ratingMap.set(r.productId, bucket);
    }

    const enriched = products.map((p) => {
      const stats = ratingMap.get(p.id);
      return {
        ...p,
        rating: stats ? Number((stats.sum / stats.count).toFixed(1)) : 0,
        reviewCount: stats ? stats.count : 0,
      };
    });

    const query = filters.q.trim().toLowerCase();

    const filtered = enriched.filter((p) => {
      if (filters.category !== 'All' && p.category !== filters.category) return false;
      if (filters.inStockOnly && p.stock <= 0) return false;
      if (p.price > filters.maxPrice) return false;
      if (query) {
        const haystack = `${p.name} ${p.origin} ${p.category} ${p.description}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });

    const sorted = [...filtered];
    if (filters.sort === 'price') sorted.sort((a, b) => a.price - b.price);
    if (filters.sort === '-price') sorted.sort((a, b) => b.price - a.price);
    if (filters.sort === 'rating') sorted.sort((a, b) => b.rating - a.rating);
    if (filters.sort === 'stock') sorted.sort((a, b) => b.stock - a.stock);

    return sorted;
  }, [products, reviews, filters]);
}
