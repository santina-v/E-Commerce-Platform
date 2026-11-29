const db = require('../db');

const FREE_SHIPPING_THRESHOLD = Number(process.env.FREE_SHIPPING_THRESHOLD || 499);
const STANDARD_SHIPPING_FEE = Number(process.env.STANDARD_SHIPPING_FEE || 49);
const EXPRESS_SHIPPING_FEE = Number(process.env.EXPRESS_SHIPPING_FEE || 129);

/**
 * Authoritative server-side order pricing calculation.
 * Never trusts client-supplied prices, discounts, or shipping fees.
 */
function calculateOrderTotals(items, couponCode = null, deliveryOption = 'STANDARD') {
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  let discountAmount = 0;
  let appliedCoupon = null;
  let couponError = null;

  if (couponCode && String(couponCode).trim()) {
    const code = String(couponCode).trim().toUpperCase();
    const coupon = db
      .prepare('SELECT * FROM coupons WHERE code = ? AND is_active = 1')
      .get(code);

    if (!coupon) {
      couponError = 'Invalid or inactive coupon code.';
    } else if (coupon.expires_at && new Date(coupon.expires_at) < new Date()) {
      couponError = 'This coupon has expired.';
    } else if (subtotal < coupon.min_order_amount) {
      couponError = `Minimum order of ₹${coupon.min_order_amount} required for ${code}.`;
    } else {
      if (coupon.discount_type === 'percent') {
        discountAmount = Math.round((subtotal * coupon.discount_value) / 100);
        if (coupon.max_discount) {
          discountAmount = Math.min(discountAmount, coupon.max_discount);
        }
      } else {
        discountAmount = coupon.discount_value;
      }
      discountAmount = Math.min(discountAmount, subtotal);
      appliedCoupon = coupon.code;
    }
  }

  const netSubtotal = Math.max(0, subtotal - discountAmount);
  const option = String(deliveryOption || 'STANDARD').toUpperCase() === 'EXPRESS' ? 'EXPRESS' : 'STANDARD';

  let shippingFee = 0;
  if (option === 'EXPRESS') {
    shippingFee = EXPRESS_SHIPPING_FEE;
  } else {
    shippingFee = netSubtotal >= FREE_SHIPPING_THRESHOLD || netSubtotal === 0 ? 0 : STANDARD_SHIPPING_FEE;
  }

  const total = Math.max(0, netSubtotal + shippingFee);

  return {
    subtotal,
    discountAmount,
    shippingFee,
    total,
    appliedCoupon,
    couponError,
    deliveryOption: option,
    freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
  };
}

module.exports = {
  calculateOrderTotals,
  FREE_SHIPPING_THRESHOLD,
  STANDARD_SHIPPING_FEE,
  EXPRESS_SHIPPING_FEE,
};
