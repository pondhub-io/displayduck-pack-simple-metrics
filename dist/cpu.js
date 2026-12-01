const ee = () => typeof crypto < "u" && typeof crypto.randomUUID == "function" ? crypto.randomUUID() : `req-${Date.now()}-${Math.random().toString(36).slice(2)}`;
class te {
  pending = /* @__PURE__ */ new Map();
  subscribers = /* @__PURE__ */ new Map();
  constructor() {
    self.addEventListener("message", this.handleMessage);
  }
  call(t, e) {
    const s = ee(), n = { kind: "request", id: s, method: t, params: e };
    return new Promise((c, l) => {
      this.pending.set(s, { resolve: c, reject: l }), self.postMessage(n);
    });
  }
  emit(t, e) {
    const s = { kind: "event", method: t, params: e };
    self.postMessage(s);
  }
  subscribe(t, e) {
    let s = this.subscribers.get(t);
    return s || (s = /* @__PURE__ */ new Set(), this.subscribers.set(t, s)), s.add(e), () => {
      s?.delete(e);
    };
  }
  handleMessage = (t) => {
    const e = t.data;
    if (!(!e || typeof e != "object")) {
      if (e.kind === "response") {
        this.handleResponse(e);
        return;
      }
      e.kind === "push" && this.handlePush(e);
    }
  };
  handleResponse(t) {
    const e = this.pending.get(t.id);
    e && (this.pending.delete(t.id), t.ok ? e.resolve(t.result) : e.reject(new Error(t.error ?? "RPC call failed.")));
  }
  handlePush(t) {
    const e = this.subscribers.get(t.channel);
    if (e?.size)
      for (const s of [...e])
        s(t.payload);
  }
}
let S = null;
const se = () => (S || (S = new te()), S), z = /* @__PURE__ */ new Map(), re = (i) => String(i ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;"), ie = (i) => {
  const t = z.get(i);
  if (t)
    return t;
  const e = i.replace(/\bthis\b/g, "__item"), s = new Function("scope", `with (scope) { return (${e}); }`);
  return z.set(i, s), s;
}, A = (i, t) => {
  try {
    return ie(i)(t);
  } catch {
    return "";
  }
}, P = (i, t = 0, e) => {
  const s = [];
  let n = t;
  for (; n < i.length; ) {
    const c = i.indexOf("{{", n);
    if (c === -1)
      return s.push({ type: "text", value: i.slice(n) }), { nodes: s, index: i.length };
    c > n && s.push({ type: "text", value: i.slice(n, c) });
    const l = i.indexOf("}}", c + 2);
    if (l === -1)
      return s.push({ type: "text", value: i.slice(c) }), { nodes: s, index: i.length };
    const u = i.slice(c + 2, l).trim();
    if (n = l + 2, u === "/if" || u === "/each") {
      if (e === u)
        return { nodes: s, index: n };
      s.push({ type: "text", value: `{{${u}}}` });
      continue;
    }
    if (u.startsWith("#if ")) {
      const h = P(i, n, "/if");
      s.push({
        type: "if",
        condition: u.slice(4).trim(),
        children: h.nodes
      }), n = h.index;
      continue;
    }
    if (u.startsWith("#each ")) {
      const h = P(i, n, "/each");
      s.push({
        type: "each",
        source: u.slice(6).trim(),
        children: h.nodes
      }), n = h.index;
      continue;
    }
    s.push({ type: "expr", value: u });
  }
  return { nodes: s, index: n };
}, I = (i, t) => {
  let e = "";
  for (const s of i) {
    if (s.type === "text") {
      e += s.value;
      continue;
    }
    if (s.type === "expr") {
      e += re(A(s.value, t));
      continue;
    }
    if (s.type === "if") {
      A(s.condition, t) && (e += I(s.children, t));
      continue;
    }
    const n = A(s.source, t);
    if (Array.isArray(n))
      for (const c of n) {
        const l = Object.create(t);
        l.__item = c, e += I(s.children, l);
      }
  }
  return e;
}, ne = (i) => {
  const t = P(i).nodes;
  return (e) => I(t, e);
}, oe = (i) => {
  if (typeof i != "function")
    return !1;
  const t = i;
  return t._isSignal === !0 && typeof t.set == "function" && typeof t.subscribe == "function";
}, v = (i) => {
  let t = i;
  const e = /* @__PURE__ */ new Set(), s = (() => t);
  return s._isSignal = !0, s.set = (n) => {
    if (!Object.is(t, n)) {
      t = n;
      for (const c of e)
        c(t);
    }
  }, s.update = (n) => {
    s.set(n(t));
  }, s.subscribe = (n) => (e.add(n), () => e.delete(n)), s;
}, ae = /* @__PURE__ */ new Set([
  // Worker/message-channel plumbing the RPC layer itself needs.
  "self",
  "postMessage",
  "addEventListener",
  "removeEventListener",
  "dispatchEvent",
  "onmessage",
  "onmessageerror",
  "onerror",
  "onunhandledrejection",
  "onrejectionhandled",
  "name",
  "close",
  // Timers / scheduling.
  "setTimeout",
  "clearTimeout",
  "setInterval",
  "clearInterval",
  "queueMicrotask",
  // Pure computation / encoding -- no network, no storage, no cross-context reach.
  "crypto",
  "Crypto",
  "CryptoKey",
  "SubtleCrypto",
  "TextEncoder",
  "TextDecoder",
  "structuredClone",
  "atob",
  "btoa",
  "URL",
  "URLSearchParams",
  "AbortController",
  "AbortSignal",
  // Pure string -> detached-tree parsing, no network/storage/rendering side
  // effects (parsed <script> tags are inert) -- safe to keep in a worker.
  "DOMParser",
  "XMLSerializer",
  "console",
  "performance",
  "Performance",
  "PerformanceEntry",
  "PerformanceMark",
  "PerformanceMeasure",
  // Standard ECMAScript built-ins.
  "Object",
  "Array",
  "Function",
  "Boolean",
  "Symbol",
  "Error",
  "EvalError",
  "RangeError",
  "ReferenceError",
  "SyntaxError",
  "TypeError",
  "URIError",
  "AggregateError",
  "Number",
  "BigInt",
  "Math",
  "Date",
  "String",
  "RegExp",
  "JSON",
  "Promise",
  "Proxy",
  "Reflect",
  "Map",
  "Set",
  "WeakMap",
  "WeakSet",
  "WeakRef",
  "FinalizationRegistry",
  "ArrayBuffer",
  "SharedArrayBuffer",
  "DataView",
  "Int8Array",
  "Uint8Array",
  "Uint8ClampedArray",
  "Int16Array",
  "Uint16Array",
  "Int32Array",
  "Uint32Array",
  "Float32Array",
  "Float64Array",
  "BigInt64Array",
  "BigUint64Array",
  "globalThis",
  "undefined",
  "NaN",
  "Infinity",
  "parseInt",
  "parseFloat",
  "isNaN",
  "isFinite",
  "encodeURIComponent",
  "decodeURIComponent",
  "encodeURI",
  "decodeURI"
]), ce = () => {
  const i = self;
  for (const t of Object.getOwnPropertyNames(i))
    if (!ae.has(t))
      try {
        delete i[t];
      } catch {
      }
};
ce();
const le = (i, t) => {
  const e = [];
  for (const s of Object.keys(i)) {
    const n = i[s];
    oe(n) && e.push(n.subscribe(() => t()));
  }
  return () => {
    for (const s of e)
      s();
  };
}, ue = (i, t) => new Proxy(
  { payload: t },
  {
    get(e, s) {
      if (typeof s != "string")
        return;
      if (s in e)
        return e[s];
      const n = i[s];
      return typeof n == "function" ? n.bind(i) : n;
    },
    has(e, s) {
      return typeof s != "string" ? !1 : s in e || s in i;
    }
  }
), D = "{{ASSETS}}", de = /\{\{pack-install-path\}\}\/([^"')\s]+)/g, F = (i, t) => {
  const e = t.trim().replace(/^\.\/+/, "").replace(/^\/+/, "");
  return !i || !e ? t : `${i.replace(/\/+$/, "")}/${e}`;
}, N = (i, t) => {
  if (!t)
    return i;
  let e = i;
  return e.includes(D) && (e = e.replaceAll(D, t)), e.replace(de, (s, n) => F(t, n));
};
class ge {
  constructor(t, e) {
    this.rpc = t, this.selector = e;
  }
  setText(t) {
    this.rpc.emit("dom.setText", { selector: this.selector, text: t });
  }
  setAttribute(t, e) {
    this.rpc.emit("dom.setAttribute", { selector: this.selector, name: t, value: e });
  }
  removeAttribute(t) {
    this.rpc.emit("dom.removeAttribute", { selector: this.selector, name: t });
  }
  setStyle(t, e) {
    this.rpc.emit("dom.setStyle", { selector: this.selector, property: t, value: e });
  }
  addClass(...t) {
    this.rpc.emit("dom.addClass", { selector: this.selector, names: t });
  }
  removeClass(...t) {
    this.rpc.emit("dom.removeClass", { selector: this.selector, names: t });
  }
  toggleClass(t, e) {
    this.rpc.emit("dom.toggleClass", { selector: this.selector, name: t, on: e });
  }
  async getRect() {
    return this.rpc.call("dom.getRect", { selector: this.selector });
  }
}
let he = class {
  dom;
  assets;
  network;
  media;
  audio;
  metrics;
  storage;
  permissions;
  app;
  _getConfig;
  _getPayload;
  _onRegister;
  _onResizeRegister;
  get config() {
    return this._getConfig();
  }
  /** The full payload the host mounted this widget with (id, name,
   * directory, configuredWidgetId, config) -- most packs only need
   * `config`, but this is available for cases that need the widget's own
   * identity, e.g. distinguishing which manifest entry a shared bundle is
   * running as. */
  get payload() {
    return this._getPayload();
  }
  on(t, e, s) {
    return this._onRegister(t, e, s);
  }
  /** Pushed by the host's real ResizeObserver on the mount element -- a
   * worker can't do a synchronous getBoundingClientRect() read cheaply
   * (every read would be a round-trip), so this is push, not pull. */
  onResize(t) {
    return this._onResizeRegister(t);
  }
  /** Internal: called once by createWidgetClass() right after construction. */
  _attach(t) {
    this.dom = t.dom, this.assets = t.assets, this.network = t.network, this.media = t.media, this.audio = t.audio, this.metrics = t.metrics, this.storage = t.storage, this.permissions = t.permissions, this.app = t.app, this._getConfig = t.getConfig, this._getPayload = t.getPayload, this._onRegister = t.onRegister, this._onResizeRegister = t.onResizeRegister;
  }
};
const fe = (i, t) => {
  const e = se();
  let s = null, n = {}, c = {}, l = "", u = [], h = [], p = !1, y = !1, C = () => {
  };
  const w = /* @__PURE__ */ new Map();
  let _ = null;
  const O = (r, o, a) => {
    let d = w.get(r);
    d || (d = /* @__PURE__ */ new Map(), w.set(r, d));
    let g = d.get(o);
    return g || (g = /* @__PURE__ */ new Set(), d.set(o, g), e.emit("on.register", { eventName: r, selector: o })), g.add(a), _ ??= e.subscribe("dom-event", (R) => {
      const f = R, b = w.get(f.eventName)?.get(f.selector);
      if (b)
        for (const Z of [...b])
          Z(f);
    }), () => {
      g?.delete(a);
    };
  }, M = /* @__PURE__ */ new Set();
  let T = null;
  const q = (r) => (M.add(r), T ??= e.subscribe("resize", (o) => {
    const a = o;
    for (const d of [...M])
      d(a);
  }), () => {
    M.delete(r);
  }), H = {
    fetch: (r) => e.call("network.fetch", { url: r }),
    fetchAsDataUrl: (r) => e.call("network.fetchAsDataUrl", { url: r }),
    checkIframeEmbeddable: (r) => e.call("app.checkIframeEmbeddable", { url: r }),
    request: (r, o) => e.call("network.request", {
      url: r,
      method: o?.method ?? "GET",
      headers: o?.headers,
      body: o?.body
    })
  }, $ = {
    get: (r) => e.call("storage.get", { key: r }),
    set: (r, o) => e.call("storage.set", { key: r, value: o }),
    remove: (r) => e.call("storage.remove", { key: r })
  }, x = /* @__PURE__ */ new Map();
  let V = null;
  const j = {
    playHls: (r) => e.call("media.playHls", { url: r }),
    stop: () => e.call("media.stop"),
    setVolume: (r) => e.call("media.setVolume", { volume: r }),
    setMuted: (r) => e.call("media.setMuted", { muted: r }),
    on: (r, o) => {
      let a = x.get(r);
      return a || (a = /* @__PURE__ */ new Set(), x.set(r, a)), a.add(o), V ??= e.subscribe("media-event", (d) => {
        const { eventName: g, detail: R } = d, f = x.get(g);
        if (f)
          for (const b of [...f])
            b(R);
      }), () => {
        a?.delete(o);
      };
    }
  }, B = {
    listDevices: (r) => e.call("audio.listDevices", { vendor: r }),
    setVolume: (r, o, a) => e.call("audio.setVolume", { vendor: r, deviceId: o, volumePercent: a }),
    setMuted: (r, o, a) => e.call("audio.setMuted", { vendor: r, deviceId: o, muted: a })
  };
  let U = null, m = null;
  const G = {
    subscribe: (r, o) => (m = o, U ??= e.subscribe("metrics-update", (a) => {
      m?.(a);
    }), e.call("metrics.subscribe", { intervalMs: r }), () => {
      m = null, e.call("metrics.unsubscribe").catch(() => {
      });
    })
  }, K = {
    has: (r) => u.includes(r),
    get requested() {
      return h;
    }
  }, J = {
    setLoading: (r) => e.emit("app.setLoading", { loading: r }),
    focusView: () => e.call("app.focusView"),
    setRequireFocus: (r) => e.call("app.setRequireFocus", { required: r }),
    isViewFocused: () => e.call("app.isViewFocused"),
    switchView: (r) => e.call("app.switchView", { viewNumber: r })
  }, X = {
    query: (r) => new ge(e, r)
  }, Q = {
    resolve: (r) => F(l, r)
  }, k = () => {
    if (p = !1, !s || y)
      return;
    const r = ue(s, n), o = N(t.template, l), a = N(t.styles, l), g = ne(o)(r);
    e.emit("render", { html: g, styles: a }), s.afterRender?.();
  }, Y = () => {
    p || y || (p = !0, queueMicrotask(() => {
      !y && p && k();
    }));
  };
  e.subscribe("init", (r) => {
    const o = r;
    n = o.payload ?? {}, c = o.config ?? {}, l = o.assetsBaseUrl ?? "", u = o.grantedPermissions ?? [], h = o.requestedPermissions ?? [], s = new i(), s._attach({
      dom: X,
      assets: Q,
      network: H,
      media: j,
      audio: B,
      metrics: G,
      storage: $,
      permissions: K,
      app: J,
      getConfig: () => c,
      getPayload: () => n,
      onRegister: O,
      onResizeRegister: q
    }), C = le(s, Y), s.onInit?.(), k();
  }), e.subscribe("payload-update", (r) => {
    const o = r;
    n = o.payload ?? {}, c = o.config ?? {}, s?.onUpdate?.(n), k();
  }), e.subscribe("destroy", () => {
    y = !0, p = !1, C(), _?.(), T?.(), V?.(), U?.(), m && (m = null, e.call("metrics.unsubscribe").catch(() => {
    })), s?.onDestroy?.();
  }), e.emit("ready");
}, L = (i, t, e) => Math.max(t, Math.min(e, i)), E = (i) => `${Math.round(L(i, 0, 100))}%`, pe = 2 * Math.PI * 45;
let me = class extends he {
  constructor() {
    super(...arguments), this.gaugeMax = v(100), this.gaugeValue = v(0), this.primaryValue = v("--"), this.secondaryValue = v(""), this.unsubscribeMetrics = null, this.previousInterval = 0;
  }
  onInit() {
    this.previousInterval = this.readInterval(), this.unsubscribeMetrics = this.metrics.subscribe(this.previousInterval, (t) => {
      this.applyMetrics(t);
    });
  }
  onUpdate() {
    const t = this.readInterval();
    t !== this.previousInterval && (this.previousInterval = t, this.unsubscribeMetrics?.(), this.unsubscribeMetrics = this.metrics.subscribe(t, (e) => {
      this.applyMetrics(e);
    }));
  }
  onDestroy() {
    this.unsubscribeMetrics?.(), this.unsubscribeMetrics = null;
  }
  showValue() {
    return this.config.showValue !== !1;
  }
  gaugeStrokeDashoffset() {
    const t = this.gaugeMax(), e = t > 0 ? L(this.gaugeValue() / t * 100, 0, 100) : 0;
    return pe * (1 - e / 100);
  }
  iconClass() {
    switch (this.readMetricType()) {
      case "memory":
        return "fas fa-memory";
      case "gpu":
        return "fas fa-display";
      default:
        return "fas fa-microchip";
    }
  }
  applyMetrics(t) {
    switch (this.readMetricType()) {
      case "memory": {
        const e = Number(t.memoryUsedPercent ?? 0);
        this.gaugeMax.set(100), this.gaugeValue.set(e), this.primaryValue.set(E(e)), this.secondaryValue.set(`of ${this.formatTotalMemory(Number(t.memoryTotalBytes ?? 0))}`);
        break;
      }
      case "gpu": {
        const e = Number(t.gpuPercent ?? 0);
        this.gaugeMax.set(100), this.gaugeValue.set(e), this.primaryValue.set(E(e)), this.secondaryValue.set("GPU");
        break;
      }
      default: {
        const e = Number(t.cpuPercent ?? 0);
        this.gaugeMax.set(100), this.gaugeValue.set(e), this.primaryValue.set(E(e)), this.secondaryValue.set("CPU");
      }
    }
  }
  readMetricType() {
    const t = [this.payload.id, this.payload.name].filter((s) => typeof s == "string").join(" ").toLowerCase();
    if (t.includes("memory")) return "memory";
    if (t.includes("gpu")) return "gpu";
    if (t.includes("cpu")) return "cpu";
    const e = this.config;
    return e.metricType === "memory" || e.metricType === "gpu" ? e.metricType : "cpu";
  }
  readInterval() {
    const t = Number(this.config.interval ?? 1e3);
    return Number.isFinite(t) && t > 0 ? Math.max(250, Math.round(t)) : 1e3;
  }
  formatTotalMemory(t) {
    const e = t / 1048576;
    return e >= 1024 * 1024 ? `${(e / (1024 * 1024)).toFixed(2)} TB` : e >= 1024 ? `${(e / 1024).toFixed(1)} GB` : `${e.toFixed(0)} MB`;
  }
};
const ye = `<div class="d-flex gauge-container">
  <div class="gauge">
    <svg viewBox="0 0 100 100" class="gauge-svg">
      <circle class="gauge-track" cx="50" cy="50" r="45"></circle>
      <circle class="gauge-fill" cx="50" cy="50" r="45"
        stroke-dasharray="282.7433"
        stroke-dashoffset="{{ gaugeStrokeDashoffset() }}"></circle>
    </svg>
  </div>
  <div class="textblock-wrapper {{ showValue() ? 'show-value' : '' }}">
    <div class="metric-content">
      <i class="metric-icon {{ iconClass() }}"></i>
      {{#if showValue()}}
        <div class="metric-primary">{{ primaryValue() }}</div>
        <div class="metric-secondary">{{ secondaryValue() }}</div>
      {{/if}}
    </div>
  </div>
</div>
`, be = ".gauge-container{position:relative;display:flex;align-items:center;justify-content:center;width:100%;height:100%;min-width:0;min-height:0;overflow:hidden;color:var(--color-primary, #fff);container-type:size;font-size:calc((var(--host-width) + var(--host-height)) / 15)}.gauge-container .gauge{position:absolute;inset:0;z-index:0;display:block;width:100%;height:100%;pointer-events:none}.gauge-container .gauge svg{display:block;width:100%!important;height:100%!important;min-width:100%;min-height:100%;overflow:visible!important}.gauge-container .gauge .gauge-svg{transform:rotate(-90deg)}.gauge-container .gauge .gauge-track{fill:none;stroke:#fff3;stroke-width:8}.gauge-container .gauge .gauge-fill{fill:none;stroke:var(--color-primary, #fff);stroke-width:8;stroke-linecap:round;transition:stroke-dashoffset .5s ease}.gauge-container .textblock-wrapper{position:absolute;inset:0;z-index:1;display:flex;align-items:center;justify-content:center;pointer-events:none}.gauge-container .textblock-wrapper .metric-content{display:flex;align-items:center;justify-content:center;flex-direction:column;gap:.15em;max-width:90%;font-size:1em;text-align:center;opacity:0}.gauge-container .textblock-wrapper.show-value .metric-content{opacity:1}.gauge-container .metric-icon{font-size:1.4em}.gauge-container .metric-primary{font-weight:700}.gauge-container .metric-secondary{max-width:100%;overflow:hidden;font-size:.7em;opacity:.8;text-overflow:ellipsis;white-space:nowrap}", W = fe(me, { template: ye, styles: be }), ve = W, xe = { DisplayDuckWidget: W, Widget: ve };
export {
  W as DisplayDuckWidget,
  ve as Widget,
  xe as default
};
