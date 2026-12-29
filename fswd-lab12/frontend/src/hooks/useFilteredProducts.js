import { useMemo } from 'react';
import { useStore } from '../context/StoreContext';

/**
 * Returns products fetched from GET /api/products (server-side filtering)
 * plus client-side rating/stock sort options if chosen.
 */
export function useFilteredProducts() {
  const {
    state: { products, filters },
  } = useStore();

  return useMemo(() => {
    const list = [...products];
    if (filters.sort === 'rating') list.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    if (filters.sort === 'stock') list.sort((a, b) => b.stock - a.stock);
    return list;
  }, [products, filters.sort]);
}
