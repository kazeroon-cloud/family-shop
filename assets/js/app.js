/* هسته برنامه — ناوبری، پنجره‌های شناور، اعلان‌ها و راه‌اندازی اولیه */
(function (global) {
  'use strict';
  const GFM = global.GFM = global.GFM || {};
  const U = GFM.util;

  const $ = function (s) { return document.querySelector(s); };
  let currentView = 'store';
  let baseTitle = 'فروشگاه و پیام‌رسان خانوادگی';
  let hashLock = false;

  /* ═════════ ابزارهای رابط کاربری ═════════ */
  const ui = {
    modal: function (opts) {
      const root = document.getElementById('modal-root');
      const ov = document.createElement('div');
      ov.className = 'overlay';
      ov.innerHTML =
        '<div class="sheet" role="dialog" aria-modal="true">' +
        '<div class="sheet-grip"></div>' +
        (opts.title ? '<div class="sheet-head"><h3>' + U.esc(opts.title) + '</h3>' +
          '<button class="icon-btn" data-close aria-label="بستن"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg></button></div>' : '') +
        '<div class="sheet-body">' + (opts.body || '') + '</div>' +
        (opts.footer ? '<div class="sheet-foot">' + opts.footer + '</div>' : '') +
        '</div>';
      root.appendChild(ov);
      requestAnimationFrame(function () { ov.classList.add('is-open'); });

      function close() {
        ov.classList.remove('is-open');
        setTimeout(function () { ov.remove(); }, 200);
        document.removeEventListener('keydown', escH);
      }
      function escH(e) { if (e.key === 'Escape') close(); }
      ov.addEventListener('click', function (e) {
        if (e.target === ov || e.target.closest('[data-close]')) close();
      });
      document.addEventListener('keydown', escH);

      if (opts.onOpen) opts.onOpen(ov, close);
      return { el: ov, close: close };
    },

    toast: function (msg, type) {
      const root = document.getElementById('toast-root');
      const t = document.createElement('div');
      t.className = 'toast' + (type ? ' toast-' + type : '');
      t.textContent = msg;
      root.appendChild(t);
      setTimeout(function () {
        t.classList.add('toast-out');
        setTimeout(function () { t.remove(); }, 300);
      }, 2600);
    },

    copy: async function (text) {
      try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* تلاش دوم */ }
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        ta.remove();
        return ok;
      } catch (e) { return false; }
    }
  };

  /* ═════════ ناوبری ═════════ */
  function route(name) {
    if (name === 'cart') { GFM.store.openCart(); return; }
    if (name !== 'store' && name !== 'chat') name = 'store';
    if (currentView === name) return;
    currentView = name;
    document.body.dataset.view = name;
    $('#view-store').classList.toggle('hidden', name !== 'store');
    $('#view-chat').classList.toggle('hidden', name !== 'chat');
    document.querySelectorAll('[data-nav]').forEach(function (b) {
      b.classList.toggle('is-active', b.getAttribute('data-nav') === name);
    });
    if (location.hash !== '#' + name) {
      hashLock = true;
      location.hash = name;
      setTimeout(function () { hashLock = false; }, 0);
    }
    if (name === 'chat' && GFM.messenger) GFM.messenger.onChatOpened();
  }

  /* ═════════ نشان‌ها ═════════ */
  function setBadge(el, n) {
    if (!el) return;
    el.textContent = U.faNum(n);
    el.classList.toggle('hidden', !n);
  }
  function updateBadges() {
    const cartN = GFM.store ? GFM.store.cartCount() : 0;
    const chatN = GFM.messenger ? GFM.messenger.getUnread() : 0;
    setBadge(document.getElementById('badge-cart'), cartN);
    setBadge(document.getElementById('badge-cart-top'), cartN);
    setBadge(document.getElementById('badge-chat'), chatN);
    setBadge(document.getElementById('badge-chat-top'), chatN);
    document.title = (chatN ? '(' + U.faNum(chatN) + ') ' : '') + baseTitle;
  }

  /* ═════════ راه‌اندازی ═════════ */
  function init() {
    const cfg = GFM.cfg || {};
    GFM.ui = ui;

    if (cfg.storeName) {
      document.getElementById('brand-name').textContent = cfg.storeName;
      document.title = cfg.storeName + ' — فروشگاه و پیام‌رسان';
      $('#hero-title').textContent = 'به ' + cfg.storeName + ' خوش آمدید';
    }
    if (cfg.tagline) $('#hero-sub').textContent = cfg.tagline;
    baseTitle = document.title;

    document.querySelectorAll('[data-nav]').forEach(function (b) {
      b.addEventListener('click', function (e) { e.preventDefault(); route(b.getAttribute('data-nav')); });
    });

    global.addEventListener('hashchange', function () {
      if (hashLock) return;
      const h = (location.hash || '').slice(1);
      if (h === 'store' || h === 'chat') route(h);
      else if (h === 'cart') GFM.store.openCart();
    });

    GFM.store.init();
    GFM.messenger.init();
    updateBadges();

    /* شروع از مسیر آدرس */
    const start = (location.hash || '').slice(1);
    if (start === 'chat') route('chat');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  GFM.app = { route: route, updateBadges: updateBadges };
})(window);
