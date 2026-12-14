/* Feminine Essence — shared catalog logic (site + admin) */
(function (root) {
  'use strict';

  // Today's date in Riyadh as YYYY-MM-DD, so sale/coupon end dates match local time.
  function today() {
    try {
      return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    } catch (e) {
      return new Date().toISOString().slice(0, 10);
    }
  }

  // accepts Arabic-Indic digits (١٢٠) and Arabic decimal separators too
  const num = (v) => {
    const s = String(v == null ? '' : v).replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 1632).replace(/[۰-۹]/g, (d) => d.charCodeAt(0) - 1776).replace(/[٫,]/g, '.').trim();
    const n = Number(s);
    return Number.isFinite(n) ? n : 0;
  };

  function onSale(p, d = today()) {
    const s = num(p.sale);
    return s > 0 && s < num(p.price) && (!p.saleEnds || d <= p.saleEnds);
  }
  const priceOf = (p, d) => (onSale(p, d) ? num(p.sale) : num(p.price));
  const pctOff = (p) => Math.round((1 - num(p.sale) / num(p.price)) * 100);

  function daysLeft(dateStr, d = today()) {
    if (!dateStr) return null;
    return Math.round((Date.parse(dateStr + 'T00:00:00Z') - Date.parse(d + 'T00:00:00Z')) / 864e5);
  }

  /* Coupon check.
     lines: [{ id, category, price }]   subtotal: before discount
     returns { ok, discount, error, coupon } */
  function applyCoupon(catalog, code, lines, d = today()) {
    code = String(code || '').trim().toUpperCase();
    if (!code) return { ok: false, discount: 0, error: '' };
    const c = (catalog.coupons || []).find((x) => String(x.code).toUpperCase() === code);
    if (!c || c.active === false) return { ok: false, discount: 0, error: 'الكود غير صحيح' };
    if (c.starts && d < c.starts) return { ok: false, discount: 0, error: 'الكود غير صحيح', coupon: c };
    if (c.expires && d > c.expires) return { ok: false, discount: 0, error: 'انتهت صلاحية هذا الكود', coupon: c };
    const subtotal = lines.reduce((s, l) => s + num(l.price), 0);
    if (num(c.minOrder) > 0 && subtotal < num(c.minOrder)) {
      return { ok: false, discount: 0, error: `الكود يحتاج طلب بقيمة ${num(c.minOrder)} ريال أو أكثر`, coupon: c };
    }
    const cats = Array.isArray(c.categories) ? c.categories : [];
    const eligible = cats.length ? lines.filter((l) => cats.includes(l.category)) : lines;
    const base = eligible.reduce((s, l) => s + num(l.price), 0);
    if (!base) return { ok: false, discount: 0, error: 'الكود لا يشمل الخدمات المختارة', coupon: c };
    let discount = c.type === 'fixed' ? num(c.value) : base * num(c.value) / 100;
    discount = Math.min(base, Math.round(discount));
    return { ok: discount > 0, discount, error: discount > 0 ? '' : 'الكود غير صحيح', coupon: c };
  }

  const couponLabel = (c) => (c.type === 'fixed' ? `خصم ${num(c.value)} ريال` : `خصم ${num(c.value)}%`);

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  /* Delivery zones: fee 0 = free, a number = fixed fee, null = decided per location */
  const zoneOf = (catalog, district) => ((catalog && catalog.zones) || []).find((z) => (z.areas || []).includes(district)) || null;
  const zoneFee = (z) => (!z || z.fee === null || z.fee === undefined || z.fee === '' ? null : num(z.fee));

  root.FECore = { today, onSale, priceOf, pctOff, daysLeft, applyCoupon, couponLabel, esc, num, zoneOf, zoneFee };
})(typeof window !== 'undefined' ? window : globalThis);
