/* رمزنگاری پیام‌ها — AES-GCM 256 با کلید مشتق‌شده از «رمز خانواده»
 * نام اتاق (topic) نیز از رمز خانواده ساخته می‌شود تا خانواده‌های مختلف
 * همدیگر را نبینند و کسی بدون رمز نتواند اتاق را پیدا کند.
 * بدون وابستگی خارجی؛ فقط WebCrypto مرورگر. */
(function (global) {
  'use strict';
  const GFM = global.GFM = global.GFM || {};

  let subtle = null;
  try {
    if (global.crypto && global.crypto.subtle) subtle = global.crypto.subtle;
  } catch (e) { /* noop */ }
  if (!subtle && typeof require === 'function') {
    try { subtle = require('crypto').webcrypto.subtle; } catch (e) { /* noop */ }
  }
  if (!subtle && globalThis.crypto && globalThis.crypto.subtle) {
    subtle = globalThis.crypto.subtle;
  }

  const enc = new TextEncoder();
  const dec = new TextDecoder();

  function rand(len) {
    const b = new Uint8Array(len);
    (global.crypto || globalThis.crypto).getRandomValues(b);
    return b;
  }

  async function sha256hex(str) {
    const buf = await subtle.digest('SHA-256', enc.encode(str));
    return Array.from(new Uint8Array(buf)).map(function (x) { return x.toString(16).padStart(2, '0'); }).join('');
  }

  /* نام اتاق گفت‌وگو از رمز خانواده (۲۰ هگز = ۸۰ بیت؛ بدون رمز قابل حدس نیست) */
  async function topicFor(pass) {
    const h = await sha256hex('gfm-topic-v1:' + pass);
    return 'gfm/' + h.slice(0, 20);
  }

  /* کلید AES از رمز خانواده (PBKDF2 با ۱۵۰٬۰۰۰ تکرار) */
  async function deriveKey(pass) {
    const saltHex = await sha256hex('gfm-salt-v1:' + pass);
    const km = await subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
    return subtle.deriveKey(
      { name: 'PBKDF2', salt: enc.encode(saltHex), iterations: 150000, hash: 'SHA-256' },
      km,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  function b64(buf) {
    const b = new Uint8Array(buf);
    let s = '';
    for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
    return btoa(s);
  }
  function unb64(s) {
    const bin = atob(s);
    const b = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
    return b;
  }

  /* خروجی: "iv-base64 . ciphertext-base64" */
  async function encryptJSON(key, obj) {
    const iv = rand(12);
    const ct = await subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, enc.encode(JSON.stringify(obj)));
    return b64(iv) + '.' + b64(ct);
  }

  async function decryptJSON(key, payload) {
    if (payload && payload.constructor === Uint8Array) payload = new TextDecoder().decode(payload);
    const parts = String(payload || '').split('.');
    if (parts.length !== 2) throw new Error('bad payload');
    const pt = await subtle.decrypt({ name: 'AES-GCM', iv: unb64(parts[0]) }, key, unb64(parts[1]));
    return JSON.parse(dec.decode(pt));
  }

  GFM.crypto = { topicFor: topicFor, deriveKey: deriveKey, encryptJSON: encryptJSON, decryptJSON: decryptJSON, sha256hex: sha256hex };

  if (typeof module !== 'undefined' && module.exports) module.exports = GFM.crypto;
})(typeof window !== 'undefined' ? window : globalThis);
