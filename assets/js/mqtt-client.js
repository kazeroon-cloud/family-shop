/* کلاینت MQTT 3.1.1 مینیمال — فقط قابلیت‌های لازم برای پیام‌رسان خانوادگی:
 * اتصال امن WSS، مشترک‌شدن، انتشار (QoS 0)، پیام‌های retained،
 * keep-alive، وصیت (LWT) برای پاک‌شدن خودکار حضور.
 * بدون هیچ وابستگی خارجی؛ از WebSocket خود مرورگر استفاده می‌کند.
 * رابط‌کاربری همان الگوی کتابخانه‌های رایج است: mqtt.connect(url, opts) →
 * client.on('connect'|'message'|'close'|'error') / .subscribe / .publish / .end
 */
(function (global) {
  'use strict';

  const TD = new TextDecoder();
  const TE = new TextEncoder();

  function encStr(s) {
    const b = TE.encode(String(s));
    const out = new Uint8Array(b.length + 2);
    out[0] = (b.length >> 8) & 0xFF;
    out[1] = b.length & 0xFF;
    out.set(b, 2);
    return out;
  }
  function varint(n) {
    const out = [];
    do {
      let b = n % 128;
      n = Math.floor(n / 128);
      if (n > 0) b |= 128;
      out.push(b);
    } while (n > 0);
    return Uint8Array.from(out);
  }
  function packet(typeFlags) {
    let len = 0;
    for (let i = 1; i < arguments.length; i++) len += arguments[i].length;
    const vi = varint(len);
    const out = new Uint8Array(1 + vi.length + len);
    out[0] = typeFlags;
    out.set(vi, 1);
    let off = 1 + vi.length;
    for (let i = 1; i < arguments.length; i++) { out.set(arguments[i], off); off += arguments[i].length; }
    return out;
  }
  function concat() {
    let n = 0;
    for (let i = 0; i < arguments.length; i++) n += arguments[i].length;
    const out = new Uint8Array(n);
    let o = 0;
    for (let i = 0; i < arguments.length; i++) { out.set(arguments[i], o); o += arguments[i].length; }
    return out;
  }
  const DISCONNECT = Uint8Array.from([0xE0, 0x00]);
  const PINGREQ = Uint8Array.from([0xC0, 0x00]);

  function connect(url, opts) {
    opts = opts || {};
    const ev = {};
    const on = function (k, h) { (ev[k] = ev[k] || []).push(h); };
    const emit = function (k) {
      const args = Array.prototype.slice.call(arguments, 1);
      (ev[k] || []).forEach(function (h) { try { h.apply(null, args); } catch (e) { /* noop */ } });
    };

    let ws = null;
    let rxBuf = new Uint8Array(0);
    let connected = false;
    let closing = false;
    let errored = false;
    let lastRx = 0;
    let pingTimer = 0;
    let connTimer = 0;
    let pid = 0;
    const queue = [];
    const self = {
      on: on,
      connected: false,
      subscribe: function (topics, cb) {
        const list = Array.isArray(topics) ? topics : [topics];
        pid = (pid % 65535) + 1;
        const parts = [Uint8Array.from([pid >> 8, pid & 0xFF])];
        list.forEach(function (t) { parts.push(encStr(t)); parts.push(Uint8Array.of(0)); });
        sendOrQueue(packet.apply(null, [0x82].concat(parts)));
        cb && cb();
      },
      publish: function (topic, payload, o, cb) {
        const data = typeof payload === 'string' ? TE.encode(payload) : new Uint8Array(payload);
        const flags = 0x30 | ((o && o.retain) ? 0x01 : 0);
        sendOrQueue(packet(flags, encStr(topic), data));
        cb && cb();
      },
      end: function () {
        closing = true;
        connected = false;
        self.connected = false;
        clearInterval(pingTimer);
        clearTimeout(connTimer);
        try { if (ws && ws.readyState === 1) ws.send(DISCONNECT); } catch (e) { /* noop */ }
        try { if (ws) ws.close(); } catch (e) { /* noop */ }
      }
    };
    start();
    return self;

    /* ── داخلی ── */
    function sendOrQueue(p) {
      if (ws && ws.readyState === 1 && connected) { try { ws.send(p); return; } catch (e) { /* زیر می‌رود به صف */ } }
      queue.push(p);
    }
    function buildConnect() {
      const keep = opts.keepalive || 30;
      const flags = (opts.will ? 0x04 | 0x20 : 0) | 0x02;   /* will(qos0,retain) + clean session */
      const vh = concat(
        encStr('MQTT'),
        Uint8Array.from([4, flags, (keep >> 8) & 0xFF, keep & 0xFF])
      );
      const payloadParts = [encStr(opts.clientId || ('m' + Math.random().toString(16).slice(2, 10)))];
      if (opts.will) { payloadParts.push(encStr(opts.will.topic)); payloadParts.push(encStr(opts.will.payload || '')); }
      return packet(0x10, vh, concat.apply(null, payloadParts));
    }
    function start() {
      clearTimeout(connTimer);
      connTimer = setTimeout(function () {
        if (!connected) fail('timeout');
      }, opts.connectTimeout || 12000);
      try {
        ws = new WebSocket(url, 'mqtt');
      } catch (e) { fail(e && e.message ? e.message : 'WebSocket error'); return; }
      ws.binaryType = 'arraybuffer';
      ws.onopen = function () { try { ws.send(buildConnect()); } catch (e) { fail('send failed'); } };
      ws.onmessage = function (m) { lastRx = Date.now(); rx(new Uint8Array(m.data)); };
      ws.onclose = function () {
        clearInterval(pingTimer);
        clearTimeout(connTimer);
        const was = connected;
        connected = false;
        self.connected = false;
        if (!closing) emit('close');
        if (!was && !errored && !closing) { errored = true; emit('error', new Error('connection failed')); }
      };
      ws.onerror = function () { /* onclose همیشه دنبالش می‌آید */ };
    }
    function fail(msg) {
      if (errored) return;
      errored = true;
      clearTimeout(connTimer);
      try { if (ws) ws.close(); } catch (e) { /* noop */ }
      emit('error', new Error(msg));
    }
    function startPings() {
      clearInterval(pingTimer);
      const keep = (opts.keepalive || 30) * 1000;
      pingTimer = setInterval(function () {
        if (!connected) return;
        if (Date.now() - lastRx > keep * 1.6) { try { ws.close(); } catch (e) { /* noop */ } return; }
        try { ws.send(PINGREQ); } catch (e) { /* noop */ }
      }, Math.max(5000, keep - 2000));
    }
    function rx(bytes) {
      rxBuf = concat(rxBuf, bytes);
      for (;;) {
        if (rxBuf.length < 2) return;
        let mult = 1, rl = 0, i = 1, byte;
        do {
          if (i >= rxBuf.length) return;
          byte = rxBuf[i++];
          rl += (byte & 127) * mult;
          mult *= 128;
        } while (byte & 128);
        const total = i + rl;
        if (rxBuf.length < total) return;
        const h = rxBuf[0];
        const body = rxBuf.subarray(i, total);
        rxBuf = rxBuf.subarray(total);
        handle(h, body);
      }
    }
    function handle(h, body) {
      const type = h >> 4;
      const flags = h & 15;
      if (type === 2) {                       /* CONNACK */
        if (body.length >= 2 && body[1] === 0) {
          connected = true;
          self.connected = true;
          lastRx = Date.now();
          while (queue.length) {
            const p = queue.shift();
            try { ws.send(p); } catch (e) { /* noop */ }
          }
          startPings();
          emit('connect');
        } else {
          fail('CONNACK ' + (body.length > 1 ? body[1] : '?'));
        }
      } else if (type === 3) {                /* PUBLISH (از سرور) */
        const qos = (flags >> 1) & 3;
        const tlen = (body[0] << 8) | body[1];
        const topic = TD.decode(body.subarray(2, 2 + tlen));
        const off = 2 + tlen + (qos > 0 ? 2 : 0);
        emit('message', topic, body.subarray(off));
      }
      /* SUBACK(9) و PINGRESP(13): نیازی به پردازش ندارند */
    }
  }

  global.mqtt = { connect: connect };
})(typeof window !== 'undefined' ? window : globalThis);
