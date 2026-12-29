// Same rules as the Lab 3 Kaarigar cart page:
//   delivery Rs 250, free when the subtotal is Rs 5,000 or more; max 10 of one item.

export const SHIPPING_FEE = 250;
export const FREE_SHIPPING_FROM = 5000;
export const MAX_QTY_PER_ITEM = 10;

export function cartTotals(lines) {
  const subtotal = lines.reduce((sum, line) => sum + line.unitPrice * line.qty, 0);
  const shippingFee = subtotal === 0 || subtotal >= FREE_SHIPPING_FROM ? 0 : SHIPPING_FEE;
  return {
    items: lines.reduce((n, line) => n + line.qty, 0),
    subtotal,
    shippingFee,
    total: subtotal + shippingFee,
    freeShippingRemaining: subtotal > 0 ? Math.max(FREE_SHIPPING_FROM - subtotal, 0) : FREE_SHIPPING_FROM
  };
}
