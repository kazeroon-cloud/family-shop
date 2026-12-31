/* فروشگاه — کاتالوگ، سبد خرید و تسویه‌حساب
 * سفارش‌ها: روی همین دستگاه ذخیره می‌شوند، در پیام‌رسان خانواده منتشر
 * می‌شوند (اگر فروشنده آنلاین باشد) و با واتساپ/کپی برای فروشنده
 * ارسال می‌شوند. بدون هیچ سروری. */
(function (global) {
  'use strict';
  const GFM = global.GFM = global.GFM || {};
  const U = GFM.util;

  const CART_KEY = 'gfm:cart';
  const ORDERS_KEY = 'gfm:myOrders';

  const S = { cat: 'همه', q: '', cart: {} };
  let E = {};

  function lsGet(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }

  function products() { return (GFM.cfg && GFM.cfg.products) || []; }
  function byId(id) { return products().find(function (p) { return p.id === id; }); }

  /* ---------------- سبد خرید ---------------- */
  function loadCart() { S.cart = lsGet(CART_KEY, {}) || {}; }
  function saveCart() { lsSet(CART_KEY, S.cart); badges(); }
  function cartCount() {
    let n = 0;
    for (const k in S.cart) n += S.cart[k];
    return n;
  }
  function cartItems() {
    const out = [];
    for (const id in S.cart) {
      const p = byId(id);
      if (p && S.cart[id] > 0) out.push({ id: p.id, name: p.name, price: p.price, qty: S.cart[id] });
    }
    return out;
  }
  function cartTotal() { return cartItems().reduce(function (a, it) { return a + it.qty * it.price; }, 0); }

  function addToCart(id) {
    S.cart[id] = (S.cart[id] || 0) + 1;
    saveCart(); renderProducts();
  }
  function setQty(id, qty) {
    if (qty <= 0) delete S.cart[id]; else S.cart[id] = qty;
    saveCart(); renderProducts();
  }

  function badges() { if (GFM.app) GFM.app.updateBadges(); }

  /* ---------------- کاتالوگ ---------------- */
  function renderChips() {
    const cats = ['همه'];
    products().forEach(function (p) { if (cats.indexOf(p.cat) < 0) cats.push(p.cat); });
    E.chips.innerHTML = cats.map(function (c) {
      return '<button class="chip' + (S.cat === c ? ' is-active' : '') + '" data-cat="' + U.esc(c) + '">' + U.esc(c) + '</button>';
    }).join('');
  }

  function filtered() {
    const q = U.norm(S.q);
    return products().filter(function (p) {
      if (S.cat !== 'همه' && p.cat !== S.cat) return false;
      if (q && U.norm(p.name + ' ' + (p.desc || '')).indexOf(q) < 0) return false;
      return true;
    });
  }

  function renderProducts() {
    const list = filtered();
    E.grid.innerHTML = list.map(cardHTML).join('');
    document.getElementById('store-empty').classList.toggle('hidden', list.length > 0);
  }

  function cardHTML(p) {
    const qty = S.cart[p.id] || 0;
    const inCart = qty > 0 && p.stock !== false;
    const stepper =
      '<div class="stepper">' +
      '<button class="step-btn" data-step="-1" data-id="' + p.id + '" aria-label="کاهش">−</button>' +
      '<span class="step-n">' + U.faNum(qty) + '</span>' +
      '<button class="step-btn" data-step="1" data-id="' + p.id + '" aria-label="افزایش">+</button>' +
      '</div>';
    const addBtn = '<button class="add-btn" data-add="' + p.id + '" aria-label="افزودن به سبد">' +
      '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></button>';
    return (
      '<article class="pcard">' +
      '<div class="ptile" style="background:linear-gradient(135deg,' + (p.grad ? p.grad[0] : '#8a8177') + ',' + (p.grad ? p.grad[1] : '#57503f') + ')">' + U.esc(p.emoji || '🛍') + '</div>' +
      '<div class="pbody">' +
      '<h3 class="pname">' + U.esc(p.name) + '</h3>' +
      '<p class="pdesc">' + U.esc(p.desc || '') + '</p>' +
      (p.stock === false
        ? '<span class="badge-out">ناموجود</span>'
        : '<div class="prow"><span class="price">' + U.price(p.price) + '</span>' + (inCart ? stepper : addBtn) + '</div>') +
      '</div></article>'
    );
  }

  /* ---------------- سبد خرید (پنجره) ---------------- */
  function openCart() {
    const items = cartItems();
    if (!items.length) {
      GFM.ui.modal({
        title: 'سبد خرید',
        body: '<div class="cart-empty"><span class="cart-empty-ic">🛒</span><p>سبد خرید شما خالی است.</p></div>',
        footer: '<button class="btn btn-primary" data-close>مشاهده محصولات</button>',
        onOpen: function (ov, close) {
          const b = ov.querySelector('[data-close]');
          b.addEventListener('click', function () { close(); if (GFM.app) GFM.app.route('store'); });
        }
      });
      return;
    }
    const rows = items.map(function (it) {
      return (
        '<div class="crow">' +
        '<div class="crow-info"><strong>' + U.esc(it.name) + '</strong><span class="dim">' + U.price(it.price) + ' × ' + U.faNum(it.qty) + ' = ' + U.price(it.price * it.qty) + '</span></div>' +
        '<div class="stepper">' +
        '<button class="step-btn" data-cart-step="-1" data-id="' + it.id + '">−</button>' +
        '<span class="step-n">' + U.faNum(it.qty) + '</span>' +
        '<button class="step-btn" data-cart-step="1" data-id="' + it.id + '">+</button>' +
        '</div></div>'
      );
    }).join('');
    GFM.ui.modal({
      title: 'سبد خرید',
      body: rows,
      footer: '<div class="cart-total">جمع کل: <strong>' + U.price(cartTotal()) + '</strong></div>' +
              '<button class="btn btn-outline" data-close>ادامه خرید</button>' +
              '<button class="btn btn-primary" id="btn-go-checkout">تسویه‌حساب</button>',
      onOpen: function (ov, close) {
        ov.addEventListener('click', function (e) {
          const st = e.target.closest('[data-cart-step]');
          if (st) {
            const id = st.getAttribute('data-id');
            setQty(id, (S.cart[id] || 0) + parseInt(st.getAttribute('data-cart-step'), 10));
            close(); openCart();
            return;
          }
          if (e.target.closest('#btn-go-checkout')) { close(); openCheckout(); }
        });
      }
    });
  }

  /* ---------------- تسویه‌حساب ---------------- */
  function validPhone(v) {
    return /^(?:\+?98|0)?9\d{9}$/.test(String(v || '').replace(/[\s-]/g, ''));
  }

  function openCheckout() {
    const items = cartItems();
    if (!items.length) return;
    const total = cartTotal();
    GFM.ui.modal({
      title: 'تسویه‌حساب',
      body:
        '<div class="checkout-summary">' +
        items.map(function (it) { return '<div class="cs-line"><span>' + U.esc(it.name) + ' × ' + U.faNum(it.qty) + '</span><span>' + U.price(it.price * it.qty) + '</span></div>'; }).join('') +
        '<div class="cs-line cs-total"><span>جمع کل</span><strong>' + U.price(total) + '</strong></div>' +
        '</div>' +
        '<form id="checkout-form" novalidate>' +
        '<label class="field">نام و نام خانوادگی<input id="f-name" type="text" autocomplete="name" required></label>' +
        '<label class="field">شماره موبایل<input id="f-phone" type="tel" inputmode="tel" placeholder="۰۹۱۲۳۴۵۶۷۸۹" required></label>' +
        '<label class="field">نشانی <span class="opt">(اختیاری — اگر ارسال با پست لازم است)</span><textarea id="f-address" rows="2"></textarea></label>' +
        '<label class="field">توضیحات سفارش <span class="opt">(اختیاری)</span><textarea id="f-note" rows="2"></textarea></label>' +
        '</form>',
      footer: '<button class="btn btn-outline" data-close>بازگشت</button>' +
              '<button class="btn btn-primary" id="btn-submit-order">ثبت سفارش</button>',
      onOpen: function (ov, close) {
        ov.querySelector('#btn-submit-order').addEventListener('click', function () {
          const nameEl = ov.querySelector('#f-name'), phoneEl = ov.querySelector('#f-phone');
          const name = nameEl.value.trim(), phone = phoneEl.value.trim();
          let ok = true;
          if (name.length < 2) { nameEl.closest('.field').classList.add('field-bad'); ok = false; } else nameEl.closest('.field').classList.remove('field-bad');
          if (!validPhone(phone)) { phoneEl.closest('.field').classList.add('field-bad'); ok = false; } else phoneEl.closest('.field').classList.remove('field-bad');
          if (!ok) { GFM.ui.toast('لطفاً نام و شماره موبایل معتبر وارد کنید.', 'error'); return; }
          submitOrder(ov, close, {
            name: name, phone: phone,
            address: ov.querySelector('#f-address').value.trim(),
            note: ov.querySelector('#f-note').value.trim()
          });
        });
      }
    });
  }

  function submitOrder(ov, close, cust) {
    const items = cartItems();
    const order = {
      code: U.shortId(), ts: Date.now(),
      items: items, total: cartTotal(),
      name: cust.name, phone: cust.phone, address: cust.address, note: cust.note,
      seen: false
    };
    /* ذخیره روی همین دستگاه */
    const mine = lsGet(ORDERS_KEY, []);
    mine.unshift(order); if (mine.length > 100) mine.length = 100;
    lsSet(ORDERS_KEY, mine);
    /* انتشار در پیام‌رسان (اگر متصل باشد) */
    let sentToChat = false;
    if (GFM.messenger && GFM.messenger.isConnected()) {
      try { sentToChat = GFM.messenger.publishOrder(order); } catch (e) { sentToChat = false; }
    }
    /* خالی کردن سبد */
    S.cart = {}; saveCart(); renderProducts();
    close();
    openSuccess(order, sentToChat);
  }

  function openSuccess(order, sentToChat) {
    const wa = U.waLink(order, GFM.cfg);
    GFM.ui.modal({
      title: 'سفارش ثبت شد',
      body:
        '<div class="success-wrap">' +
        '<div class="big-check"><svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg></div>' +
        '<p class="success-lead">سفارش شما با موفقیت ثبت شد.</p>' +
        '<div class="order-code">کد پیگیری: <strong>' + U.esc(order.code) + '</strong></div>' +
        '<p class="dim center">' +
        (sentToChat
          ? 'کارت سفارش در پیام‌رسان خانواده هم برای فروشنده ارسال شد. '
          : 'اگر فروشنده در پیام‌رسان آنلاین باشد، سفارش همان‌جا هم برایش ارسال می‌شود. ') +
        'برای اطمینان، سفارش را با واتساپ هم برای او بفرستید و کد پیگیری را نگه دارید.' +
        '</p></div>',
      footer:
        (wa ? '<a class="btn btn-success" href="' + wa + '" target="_blank" rel="noopener">ارسال به فروشنده با واتساپ</a>' : '') +
        '<button class="btn btn-outline" id="btn-copy-order">کپی متن سفارش</button>' +
        '<button class="btn btn-primary" data-close>تمام شد</button>',
      onOpen: function (ov) {
        const cp = ov.querySelector('#btn-copy-order');
        if (cp) cp.addEventListener('click', async function () {
          const ok = await GFM.ui.copy(U.buildOrderText(order, GFM.cfg));
          GFM.ui.toast(ok ? 'متن سفارش کپی شد.' : 'کپی نشد؛ دوباره تلاش کنید.', ok ? 'success' : 'error');
        });
      }
    });
  }

  /* ---------------- راه‌اندازی ---------------- */
  function init() {
    E.grid = document.getElementById('products');
    E.chips = document.getElementById('cat-chips');
    loadCart();

    document.getElementById('search-input').addEventListener('input', function (e) {
      S.q = e.target.value; renderProducts();
    });

    document.getElementById('view-store').addEventListener('click', function (e) {
      const chip = e.target.closest('[data-cat]');
      if (chip) { S.cat = chip.getAttribute('data-cat'); renderChips(); renderProducts(); return; }
      const add = e.target.closest('[data-add]');
      if (add) { addToCart(add.getAttribute('data-add')); return; }
      const st = e.target.closest('[data-step]');
      if (st) {
        const id = st.getAttribute('data-id');
        setQty(id, (S.cart[id] || 0) + parseInt(st.getAttribute('data-step'), 10));
      }
    });

    renderChips();
    renderProducts();
    badges();
  }

  GFM.store = {
    init: init, openCart: openCart, cartCount: cartCount
  };
})(window);
