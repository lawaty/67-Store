/*
 * Mermaid legibility defaults for the M4F docs.
 *
 * Material for MkDocs renders Mermaid itself and hard-codes its own
 * mermaid.initialize({ startOnLoad, themeCSS, sequence }) call - there is
 * no supported configuration hook (verified against the installed Material
 * 9.7.7 bundle). This script therefore wraps mermaid.initialize: whatever
 * configuration Material passes is deep-copied and merged with the defaults
 * below, so Material theming (themeCSS, sequence font sizes) is preserved
 * and our settings are applied on top.
 *
 * The main setting is useMaxWidth: false. Diagrams render at their natural
 * size instead of being squeezed to the page width, so text stays readable;
 * diagram-zoom.js provides pan and zoom for anything that overflows.
 */
(function () {
  "use strict";
  if (typeof window === "undefined" || !window.mermaid) return;

  var defaults = {
    startOnLoad: false,
    themeVariables: {
      fontSize: "16px"
    },
    flowchart: { useMaxWidth: false }, /* also governs C4, which builds on flowchart */
    state: { useMaxWidth: false },
    class: { useMaxWidth: false },
    er: { useMaxWidth: false },
    sequence: { useMaxWidth: false }
  };

  function isPlainObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function deepCopy(value) {
    if (!isPlainObject(value)) return value;
    var out = {};
    for (var key in value) {
      if (Object.prototype.hasOwnProperty.call(value, key)) {
        out[key] = deepCopy(value[key]);
      }
    }
    return out;
  }

  /* Copies `from` into `into`; `from` wins on conflicting keys. */
  function mergeInto(into, from) {
    for (var key in from) {
      if (!Object.prototype.hasOwnProperty.call(from, key)) continue;
      if (isPlainObject(from[key]) && isPlainObject(into[key])) {
        mergeInto(into[key], from[key]);
      } else {
        into[key] = deepCopy(from[key]);
      }
    }
    return into;
  }

  var original = window.mermaid.initialize.bind(window.mermaid);

  window.mermaid.initialize = function (config) {
    var merged = deepCopy(config || {});
    mergeInto(merged, defaults);
    return original(merged);
  };
})();
