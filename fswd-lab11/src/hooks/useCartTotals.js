import { useMemo } from 'react';
import { useStore } from '../context/StoreContext';
import { FLAT_SHIPPING_FEE, FREE_SHIPPING_THRESHOLD } from '../data/seedData';

/**
 * Custom hook computing per-customer cart lines and totals
 * (Free shipping >= Rs. 5,000, otherwise Rs. 250 — matching Lab 10 rules).
 */
export function useCartTotals() {
  const {
    state: { carts, products, session },
  } = useStore();

  return useMemo(() => {
    const rawLines = carts[session.customerId] || [];
    const lines = rawLines
      .map((line) => {
        const product = products.find((p) => p.id === line.productId);
        if (!product) return null;
        return {
          ...line,
          product,
          lineTotal: product.price * line.qty,
        };
      })
      .filter(Boolean);

    const itemCount = lines.reduce((sum, l) => sum + l.qty, 0);
    const subtotal = lines.reduce((sum, l) => sum + l.lineTotal, 0);
    const shippingFee =
      itemCount === 0 ? 0 : subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : FLAT_SHIPPING_FEE;
    const freeShippingRemaining = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);
    const total = subtotal + shippingFee;

    return {
      lines,
      itemCount,
      subtotal,
      shippingFee,
      freeShippingRemaining,
      total,
    };
  }, [carts, products, session.customerId]);
}
