/*
 * Reusable diagram pan/zoom for the docs — self-contained, no external library.
 *
 * Material for MkDocs renders each Mermaid diagram into a <div class="mermaid">
 * whose SVG lives in a *closed* shadow root. We therefore enhance the host
 * element itself (not the SVG). Scaling uses the CSS `zoom` property, which is
 * layout-level: the browser re-renders text at the new size on every change,
 * so glyphs stay crisp at any zoom (a paint-level transform, by contrast, can
 * be rasterized once at the base resolution and blur when scaled up). Panning
 * is a plain translate on a wrapper element. Browsers without `zoom` support
 * fall back to the old host transform.
 *
 * Adds Google-Maps-style controls (+ / − / reset) to the top-right, drag to pan,
 * and trackpad pinch (ctrl+wheel) to zoom. Plain two-finger scroll stays with
 * the page. Reused site-wide via mkdocs `extra_javascript`; call
 * `DiagramZoom.enhanceAll()` after injecting diagrams, or
 * `DiagramZoom.enhance(el)` for one. Opt out with `data-no-zoom`.
 */
(function () {
  "use strict";

  var MIN = 0.3;
  var MAX = 8;
  var STEP = 1.15;
  /* Layout-level zoom keeps text crisp; transform is the blurry fallback. */
  var ZOOM_OK =
    typeof CSS !== "undefined" &&
    typeof CSS.supports === "function" &&
    CSS.supports("zoom", "2");

  function el(tag, cls) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    return e;
  }

  function makeButton(label, title, onClick) {
    var b = el("button");
    b.type = "button";
    b.textContent = label;
    b.title = title;
    b.setAttribute("aria-label", title);
    b.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      onClick();
    });
    ["pointerdown", "mousedown", "touchstart"].forEach(function (ev) {
      b.addEventListener(ev, function (e) { e.stopPropagation(); }, { passive: true });
    });
    b.addEventListener("wheel", function (e) { e.stopPropagation(); }, { passive: true });
    return b;
  }

  // wrap > viewport (clips, fixed height) > pan (translates) > .mermaid host
  // (zooms). Controls live in wrap.
  function frameFor(host) {
    var parent = host.parentElement;
    if (parent && parent.classList.contains("m4f-pan")) {
      var viewport = parent.parentElement;
      if (viewport && viewport.classList.contains("m4f-viewport")) {
        var wrap = viewport.parentElement;
        if (wrap && wrap.classList.contains("m4f-diagram")) {
          return { wrap: wrap, viewport: viewport, pan: parent };
        }
      }
    }
    var wrap = null;
    var viewport = null;
    if (parent && parent.classList.contains("m4f-viewport")) {
      viewport = parent;
      wrap = parent.parentElement;
      if (!wrap || !wrap.classList.contains("m4f-diagram")) {
        wrap = null;
        viewport = null;
      }
    }
    if (!wrap) {
      wrap = el("div", "m4f-diagram");
      viewport = el("div", "m4f-viewport");
      parent.insertBefore(wrap, host);
      wrap.appendChild(viewport);
      viewport.appendChild(host);
    }
    var pan = el("div", "m4f-pan");
    viewport.insertBefore(pan, host);
    pan.appendChild(host);
    return { wrap: wrap, viewport: viewport, pan: pan };
  }

  function addControls(wrap, handlers) {
    // Keep the handlers current if the diagram host is re-rendered.
    wrap.__m4fHandlers = handlers;
    if (wrap.__m4fControls) return;
    wrap.__m4fControls = true;
    var box = el("div", "m4f-diagram-controls");
    box.setAttribute("role", "group");
    box.setAttribute("aria-label", "Diagram controls");
    box.appendChild(makeButton("+", "Zoom in", function () { wrap.__m4fHandlers.zoomIn(); }));
    box.appendChild(makeButton("−", "Zoom out", function () { wrap.__m4fHandlers.zoomOut(); }));
    box.appendChild(makeButton("⟲", "Reset view", function () { wrap.__m4fHandlers.reset(); }));
    wrap.appendChild(box);
  }

  // `node` is the rendered `.mermaid` host (div/pre) or, as a fallback, an SVG.
  function enhance(node) {
    if (!node) return;
    var host = node;
    if ((node.tagName || "").toLowerCase() === "svg") {
      host = node.closest(".mermaid") || node;
    }
    if (!host || host.__m4fPZ) return;
    if (host.hasAttribute("data-no-zoom")) return;
    host.__m4fPZ = true;

    var frame = frameFor(host);
    var pan = frame.pan;
    var viewport = frame.viewport;

    var hostIsSvg = (host.tagName || "").toLowerCase() === "svg";
    var useZoom = ZOOM_OK && !hostIsSvg;
    host.style.cursor = "grab";
    host.style.touchAction = "none";
    host.style.userSelect = "none";
    if (!useZoom) {
      host.style.transformOrigin = "0 0";
    }

    var st = { s: 1, x: 0, y: 0 };

    function apply() {
      if (useZoom) {
        // Pin the clip height once, at the natural (unzoomed) size, so
        // zooming never reflows the page below the diagram.
        if (!frame.viewport.__m4fHt && host.offsetHeight > 0) {
          frame.viewport.__m4fHt = true;
          frame.viewport.style.height = host.offsetHeight + "px";
        }
        pan.style.transform =
          "translate(" + st.x + "px," + st.y + "px)";
        host.style.zoom = st.s;
      } else {
        host.style.transform =
          "translate(" + st.x + "px," + st.y + "px) scale(" + st.s + ")";
      }
    }

    function zoomAt(factor, px, py) {
      var s2 = Math.min(MAX, Math.max(MIN, st.s * factor));
      if (s2 === st.s) return;
      st.x = px - (px - st.x) * (s2 / st.s);
      st.y = py - (py - st.y) * (s2 / st.s);
      st.s = s2;
      apply();
    }

    function box() {
      return viewport.getBoundingClientRect();
    }

    function zoomCenter(factor) {
      var r = box();
      zoomAt(factor, r.width / 2, r.height / 2);
    }

    function reset() {
      st.s = 1;
      st.x = 0;
      st.y = 0;
      apply();
    }

    var dragging = false;
    var lx = 0;
    var ly = 0;
    host.addEventListener("pointerdown", function (e) {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      dragging = true;
      lx = e.clientX;
      ly = e.clientY;
      try { host.setPointerCapture(e.pointerId); } catch (err) {}
      host.style.cursor = "grabbing";
      e.preventDefault();
    });
    host.addEventListener("pointermove", function (e) {
      if (!dragging) return;
      st.x += e.clientX - lx;
      st.y += e.clientY - ly;
      lx = e.clientX;
      ly = e.clientY;
      apply();
    });
    function endDrag(e) {
      if (!dragging) return;
      dragging = false;
      host.style.cursor = "grab";
      try { if (e && e.pointerId != null) host.releasePointerCapture(e.pointerId); } catch (err) {}
    }
    host.addEventListener("pointerup", endDrag);
    host.addEventListener("pointercancel", endDrag);

    // Trackpad: pinch (ctrl+wheel) zooms; plain scroll stays with the page.
    viewport.addEventListener(
      "wheel",
      function (e) {
        if (!e.ctrlKey) return;
        e.preventDefault();
        var r = box();
        zoomAt(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX - r.left, e.clientY - r.top);
      },
      { passive: false }
    );

    addControls(frame.wrap, {
      zoomIn: function () { zoomCenter(STEP); },
      zoomOut: function () { zoomCenter(1 / STEP); },
      reset: reset,
    });
  }

  function candidates() {
    var out = [];
    var els = document.querySelectorAll(".mermaid");
    for (var i = 0; i < els.length; i++) {
      var e = els[i];
      var tag = (e.tagName || "").toLowerCase();
      if (tag === "pre") {
        // Material replaces the pre-render <pre>; only use it if Mermaid
        // rendered in place (fallback), i.e. it gained an SVG.
        if (e.querySelector("svg")) out.push(e);
        continue;
      }
      out.push(e);
    }
    // Fallback: standalone rendered SVG not wrapped in .mermaid.
    var svgs = document.querySelectorAll("svg[id^='mermaid']");
    for (var j = 0; j < svgs.length; j++) {
      if (!svgs[j].closest(".mermaid")) out.push(svgs[j]);
    }
    return out;
  }

  function enhanceAll() {
    var nodes = candidates();
    for (var i = 0; i < nodes.length; i++) enhance(nodes[i]);
  }

  function ready() {
    enhanceAll();
    var scheduled = false;
    function schedule() {
      if (scheduled) return;
      scheduled = true;
      window.requestAnimationFrame(function () {
        scheduled = false;
        enhanceAll();
      });
    }
    if (window.MutationObserver) {
      new MutationObserver(schedule).observe(document.body, {
        childList: true,
        subtree: true,
      });
    }
    [200, 500, 1000, 2000, 3500].forEach(function (t) {
      window.setTimeout(enhanceAll, t);
    });
  }

  window.DiagramZoom = { enhance: enhance, enhanceAll: enhanceAll };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", ready);
  } else {
    ready();
  }
})();
