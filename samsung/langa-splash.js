(function (window, document) {
  "use strict";

  var started = false;
  var active = false;
  var doneListeners = [];
  var nativeInput;

  function notifyDone() {
    var list = doneListeners.slice();
    doneListeners.length = 0;
    for (var i = 0; i < list.length; i += 1) {
      try { list[i](); } catch (e) {}
    }
  }
  var layer = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-11 0 740 256" focusable="false" aria-hidden="true" class="';
  var artwork =
    '<div class="langa-logo">' +
    layer + 'langa-mark-layer">' +
    '<g class="langa-mark">' +
      '<rect class="langa-tile" width="256" height="256" rx="56" fill="#15181d"/>' +
      '<path class="langa-fill" d="M56 48h48v112h96v48H56z" fill="#7ea1ff"/>' +
      '<path class="langa-outline" d="M56 48v160h144v-48h-96V48z" fill="none" stroke="#a5beff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path class="langa-play-fill" d="M152 40l64 36-64 36z" fill="#7ea1ff"/>' +
      '<path class="langa-play-outline" d="M152 40l64 36-64 36z" fill="none" stroke="#a5beff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' +
    '</g>' +
    '</svg>' +
    layer + 'langa-word-layer">' +
    '<g class="langa-word"><text x="288" y="168" textLength="430" lengthAdjust="spacingAndGlyphs" font-family="system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif" font-size="112" font-weight="700" letter-spacing="-2.5" fill="#edeff2">Langa<tspan font-weight="350" fill="#7ea1ff">TV</tspan></text></g>' +
    '</svg>' +
    '</div>';

  function mount(options) {
    if (started) return false;
    started = true;
    active = true;
    options = options || {};
    var reduced = options.reduceMotion === true ||
      (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    var overlay = document.createElement("div");
    var events = ["keydown", "keypress", "keyup", "pointerdown", "pointerup",
      "pointercancel", "mousedown", "mouseup", "touchstart", "touchend", "touchcancel", "click"];
    var capture = { capture: true, passive: false };
    var finished = false;
    var skippedWith = "";
    var heldKey = "";
    var pointerReleased = false;
    var touchSequence = false;
    var watchdog;
    var drainTimer;

    var runningClass = reduced ? "langa-splash--reduced" : "langa-splash--running";
    overlay.className = "langa-splash";
    overlay.setAttribute("aria-hidden", "true");
    overlay.innerHTML = artwork;

    function startAnimation() {
      if (finished) return;
      window.clearTimeout(watchdog);
      overlay.className = "langa-splash " + runningClass;
      watchdog = window.setTimeout(function () { finish(false); }, reduced ? 570 : 2370);
    }

    function detach() {
      nativeInput = null;
      window.clearTimeout(drainTimer);
      events.forEach(function (type) { window.removeEventListener(type, intercept, capture); });
      window.removeEventListener("blur", detachAfterBlur, true);
    }

    function detachAfterBlur() {
      if (finished) detach();
    }

    function finish(skipped) {
      if (finished) return;
      finished = true;
      active = false;
      window.clearTimeout(watchdog);
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      if (!skipped) detach();
      notifyDone();
      if (typeof options.onFinish === "function") options.onFinish();
    }

    function drainAfter(ms) {
      window.clearTimeout(drainTimer);
      drainTimer = window.setTimeout(detach, ms);
    }

    function intercept(event) {
      var type = event.type;
      var isKey = type.indexOf("key") === 0;
      var key = String(event.code || event.keyCode || event.key);

      if (finished && (skippedWith === "key") !== isKey) return;
      if (finished && isKey && key !== heldKey) return;
      if (finished && pointerReleased && (type === "pointerdown" || type === "touchstart" ||
          (type === "mousedown" && !touchSequence))) {
        detach();
        return;
      }

      if (event.cancelable) event.preventDefault();
      event.stopImmediatePropagation();

      if (!finished) {
        skippedWith = isKey ? "key" : "pointer";
        heldKey = key;
        touchSequence = type === "touchstart" || event.pointerType === "touch";
        finish(true);
      }

      if (type === "keyup" || type === "click" || type === "pointercancel" || type === "touchcancel") {
        detach();
      } else if (type === "pointerup" || type === "mouseup" || type === "touchend") {
        pointerReleased = true;
        drainAfter(430);
      } else {
        drainAfter(1800);
      }
    }

    nativeInput = function (key, phase) {
      if (phase === "tap") {
        if (finished) return false;
        finish(false);
        return true;
      }
      if (finished && (skippedWith !== "key" || heldKey !== key)) return false;
      if (!finished) {
        skippedWith = "key";
        heldKey = key;
        finish(true);
      }
      if (phase === "up") detach();
      else drainAfter(1800);
      return true;
    };

    events.forEach(function (type) { window.addEventListener(type, intercept, capture); });
    window.addEventListener("blur", detachAfterBlur, true);
    overlay.addEventListener("animationend", function (event) {
      if (event.target === overlay) finish(false);
    });
    document.body.appendChild(overlay);
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", function () {
        if (reduced) startAnimation();
        else if (window.requestAnimationFrame) {
          window.requestAnimationFrame(function () {
            window.requestAnimationFrame(startAnimation);
          });
        } else {
          window.setTimeout(startAnimation, 32);
        }
      }, { once: true });
      watchdog = window.setTimeout(function () { finish(false); }, reduced ? 2000 : 4000);
    } else {
      startAnimation();
    }
    return true;
  }

  function restoreFocus() {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", restoreFocus, { once: true });
      return;
    }
    var current = document.activeElement;
    if (current && current !== document.body && current !== document.documentElement &&
        current.getClientRects().length) return;
    var selectors = ["#ly-tabbar [aria-current=page]", "#nav button.active",
      "button[data-page=home]", "#nav button", "#cinema-menu", "#mobile-menu"];
    for (var i = 0; i < selectors.length; i += 1) {
      var choices = document.querySelectorAll(selectors[i]);
      for (var j = 0; j < choices.length; j += 1) {
        var target = choices[j];
        if (!target.getClientRects().length || target.disabled) continue;
        if (window.tvRemote) window.tvRemote.focus(target);
        else target.focus();
        if (document.activeElement === target) return;
      }
    }
  }

  window.LangaSplash = {
    mount: mount,
    nativeKey: function (key, phase) { return nativeInput ? nativeInput(key, phase) : false; },
    restoreFocus: restoreFocus,
    whenDone: function (fn) {
      if (typeof fn !== "function") return;
      if (!active) fn();
      else doneListeners.push(fn);
    }
  };
  var entry = document.currentScript;
  if (entry && entry.hasAttribute("data-langa-splash")) mount({ onFinish: restoreFocus });
}(window, document));
