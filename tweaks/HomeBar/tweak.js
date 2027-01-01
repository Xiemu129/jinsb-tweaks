// HomeBar 1.1.7 · adapted from nexium HomeBar 1.1.1
// Endpoints of the original six palettes.
const GRADIENTS = {
  sunset: ["#FF5F6D", "#FFC371"], ocean: ["#2193B0", "#6DD5ED"],
  aurora: ["#00C9FF", "#92FE9D"], fire: ["#F12711", "#F5AF19"],
  candy: ["#FC5C7D", "#6A82FB"], mint: ["#43E97B", "#38F9D7"]
};

const B = { win: null, root: null, pill: null, grad: null, active: true, visible: false, dirty: true, failed: false, lastFrame: "" };
const choices = {"跟随系统":"system","白色":"white","黑色":"black","红色":"red","绿色":"green","蓝色":"blue","紫色":"purple","粉色":"pink","橙色":"orange","黄色":"yellow","青色":"cyan","自定义":"custom","纯色":"solid","落日":"sunset","海洋":"ocean","极光":"aurora","火焰":"fire","糖果":"candy","薄荷":"mint"};
// Also accept English values saved by 1.1.1.
function choice(key, fallback) {
  const value = String(pref(key) || fallback);
  return choices[value] || value.toLowerCase();
}
function responds(obj, sel) {
  if (!obj) return false;
  try { return !!obj.call("respondsToSelector:", sel); } catch (e) { return false; }
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

function hsvColor(hex, phase) {
  const m = /^#?([0-9a-fA-F]{6})$/.exec(String(hex || ""));
  if (!m) return null;
  let v = parseInt(m[1], 16);
  let r = ((v >> 16) & 255) / 255, g = ((v >> 8) & 255) / 255, b = (v & 255) / 255;
  let mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b), d = mx - mn;
  let h = 0, s = mx === 0 ? 0 : d / mx;
  if (d !== 0) {
    if (mx === r) h = ((g - b) / d) % 6;
    else if (mx === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h /= 6; if (h < 0) h += 1;
  }
  if (s < 0.12) s = 1;
  if (mx === 0) mx = 1;
  h = (h + phase) % 1;
  const i = Math.floor(h * 6), f = h * 6 - i;
  const p = mx * (1 - s), q = mx * (1 - f * s), t = mx * (1 - (1 - f) * s);
  const rgb = i % 6 === 0 ? [mx, t, p] : i % 6 === 1 ? [q, mx, p] : i % 6 === 2 ? [p, mx, t] :
    i % 6 === 3 ? [p, q, mx] : i % 6 === 4 ? [t, p, mx] : [mx, p, q];
  try {
    return cls("UIColor").call("colorWithRed:green:blue:alpha:", rgb[0], rgb[1], rgb[2], 1);
  } catch (e) { return null; }
}

function uiColor(name) {
  try { const c = cls("UIColor"); return c ? c.call(name) : null; } catch (e) { return null; }
}

function colorFromHex(hex) {
  const m = /^#?([0-9a-fA-F]{6})$/.exec(String(hex || "").trim());
  if (!m) return null;
  const v = parseInt(m[1], 16);
  const r = ((v >> 16) & 255) / 255, g = ((v >> 8) & 255) / 255, b = (v & 255) / 255;
  try { return cls("UIColor").call("colorWithRed:green:blue:alpha:", r, g, b, 1); } catch (e) { return null; }
}

const PRESETS = {
  white: "#FFFFFF", black: "#000000", red: "#FF3B30", green: "#34C759", blue: "#0A84FF",
  purple: "#AF52DE", pink: "#FF2D55", orange: "#FF9500", yellow: "#FFCC00", cyan: "#32ADE6"
};

function wantedColor() {
  const mode = choice("color", "white");
  let hex = PRESETS[mode] || "#FFFFFF";
  if (mode === "custom") hex = String(pref("customColor") || "#FF2D55").trim();
  return { hex, color: colorFromHex(hex) || colorFromHex("#FFFFFF") };
}

function ensureWindow() {
  if (B.win) return true;
  try {
    const app = cls("UIApplication").call("sharedApplication");
    const screen = cls("UIScreen").call("mainScreen");
    if (!app || !screen) return false;
    const bounds = screen.call("bounds");
    let scene = null;
    try {
      const k = app.call("keyWindow");
      if (k) scene = k.call("windowScene");
    } catch (e) {}
    if (!scene) {
      try {
        const all = app.call("connectedScenes").call("allObjects");
        if (all && all.length) scene = all[0];
      } catch (e) {}
    }
    const win = scene
      ? cls("UIWindow").alloc().call("initWithWindowScene:", scene)
      : cls("UIWindow").alloc().call("initWithFrame:", bounds);
    if (!win) return false;
    win.call("setFrame:", bounds);
    win.call("setWindowLevel:", 2000000000);
    win.call("setBackgroundColor:", uiColor("clearColor"));
    win.call("setUserInteractionEnabled:", false);
    win.call("setHidden:", true);
    const vc = cls("UIViewController").alloc().call("init");
    const root = vc.call("view");
    root.call("setBackgroundColor:", uiColor("clearColor"));
    root.call("setUserInteractionEnabled:", false);
    win.call("setRootViewController:", vc);
    const pill = cls("UIView").alloc().call("init");
    pill.call("setUserInteractionEnabled:", false);
    pill.call("setClipsToBounds:", true);
    root.call("addSubview:", pill);
    B.win = win; B.root = root; B.pill = pill;
    whenGone(win, "setHidden:", 1);
    return true;
  } catch (e) {
    if (!B.failed) { B.failed = true; log("HomeBar 创建窗口失败 " + e); }
    return false;
  }
}

// Optional SpringBoard properties vary across iOS releases.
function read(obj, selector, ...args) {
  try { return obj && responds(obj, selector) ? obj.call(selector, ...args) : null; }
  catch (_) { return null; }
}
// Cache singleton references, never their presentation states.
const controllers = new Map();
function controller(name) {
  if (controllers.has(name)) return controllers.get(name);
  const type = cls(name);
  const instance = read(type, "sharedInstanceIfExists") || read(type, "sharedInstance");
  if (instance || !type) controllers.set(name, instance);
  return instance;
}
// A quick switch or Type to Siri may keep the original layout selected.
// Follow the active scene and the visible card, not the keyboard.
const tracking = { id: null, scene: null, card: null, attempted: false };
function appID(app) {
  return read(app, "bundleIdentifier") || read(app, "displayIdentifier");
}
function assistant(id) {
  return !!id && /^com\.apple\.(?:SiriViewService|Siri|AssistantViewService)(?:\.|$)/i.test(id);
}
function track(id, scene) {
  if (tracking.id !== id) {
    tracking.id = id;
    tracking.card = null;
    tracking.attempted = false;
    native = null;
    nextScan = 0;
  }
  tracking.scene = scene;
}

// Defer this window walk until after first paint. Never walk per animation tick.
function findCard() {
  if (tracking.attempted) return;
  tracking.attempted = true;
  if (!cls("SBFluidSwitcherItemContainer")) return;
  const id = tracking.id;
  after(0.04, () => {
    if (!B.active || tracking.id !== id || tracking.card) return;
    for (const view of views("SBFluidSwitcherItemContainer") || []) {
      const layout = read(view, "appLayout");
      const center = read(layout, "centerItem");
      const items = center ? [center] : read(layout, "allItems");
      const list = Array.isArray(items) ? items : read(items, "allObjects");
      if (!list || !list.some(item => appID(item) === id)) continue;
      const win = read(view, "window");
      if (!win || read(win, "isHidden") || read(view, "isHidden")) continue;
      const layer = read(view, "layer"), host = read(win, "layer");
      if (layer && host) { tracking.card = { view, layer, host }; break; }
    }
  });
}
function moving() {
  const settings = read(tracking.scene, "settings");
  const foreground = read(settings, "isForeground");
  if (read(settings, "deactivationReasons") || (foreground != null && !foreground)) return true;
  const card = tracking.card;
  if (!card) return false;
  if (!read(card.view, "window") || read(card.view, "isHidden")) {
    tracking.card = null;
    tracking.attempted = false;
    return false;
  }
  // Model frames have already snapped to their destinations during the spring.
  // Compare the rendered card with its own window, using presentation layers.
  const layer = read(card.layer, "presentationLayer");
  const host = read(card.host, "presentationLayer");
  const bounds = read(layer, "bounds"), screen = read(host, "bounds");
  if (!bounds || !screen || !screen[2] || !screen[3]) return false;
  const rect = read(layer, "convertRect:toLayer:", bounds, host);
  if (!rect || !rect.every(Number.isFinite)) return false;
  const full = rect.every((n, i) => Math.abs(n - screen[i]) <= 0.5);
  if (full) {
    card.fullscreen = true;
    card.offsetSince = 0;
    return false;
  }
  // A card can be recycled or turned into a floating window.
  if (!card.fullscreen) return false;
  if (!card.offsetSince) card.offsetSince = Date.now();
  if (Date.now() - card.offsetSince < 1800) return true;
  card.fullscreen = false;
  return false;
}

function inApp() {
  const sb = cls("UIApplication").call("sharedApplication");
  if (!sb || read(sb, "isShowingHomescreen") || read(sb, "isLocked") ||
      read(controller("SBLockScreenManager"), "isUILocked")) {
    track(null, null);
    return false;
  }

  // A foreground app can remain selected underneath a system presentation.
  const cover = controller("SBCoverSheetPresentationManager");
  if (read(cover, "isPresented") || read(cover, "isTransitioning") ||
      read(controller("SBNotificationCenterController"), "isVisible")) return false;
  const siri = controller("SBAssistantController");
  if (read(siri, "isAssistantVisible") || read(siri, "isAssistantUIVisible") ||
      read(siri, "isAssistantActive") ||
      read(controller("SBSpotlightController"), "isVisible")) return false;
  const cc = controller("SBControlCenterController");
  if (read(cc, "isVisible") || read(cc, "isPresented") || read(cc, "isTransitioning")) return false;
  const main = controller("SBMainSwitcherControllerCoordinator") || controller("SBMainSwitcherViewController");
  if (read(main, "isAnySwitcherVisible") || read(main, "isMainSwitcherVisible")) return false;

  // Prefer the current layout on iOS 27, where the older accessor is deprecated.
  const sw = read(cls("SBMainSwitcherControllerCoordinator"), "_shim_activeSwitcherController") ||
             read(main, "_activeDisplaySwitcherController");
  // A general transition flag also covers launching from the home screen.
  if (read(sw, "isPerformingAppToAppTransition") ||
      read(main, "isPerformingAppToAppTransition")) return false;
  let app, scene;
  if (responds(sw, "layoutStatePrimaryElement")) {
    const element = read(sw, "layoutStatePrimaryElement");
    const entity = read(element, "workspaceEntity");
    const owner = read(entity, "applicationSceneEntity");
    app = read(owner, "application");
    scene = read(owner, "scene") || read(read(owner, "sceneHandle"), "scene");
    // Type to Siri is a system presentation over the current app.
    if (assistant(appID(read(sb, "_accessibilityFrontMostApplication")))) return false;
  } else {
    app = read(sb, "_accessibilityFrontMostApplication");
  }
  const id = appID(app);
  if (!id || id === "com.apple.springboard" || assistant(id)) return false;
  track(id, scene || read(app, "mainScene"));
  return true;
}

const indicators = ["MTLumaDodgePillView", "SBHomeGrabberPillView", "SBHomeIndicatorView",
                    "UIHomeIndicatorView", "_UIHomeIndicatorView", "_UIHomeGrabberView"];
let native = null, metrics = null, nextScan = 0, masked = null, mask = null;
function validFrame(r, w, h) {
  if (!r || r.length !== 4 || !r.every(Number.isFinite)) return false;
  const [x,y,width,height] = r;
  return height > 0 && width > 4 * height && width < w && height < h / 10 &&
         Math.abs(x + width / 2 - w / 2) <= 2 && y > h * 0.8 && y + height <= h;
}
function measure(view, w, h) {
  const window = read(view, "window");
  if (!window || read(window, "isHidden")) return null;
  const bounds = read(view, "bounds");
  if (!bounds) return null;
  const rect = read(view, "convertRect:toView:", bounds, B.root);
  return validFrame(rect, w, h) ? rect : null;
}
function suggested(view, w, h) {
  const size = read(view, "suggestedSizeForContentWidth:", w);
  const gap = read(view, "suggestedEdgeSpacing");
  if (!size || !Number.isFinite(gap)) return null;
  const rect = [(w - size[0]) / 2, h - gap - size[1], size[0], size[1]];
  return validFrame(rect, w, h) ? rect : null;
}
function systemFrame(w, h) {
  // A newly attached indicator can replace one that is still in the hierarchy.
  if (B.candidate) {
    const view = B.candidate;
    B.candidate = null;
    if (measure(view, w, h)) native = view;
  }
  const current = measure(native, w, h);
  if (current) return current;
  if (native) nextScan = 0;
  native = null;
  // Revalidate the last live view before scanning. Never reuse a stale frame.
  if (B.lastNative && !B.visible) {
    const frame = measure(B.lastNative, w, h);
    if (frame) { native = B.lastNative; return frame; }
    B.lastNative = null;
  }
  // Do not walk all SpringBoard windows on every animation tick.
  if (Date.now() >= nextScan) {
    nextScan = Date.now() + 2000;
    for (const name of indicators) {
      if (!cls(name)) continue;
      for (const view of views(name) || []) {
        const r = measure(view, w, h);
        if (name === "MTLumaDodgePillView" && !metrics) metrics = view;
        if (r) { native = view; return r; }
      }
    }
  }
  // Some apps move the indicator offscreen. Use the system's own metrics.
  const type = cls("MTLumaDodgePillView");
  if (!metrics && type && !responds(type, "suggestedEdgeSpacing") && !B.triedMetrics) {
    B.triedMetrics = true;
    try { metrics = type.alloc().call("initWithFrame:", [0,0,0,0]); } catch (_) {}
  }
  return suggested(metrics, w, h) || suggested(type, w, h);
}

// Mask just the matched pill while drawing over it. UIKit continues to own
// its hidden and alpha values, including changes made during transitions.
function restoreNative() {
  if (!masked) return;
  const current = masked.call("maskView");
  if (current && current.call("isEqual:", mask)) masked.call("setMaskView:", null);
  masked = null;
}
function updateNative() {
  const target = native;
  if (masked && masked === target) {
    const current = read(target, "maskView");
    if (current && current.call("isEqual:", mask)) return;
    masked = null;
  }
  restoreNative();
  if (!target || !responds(target, "setMaskView:") || target.call("maskView")) return;
  if (!mask) mask = cls("UIView").alloc().call("init");
  if (!mask) return;
  whenGone(target, "setMaskView:", 0);
  target.call("setMaskView:", mask);
  masked = target;
}
function hideOverlay() {
  if (B.visible && B.win) B.win.call("setHidden:", true);
  B.visible = false;
  restoreNative();
  stopMotion();
}

// MTLumaDodgePillView reports the background, not the ink color.
// Use only the live indicator, never the detached view used for measuring.
function systemInk() {
  const light = read(native, "backgroundLuminance");
  if (light === 1) return "white";
  if (light === 2) return "black";
  if (native && read(native, "isKindOfClass:", "MTLumaDodgePillView")) {
    const style = read(native, "style");
    if (style === 3) return "black";
    if (style === 4) return "white";
  }
  for (const view of [native, B.root, B.win]) {
    const mode = read(read(view, "traitCollection"), "userInterfaceStyle");
    if (mode === 2) return "white";
    if (mode === 1) return "black";
  }
  return "label";
}

function updateInk() {
  const ink = systemInk();
  if (ink === B.ink) return;
  const color = ink === "label" ? uiColor("labelColor") : colorFromHex(PRESETS[ink]);
  B.pill.call("setBackgroundColor:", color || colorFromHex(PRESETS.white));
  B.ink = ink;
}

// The bridge may return CGColor as an opaque object or a number. A number
// in a JS array becomes NSNumber. Ask CALayer for the boxed color instead.
let colorBox = null;
function layerColor(color) {
  if (!color) throw Error("无法生成颜色");
  const cg = color.call("CGColor");
  if (cg && typeof cg === "object") return cg;
  if (!cg) throw Error("颜色不可用");
  if (!colorBox) colorBox = cls("CALayer").call("layer");
  colorBox.call("setBackgroundColor:", cg);
  const boxed = colorBox.call("valueForKey:", "backgroundColor");
  if (!boxed || typeof boxed !== "object" || read(boxed, "isKindOfClass:", "NSValue"))
    throw Error("无法读取系统颜色对象");
  return boxed;
}

const motionKey = "com.xiemu.homebar.shimmer";
let motion = null, cachedMotion = null;
function stopMotion() {
  const previous = motion;
  motion = null;
  if (previous) previous.layer.call("removeAnimationForKey:", motionKey);
}
function maintainMotion() {
  if (!motion || Date.now() < motion.check) return;
  motion.check = Date.now() + 800;
  try {
    if (!motion.layer.call("animationForKey:", motionKey))
      motion.layer.call("addAnimation:forKey:", motion.animation, motionKey);
  } catch (error) {
    if (!motion.warned) log("HomeBar 流光恢复失败 " + error);
    motion.warned = true;
  }
}

function startMotion(stops, speed, warmOnly = false) {
  const gradient = stops.length > 1;
  const layer = warmOnly ? null : (gradient ? B.grad : B.pill.call("layer"));
  const key = stops.join(",") + "/" + speed;
  if (motion && motion.key === key) return;
  if (!warmOnly) stopMotion();
  if (cachedMotion && cachedMotion.key === key) {
    if (!warmOnly) motion = { key, layer, animation: cachedMotion.animation, check: 0 };
    return;
  }
  try {
    const values = [];
    for (let i = 0; i < 12; i++) {
      const colors = stops.map(hex => layerColor(hsvColor(hex, i / 12)));
      values.push(gradient ? colors : colors[0]);
    }
    values.push(values[0]);
    const animation = cls("CAKeyframeAnimation").call("animationWithKeyPath:",
      gradient ? "colors" : "backgroundColor");
    animation.call("setValues:", values);
    animation.call("setDuration:", speed);
    animation.call("setRepeatCount:", 1e9);
    cachedMotion = { key, animation };
    if (!warmOnly) motion = { key, layer, animation, check: 0 };
  } catch (error) {
    // The model already contains the selected gradient, even without motion.
    log("HomeBar 无法启动流光 " + error);
  }
}

function gradientLayer() {
  if (!B.grad) {
    const layer = cls("CAGradientLayer").call("layer");
    layer.call("setStartPoint:", [0, 0.5]);
    layer.call("setEndPoint:", [1, 0.5]);
    layer.call("setFrame:", B.localFrame);
    B.pill.call("layer").call("addSublayer:", layer);
    B.grad = layer;
  }
  return B.grad;
}

function paint() {
  B.followSystem = choice("color", "white") === "system";
  B.ink = null;
  const style = choice("style", "solid");
  const palette = !B.followSystem && GRADIENTS[style];
  const shimmer = !B.followSystem && pref("shimmer") !== false;
  const speed = clamp(Number(pref("shimmerSpeed")) || 4, 1, 12);
  const opacity = Number(pref("opacity") ?? 100);
  B.pill.call("setAlpha:", clamp(Number.isFinite(opacity) ? opacity / 100 : 1, 0, 1));
  if (!shimmer) stopMotion();
  if (palette) {
    const layer = gradientLayer();
    // Keep the selected palette on the model layer when iOS removes animations.
    layer.call("setColors:", palette.map(hex => layerColor(colorFromHex(hex))));
    layer.call("setHidden:", false);
    B.pill.call("setBackgroundColor:", uiColor("clearColor"));
    if (shimmer) startMotion(palette, speed);
  } else {
    if (B.grad) B.grad.call("setHidden:", true);
    if (B.followSystem) return;
    const want = wantedColor();
    B.pill.call("setBackgroundColor:", want.color);
    if (shimmer) startMotion([want.hex], speed);
  }
}

// Cache keyframes while on the home screen without installing a window.
function warmMotion() {
  if (B.visible || !B.active || !(pref("alwaysShowInApp") ?? true) ||
      choice("color", "white") === "system" || pref("shimmer") === false) return;
  const stops = GRADIENTS[choice("style", "solid")] || [wantedColor().hex];
  startMotion(stops, clamp(Number(pref("shimmerSpeed")) || 4, 1, 12), true);
}

let pending = false;
function soon() {
  if (pending || typeof after !== "function") return;
  pending = true;
  after(0.02, () => { pending = false; refresh(); });
}

function refresh() {
  try {
    // Native mode must also remove the overlay, which occupies the same frame.
    if (!B.active || !(pref("alwaysShowInApp") ?? true)) {
      hideOverlay();
      track(null, null);
      B.candidate = B.lastNative = null;
      return;
    }
    if (!inApp() || moving()) {
      hideOverlay();
      native = null;
      nextScan = 0;
      return;
    }
    if (!ensureWindow()) return;
    const bounds = B.root.call("bounds");
    const w = bounds[2], h = bounds[3];
    const frame = w > 0 && h > 0 && systemFrame(w, h);
    if (!frame) { hideOverlay(); return; }
    if (native) B.lastNative = native;
    const key = frame.join(",");
    if (B.lastFrame !== key) {
      B.pill.call("setFrame:", frame);
      B.localFrame = [0, 0, frame[2], frame[3]];
      if (B.grad) B.grad.call("setFrame:", B.localFrame);
      B.pill.call("layer").call("setCornerRadius:", frame[3] / 2);
      B.lastFrame = key;
    }
    if (!B.visible || B.dirty) {
      paint();
      B.dirty = false;
    }
    if (B.followSystem) updateInk();
    // Install colors, animation and the native mask before revealing the window.
    maintainMotion();
    updateNative();
    if (!B.visible) {
      B.win.call("setHidden:", false);
      B.visible = true;
    }
    findCard();
  } catch (e) {
    hideOverlay();
    if (!B.failed) { B.failed = true; log("HomeBar 刷新失败 " + e); }
  }
}

onSwitch(on => { pending = false; B.active = !!on; refresh(); });
onPrefs(() => { B.dirty = true; refresh(); warmMotion(); });
// React to early layout events, with a timer for systems without those views.
if (typeof hook === "function") {
  for (const name of ["MTLumaDodgePillView", "SBFluidSwitcherItemContainer"]) {
    if (!cls(name)) continue;
    hook(name, "didMoveToWindow", (view, orig) => {
      orig();
      if (!B.active || !read(view, "window")) return;
      if (name === "MTLumaDodgePillView") B.candidate = view;
      else if (!tracking.card) tracking.attempted = false;
      nextScan = 0;
      soon();
    });
  }
}
every(0.08, refresh);
refresh();
warmMotion();
