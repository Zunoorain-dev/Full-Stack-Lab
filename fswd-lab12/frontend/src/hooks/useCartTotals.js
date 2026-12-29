import { useMemo } from 'react';
import { useStore } from '../context/StoreContext';

/**
 * Normalizes the live backend /api/cart payload for CartDrawer & Navbar.
 */
export function useCartTotals() {
  const {
    state: { cart },
  } = useStore();

  return useMemo(() => {
    const lines = (cart?.lines || []).map((line) => ({
      productId: line.productId,
      name: line.name,
      unitPrice: line.unitPrice,
      qty: line.qty,
      lineTotal: line.lineTotal,
      available: line.available ?? 10,
    }));

    return {
      lines,
      itemCount: cart?.items ?? 0,
      subtotal: cart?.subtotal ?? 0,
      shippingFee: cart?.shippingFee ?? 0,
      freeShippingRemaining: cart?.freeDeliveryIn ?? 5000,
      total: cart?.total ?? 0,
    };
  }, [cart]);
}
