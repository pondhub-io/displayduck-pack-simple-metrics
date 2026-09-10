const Q = () => typeof crypto < "u" && typeof crypto.randomUUID == "function" ? crypto.randomUUID() : `req-${Date.now()}-${Math.random().toString(36).slice(2)}`;
class X {
  constructor() {
    this.pending = /* @__PURE__ */ new Map(), this.subscribers = /* @__PURE__ */ new Map(), this.handleMessage = (t) => {
      const e = t.data;
      if (!(!e || typeof e != "object")) {
        if (e.kind === "response") {
          this.handleResponse(e);
          return;
        }
        e.kind === "push" && this.handlePush(e);
      }
    }, self.addEventListener("message", this.handleMessage);
  }
  call(t, e) {
    const s = Q(), i = { kind: "request", id: s, method: t, params: e };
    return new Promise((a, l) => {
      this.pending.set(s, { resolve: a, reject: l }), self.postMessage(i);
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
let A = null;
const Y = () => (A || (A = new X()), A), U = /* @__PURE__ */ new Map(), Z = (r) => String(r ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;"), ee = (r) => {
  const t = U.get(r);
  if (t)
    return t;
  const e = r.replace(/\bthis\b/g, "__item"), s = new Function("scope", `with (scope) { return (${e}); }`);
  return U.set(r, s), s;
}, S = (r, t) => {
  try {
    return ee(r)(t);
  } catch {
    return "";
  }
}, R = (r, t = 0, e) => {
  const s = [];
  let i = t;
  for (; i < r.length; ) {
    const a = r.indexOf("{{", i);
    if (a === -1)
      return s.push({ type: "text", value: r.slice(i) }), { nodes: s, index: r.length };
    a > i && s.push({ type: "text", value: r.slice(i, a) });
    const l = r.indexOf("}}", a + 2);
    if (l === -1)
      return s.push({ type: "text", value: r.slice(a) }), { nodes: s, index: r.length };
    const u = r.slice(a + 2, l).trim();
    if (i = l + 2, u === "/if" || u === "/each") {
      if (e === u)
        return { nodes: s, index: i };
      s.push({ type: "text", value: `{{${u}}}` });
      continue;
    }
    if (u.startsWith("#if ")) {
      const h = R(r, i, "/if");
      s.push({
        type: "if",
        condition: u.slice(4).trim(),
        children: h.nodes
      }), i = h.index;
      continue;
    }
    if (u.startsWith("#each ")) {
      const h = R(r, i, "/each");
      s.push({
        type: "each",
        source: u.slice(6).trim(),
        children: h.nodes
      }), i = h.index;
      continue;
    }
    s.push({ type: "expr", value: u });
  }
  return { nodes: s, index: i };
}, I = (r, t) => {
  let e = "";
  for (const s of r) {
    if (s.type === "text") {
      e += s.value;
      continue;
    }
    if (s.type === "expr") {
      e += Z(S(s.value, t));
      continue;
    }
    if (s.type === "if") {
      S(s.condition, t) && (e += I(s.children, t));
      continue;
    }
    const i = S(s.source, t);
    if (Array.isArray(i))
      for (const a of i) {
        const l = Object.create(t);
        l.__item = a, e += I(s.children, l);
      }
  }
  return e;
}, te = (r) => {
  const t = R(r).nodes;
  return (e) => I(t, e);
}, se = (r) => {
  if (typeof r != "function")
    return !1;
  const t = r;
  return t._isSignal === !0 && typeof t.set == "function" && typeof t.subscribe == "function";
}, v = (r) => {
  let t = r;
  const e = /* @__PURE__ */ new Set(), s = (() => t);
  return s._isSignal = !0, s.set = (i) => {
    if (!Object.is(t, i)) {
      t = i;
      for (const a of e)
        a(t);
    }
  }, s.update = (i) => {
    s.set(i(t));
  }, s.subscribe = (i) => (e.add(i), () => e.delete(i)), s;
}, re = /* @__PURE__ */ new Set([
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
]), ne = () => {
  const r = self;
  for (const t of Object.getOwnPropertyNames(r))
    if (!re.has(t))
      try {
        delete r[t];
      } catch {
      }
};
ne();
const ie = (r, t) => {
  const e = [];
  for (const s of Object.keys(r)) {
    const i = r[s];
    se(i) && e.push(i.subscribe(() => t()));
  }
  return () => {
    for (const s of e)
      s();
  };
}, oe = (r, t) => new Proxy(
  { payload: t },
  {
    get(e, s) {
      if (typeof s != "string")
        return;
      if (s in e)
        return e[s];
      const i = r[s];
      return typeof i == "function" ? i.bind(r) : i;
    },
    has(e, s) {
      return typeof s != "string" ? !1 : s in e || s in r;
    }
  }
), _ = "{{ASSETS}}", ae = /\{\{pack-install-path\}\}\/([^"')\s]+)/g, N = (r, t) => {
  const e = t.trim().replace(/^\.\/+/, "").replace(/^\/+/, "");
  return !r || !e ? t : `${r.replace(/\/+$/, "")}/${e}`;
}, D = (r, t) => {
  if (!t)
    return r;
  let e = r;
  return e.includes(_) && (e = e.replaceAll(_, t)), e.replace(ae, (s, i) => N(t, i));
};
class ce {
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
let le = class {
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
  /** Internal: called once by createWidgetClass() right after construction. */
  _attach(t) {
    this.dom = t.dom, this.assets = t.assets, this.network = t.network, this.media = t.media, this.audio = t.audio, this.metrics = t.metrics, this.permissions = t.permissions, this.app = t.app, this._getConfig = t.getConfig, this._getPayload = t.getPayload, this._onRegister = t.onRegister;
  }
};
const ue = (r, t) => {
  const e = Y();
  let s = null, i = {}, a = {}, l = "", u = [], h = [], f = !1, y = !1, P = () => {
  };
  const w = /* @__PURE__ */ new Map();
  let C = null;
  const L = (n, o, c) => {
    let p = w.get(n);
    p || (p = /* @__PURE__ */ new Map(), w.set(n, p));
    let d = p.get(o);
    return d || (d = /* @__PURE__ */ new Set(), p.set(o, d), e.emit("on.register", { eventName: n, selector: o })), d.add(c), C ??= e.subscribe("dom-event", (k) => {
      const g = k, b = w.get(g.eventName)?.get(g.selector);
      if (b)
        for (const J of [...b])
          J(g);
    }), () => {
      d?.delete(c);
    };
  }, $ = {
    fetch: (n) => e.call("network.fetch", { url: n }),
    fetchAsDataUrl: (n) => e.call("network.fetchAsDataUrl", { url: n }),
    checkIframeEmbeddable: (n) => e.call("app.checkIframeEmbeddable", { url: n })
  }, x = /* @__PURE__ */ new Map();
  let V = null;
  const j = {
    playHls: (n) => e.call("media.playHls", { url: n }),
    stop: () => e.call("media.stop"),
    setVolume: (n) => e.call("media.setVolume", { volume: n }),
    setMuted: (n) => e.call("media.setMuted", { muted: n }),
    on: (n, o) => {
      let c = x.get(n);
      return c || (c = /* @__PURE__ */ new Set(), x.set(n, c)), c.add(o), V ??= e.subscribe("media-event", (p) => {
        const { eventName: d, detail: k } = p, g = x.get(d);
        if (g)
          for (const b of [...g])
            b(k);
      }), () => {
        c?.delete(o);
      };
    }
  }, O = {
    listDevices: (n) => e.call("audio.listDevices", { vendor: n }),
    setVolume: (n, o, c) => e.call("audio.setVolume", { vendor: n, deviceId: o, volumePercent: c }),
    setMuted: (n, o, c) => e.call("audio.setMuted", { vendor: n, deviceId: o, muted: c })
  };
  let T = null, m = null;
  const q = {
    subscribe: (n, o) => (m = o, T ??= e.subscribe("metrics-update", (c) => {
      m?.(c);
    }), e.call("metrics.subscribe", { intervalMs: n }), () => {
      m = null, e.call("metrics.unsubscribe").catch(() => {
      });
    })
  }, B = {
    has: (n) => u.includes(n),
    get requested() {
      return h;
    }
  }, H = {
    setLoading: (n) => e.emit("app.setLoading", { loading: n }),
    focusView: () => e.call("app.focusView"),
    setRequireFocus: (n) => e.call("app.setRequireFocus", { required: n }),
    isViewFocused: () => e.call("app.isViewFocused"),
    switchView: (n) => e.call("app.switchView", { viewNumber: n })
  }, z = {
    query: (n) => new ce(e, n)
  }, G = {
    resolve: (n) => N(l, n)
  }, M = () => {
    if (f = !1, !s || y)
      return;
    const n = oe(s, i), o = D(t.template, l), c = D(t.styles, l), d = te(o)(n);
    e.emit("render", { html: d, styles: c }), s.afterRender?.();
  }, K = () => {
    f || y || (f = !0, queueMicrotask(() => {
      !y && f && M();
    }));
  };
  e.subscribe("init", (n) => {
    const o = n;
    i = o.payload ?? {}, a = o.config ?? {}, l = o.assetsBaseUrl ?? "", u = o.grantedPermissions ?? [], h = o.requestedPermissions ?? [], s = new r(), s._attach({
      dom: z,
      assets: G,
      network: $,
      media: j,
      audio: O,
      metrics: q,
      permissions: B,
      app: H,
      getConfig: () => a,
      getPayload: () => i,
      onRegister: L
    }), P = ie(s, K), s.onInit?.(), M();
  }), e.subscribe("payload-update", (n) => {
    const o = n;
    i = o.payload ?? {}, a = o.config ?? {}, s?.onUpdate?.(i), M();
  }), e.subscribe("destroy", () => {
    y = !0, f = !1, P(), C?.(), V?.(), T?.(), m && (m = null, e.call("metrics.unsubscribe").catch(() => {
    })), s?.onDestroy?.();
  }), e.emit("ready");
}, F = (r, t, e) => Math.max(t, Math.min(e, r)), E = (r) => `${Math.round(F(r, 0, 100))}%`, de = 2 * Math.PI * 45;
let he = class extends le {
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
    const t = this.gaugeMax(), e = t > 0 ? F(this.gaugeValue() / t * 100, 0, 100) : 0;
    return de * (1 - e / 100);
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
const pe = `<div class="d-flex gauge-container">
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
`, ge = ".gauge-container{position:relative;display:flex;align-items:center;justify-content:center;width:100%;height:100%;min-width:0;min-height:0;overflow:hidden;color:var(--color-primary, #fff);container-type:size;font-size:calc((var(--host-width) + var(--host-height)) / 15)}.gauge-container .gauge{position:absolute;inset:0;z-index:0;display:block;width:100%;height:100%;pointer-events:none}.gauge-container .gauge svg{display:block;width:100%!important;height:100%!important;min-width:100%;min-height:100%;overflow:visible!important}.gauge-container .gauge .gauge-svg{transform:rotate(-90deg)}.gauge-container .gauge .gauge-track{fill:none;stroke:#fff3;stroke-width:8}.gauge-container .gauge .gauge-fill{fill:none;stroke:var(--color-primary, #fff);stroke-width:8;stroke-linecap:round;transition:stroke-dashoffset .5s ease}.gauge-container .textblock-wrapper{position:absolute;inset:0;z-index:1;display:flex;align-items:center;justify-content:center;pointer-events:none}.gauge-container .textblock-wrapper .metric-content{display:flex;align-items:center;justify-content:center;flex-direction:column;gap:.15em;max-width:90%;font-size:1em;text-align:center;opacity:0}.gauge-container .textblock-wrapper.show-value .metric-content{opacity:1}.gauge-container .metric-icon{font-size:1.4em}.gauge-container .metric-primary{font-weight:700}.gauge-container .metric-secondary{max-width:100%;overflow:hidden;font-size:.7em;opacity:.8;text-overflow:ellipsis;white-space:nowrap}", W = ue(he, { template: pe, styles: ge }), fe = W, be = { DisplayDuckWidget: W, Widget: fe };
export {
  W as DisplayDuckWidget,
  fe as Widget,
  be as default
};
