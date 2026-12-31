/* توابع مشترک و کمکی (خالص — بدون دسترسی مستقیم به DOM) */
(function (global) {
  'use strict';
  const GFM = global.GFM = global.GFM || {};

  const FA = new Intl.NumberFormat('fa-IR');
  const FA_DIGITS = new Intl.NumberFormat('fa-IR', { useGrouping: false });

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* عدد فارسی بدون جداکننده (برای بِج‌ها) */
  function faNum(n) { return FA_DIGITS.format(n || 0); }

  /* قیمت با جداکننده هزارگان + «تومان» */
  function price(n) { return FA.format(n || 0) + ' تومان'; }

  /* یکسان‌سازی نویسه‌های عربی/فارسی برای جست‌وجو */
  function norm(s) {
    return String(s == null ? '' : s).toLowerCase()
      .replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/ة/g, 'ه')
      .replace(/[أإآ]/g, 'ا').replace(/ﻻ/g, 'لا')
      .replace(/\u200c/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function shortId() {
    return Math.random().toString(36).slice(2, 6).toUpperCase();
  }

  function initials(nick) {
    const s = String(nick || '').trim();
    return s ? Array.from(s)[0].toUpperCase() : '؟';
  }

  function colorFor(name) {
    let h = 0;
    const s = String(name || '');
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.codePointAt(i)) % 360;
    return 'hsl(' + h + ' 52% 42%)';
  }

  function timeFa(ts) {
    try { return new Date(ts).toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }); }
    catch (e) { return ''; }
  }

  function dateFa(ts) {
    try { return new Date(ts).toLocaleDateString('fa-IR', { weekday: 'long', day: 'numeric', month: 'long' }); }
    catch (e) { return ''; }
  }

  /* ساخت متن متنی سفارش (برای واتساپ/کپی) */
  function buildOrderText(order, cfg) {
    const lines = [];
    lines.push('🛍 سفارش جدید از ' + (cfg && cfg.storeName ? cfg.storeName : 'فروشگاه'));
    lines.push('کد سفارش: ' + order.code);
    lines.push('----------');
    (order.items || []).forEach(function (it) {
      lines.push('• ' + it.name + ' × ' + FA.format(it.qty) + ' = ' + FA.format(it.qty * it.price) + ' تومان');
    });
    lines.push('----------');
    lines.push('جمع کل: ' + FA.format(order.total) + ' تومان');
    lines.push('نام: ' + order.name);
    lines.push('موبایل: ' + order.phone);
    if (order.address) lines.push('نشانی: ' + order.address);
    if (order.note) lines.push('توضیح: ' + order.note);
    try { lines.push('تاریخ: ' + new Date(order.ts).toLocaleString('fa-IR')); } catch (e) { /* noop */ }
    return lines.join('\n');
  }

  /* لینک واتساپ برای ارسال متن سفارش */
  function waLink(order, cfg) {
    const num = String((cfg && cfg.orderWhatsApp) || '').replace(/[^0-9]/g, '');
    if (!num) return '';
    return 'https://wa.me/' + num + '?text=' + encodeURIComponent(buildOrderText(order, cfg));
  }

  GFM.util = {
    esc: esc, faNum: faNum, price: price, norm: norm, shortId: shortId,
    initials: initials, colorFor: colorFor, timeFa: timeFa, dateFa: dateFa,
    buildOrderText: buildOrderText, waLink: waLink, FA: FA
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = GFM.util;
})(typeof window !== 'undefined' ? window : globalThis);
