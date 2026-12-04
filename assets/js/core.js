/* Casino Night Derby — shared helpers */
(function () {
  "use strict";

  const CND = (window.CND = window.CND || {});

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function pad2(n) {
    return String(n).padStart(2, "0");
  }

  function escapeHTML(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function hash32(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function mulberry32(a) {
    a = a >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function randomSeed() {
    if (window.crypto && window.crypto.getRandomValues) {
      const arr = new Uint32Array(1);
      window.crypto.getRandomValues(arr);
      return arr[0] >>> 0;
    }
    return (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
  }

  function shuffle(list, rng) {
    const out = list.slice();
    const rand = rng || Math.random;
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  function pick(list, rng) {
    const rand = rng || Math.random;
    return list[Math.floor(rand() * list.length)];
  }

  function gumbel(rng) {
    const u = Math.max(1e-9, rng());
    return -Math.log(-Math.log(u));
  }

  function withAlpha(hex, alpha) {
    let value = String(hex || "").replace("#", "");
    if (value.length === 3) {
      value = value
        .split("")
        .map(function (c) {
          return c + c;
        })
        .join("");
    }
    if (value.length !== 6) return "rgba(0,0,0," + alpha + ")";
    const r = parseInt(value.slice(0, 2), 16);
    const g = parseInt(value.slice(2, 4), 16);
    const b = parseInt(value.slice(4, 6), 16);
    return "rgba(" + r + "," + g + "," + b + "," + alpha + ")";
  }

  function setText(el, value) {
    if (el) el.textContent = value == null ? "" : String(value);
  }

  function setHTML(el, value) {
    if (el) el.innerHTML = value;
  }

  function storageGet(key) {
    try {
      const raw = window.localStorage.getItem(key);
      return raw == null ? null : raw;
    } catch (err) {
      return null;
    }
  }

  function storageSet(key, value) {
    try {
      window.localStorage.setItem(key, value);
      return true;
    } catch (err) {
      return false;
    }
  }

  function storageRemove(key) {
    try {
      window.localStorage.removeItem(key);
    } catch (err) {
      /* ignore */
    }
  }

  function debounce(fn, wait) {
    let timer = null;
    return function () {
      const args = arguments;
      const ctx = this;
      window.clearTimeout(timer);
      timer = window.setTimeout(function () {
        fn.apply(ctx, args);
      }, wait);
    };
  }

  function fractionLabel(value) {
    const whole = Math.floor(value);
    const frac = value - whole;
    const map = [
      [0.125, "⅛"],
      [0.25, "¼"],
      [0.375, "⅜"],
      [0.5, "½"],
      [0.625, "⅝"],
      [0.75, "¾"],
      [0.875, "⅞"]
    ];
    let mark = "";
    let best = 0.13;
    for (let i = 0; i < map.length; i++) {
      const diff = Math.abs(frac - map[i][0]);
      if (diff < best) {
        best = diff;
        mark = map[i][1];
      }
    }
    if (!mark) return String(Math.round(value * 10) / 10);
    if (!whole) return mark;
    return whole + mark;
  }

  function formatMargin(seconds) {
    if (!seconds || seconds <= 0.005) return "—";
    if (seconds < 0.035) return "Nose";
    if (seconds < 0.085) return "Head";
    if (seconds < 0.155) return "Neck";
    const lengths = Math.round((seconds / 0.16) * 4) / 4;
    if (lengths < 0.4) return "Neck";
    return fractionLabel(lengths) + " L";
  }

  function formatPayout(multiplier, tickets) {
    return multiplier * tickets;
  }

  function ordinal(n) {
    const value = n % 100;
    if (value >= 11 && value <= 13) return n + "th";
    switch (n % 10) {
      case 1:
        return n + "st";
      case 2:
        return n + "nd";
      case 3:
        return n + "rd";
      default:
        return n + "th";
    }
  }

  function formatDate(ts) {
    try {
      return new Date(ts).toLocaleString(undefined, {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit"
      });
    } catch (err) {
      return "";
    }
  }

  CND.util = {
    clamp,
    lerp,
    pad2,
    escapeHTML,
    hash32,
    mulberry32,
    randomSeed,
    shuffle,
    pick,
    gumbel,
    withAlpha,
    setText,
    setHTML,
    storageGet,
    storageSet,
    storageRemove,
    debounce,
    formatMargin,
    fractionLabel,
    formatPayout,
    ordinal,
    formatDate
  };
})();
