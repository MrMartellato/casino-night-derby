/* Casino Night Derby — interface, operator room and race-day orchestration */
(function () {
  "use strict";

  const CND = window.CND;
  const D = CND.data;
  const U = CND.util;
  const S = CND.sim;
  const Sound = CND.Sound;

  const STATE_KEY = "cnd_state_v1";
  const SOUND_KEY = "cnd_sound_v1";
  const CHANNEL_NAME = "cnd_state_v1";
  const params = new URLSearchParams(window.location.search);
  const isDisplayMode = params.get("display") === "1";
  const body = document.body;

  const $ = (selector, root) => (root || document).querySelector(selector);
  const $$ = (selector, root) => Array.from((root || document).querySelectorAll(selector));

  const els = {};
  let state;
  let channel = null;
  let renderer = null;

  let phase = "betting";
  let lastPhase = null;
  let officeOpen = false;
  let officeTab = "control";
  let previousFocus = null;
  let soundEnabled = isDisplayMode ? false : U.storageGet(SOUND_KEY) !== "0";

  let lastBoardKey = "";
  let lastCountdownValue = null;
  let lastCallText = "";
  let callTimer = null;
  let goTimer = null;
  let confettiKey = "";
  let crowdSwelled = false;
  let confirmResolver = null;

  body.dataset.display = isDisplayMode ? "true" : "false";

  const ICONS = {
    display:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4.5" width="18" height="12.5" rx="1.2"/><path d="M8 20h8M12 17v3"/></svg>',
    fullscreen:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
    print:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 8V3h10v5"/><rect x="4" y="8" width="16" height="9" rx="1.2"/><path d="M7 14h10v7H7z"/><path d="M17 11h.01"/></svg>',
    sound:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h3.5L13 19V5L7.5 9H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>',
    muted:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h3.5L13 19V5L7.5 9H4z"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5"/></svg>',
    export:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M7.5 10.5 12 15l4.5-4.5"/><path d="M4 17v3h16v-3"/></svg>',
    lock:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="1.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>',
    dice:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 1 0 .7 4.8"/><path d="M20 4v7h-7"/></svg>',
    shuffle:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7h3.5c4.5 0 4.5 10 9 10H21"/><path d="M18 14l3 3-3 3"/><path d="M3 17h3.5c1.3 0 2.3-.5 3.2-1.4M14.3 8.4c1-.9 2-1.4 3.2-1.4H21"/><path d="m18 4 3 3-3 3"/></svg>'
  };

  /* ------------------------------------------------------------------------
     Boot / storage / cross-window sync
     ------------------------------------------------------------------------ */

  function readState() {
    const raw = U.storageGet(STATE_KEY);
    if (raw) {
      try {
        const normalized = S.normalizeState(JSON.parse(raw));
        if (normalized) return normalized;
      } catch (err) {
        /* corrupt state — fall through to a fresh event */
      }
    }
    const fresh = S.createInitialState();
    U.storageSet(STATE_KEY, JSON.stringify(fresh));
    return fresh;
  }

  function commit() {
    state.updatedAt = Math.max(Date.now(), (Number(state.updatedAt) || 0) + 1);
    U.storageSet(STATE_KEY, JSON.stringify(state));
    if (channel) {
      try {
        channel.postMessage({ type: "state", state: state });
      } catch (err) {
        /* ignore */
      }
    }
  }

  function applyRemoteState(incoming) {
    const normalized = S.normalizeState(incoming);
    if (!normalized) return;
    if (normalized.updatedAt <= (Number(state.updatedAt) || 0)) return;
    state = normalized;
    lastBoardKey = "";
    renderBranding();
    renderBettingBoard(true);
    renderRaceChrome();
    if (officeOpen) renderOffice();
  }

  function setupSync() {
    try {
      channel = new BroadcastChannel(CHANNEL_NAME);
      channel.onmessage = function (event) {
        if (!event.data || event.data.type !== "state") return;
        applyRemoteState(event.data.state);
      };
    } catch (err) {
      channel = null;
    }

    window.addEventListener("storage", function (event) {
      if (event.key !== STATE_KEY || !event.newValue) return;
      try {
        applyRemoteState(JSON.parse(event.newValue));
      } catch (err) {
        /* ignore */
      }
    });
  }

  /* ------------------------------------------------------------------------
     Small render helpers
     ------------------------------------------------------------------------ */

  function getSilk(horse) {
    return D.silks[((Number(horse.silk) || 0) % D.silks.length + D.silks.length) % D.silks.length];
  }

  function silkVars(silk) {
    return (
      "--silk:" +
      silk.primary +
      ";--silk-2:" +
      silk.secondary +
      ";--silk-text:" +
      silk.numberColor
    );
  }

  function silkSvg(silk, uid) {
    const clip = "silk-clip-" + uid;
    let pattern = "";
    if (silk.pattern === "sash") {
      pattern =
        '<path d="M2 32 L40 7" stroke="' +
        silk.secondary +
        '" stroke-width="7" fill="none"/>';
    } else if (silk.pattern === "stripes") {
      pattern =
        '<rect x="16" y="8" width="3.2" height="28" fill="' +
        silk.secondary +
        '"/><rect x="23" y="8" width="3.2" height="28" fill="' +
        silk.secondary +
        '"/><rect x="30" y="8" width="3.2" height="28" fill="' +
        silk.secondary +
        '"/>';
    } else if (silk.pattern === "hoops") {
      pattern =
        '<rect x="8" y="16" width="28" height="3" fill="' +
        silk.secondary +
        '"/><rect x="8" y="23" width="28" height="3" fill="' +
        silk.secondary +
        '"/><rect x="8" y="30" width="28" height="3" fill="' +
        silk.secondary +
        '"/>';
    } else if (silk.pattern === "halves") {
      pattern = '<rect x="22" y="8" width="14" height="28" fill="' + silk.secondary + '"/>';
    } else if (silk.pattern === "quarters") {
      pattern =
        '<rect x="22" y="8" width="14" height="14" fill="' +
        silk.secondary +
        '"/><rect x="8" y="22" width="14" height="14" fill="' +
        silk.secondary +
        '"/>';
    } else if (silk.pattern === "chevron") {
      pattern =
        '<path d="M8 22 L22 16 L36 22" stroke="' +
        silk.secondary +
        '" stroke-width="4" fill="none"/><path d="M8 29 L22 23 L36 29" stroke="' +
        silk.secondary +
        '" stroke-width="4" fill="none"/>';
    } else if (silk.pattern === "stars") {
      pattern =
        '<circle cx="16" cy="18" r="1.7" fill="' +
        silk.secondary +
        '"/><circle cx="25" cy="24" r="1.3" fill="' +
        silk.secondary +
        '"/><circle cx="31" cy="17" r="1.5" fill="' +
        silk.secondary +
        '"/>';
    } else {
      pattern = '<rect x="8" y="29" width="28" height="2.6" fill="' + silk.secondary + '"/>';
    }

    return (
      '<svg class="silk-icon" viewBox="0 0 44 44" width="34" height="34" aria-hidden="true">' +
      '<defs><clipPath id="' +
      clip +
      '"><path d="M14 12 L30 12 L33 34 L11 34 Z"/></clipPath></defs>' +
      '<path d="M14 14 L5 18 L3 26 L8 30 L12 23 Z" fill="' +
      silk.secondary +
      '" stroke="rgba(0,0,0,.16)" stroke-width=".7"/>' +
      '<path d="M30 14 L39 18 L41 26 L36 30 L32 23 Z" fill="' +
      silk.secondary +
      '" stroke="rgba(0,0,0,.16)" stroke-width=".7"/>' +
      '<path d="M14 12 L30 12 L33 34 L11 34 Z" fill="' +
      silk.primary +
      '" stroke="rgba(0,0,0,.16)" stroke-width=".8"/>' +
      '<g clip-path="url(#' +
      clip +
      ')">' +
      pattern +
      '</g>' +
      '<path d="M17 12 Q22 17 27 12" fill="none" stroke="' +
      silk.secondary +
      '" stroke-width="1.8"/>' +
      '<path d="M11 34 L33 34" stroke="rgba(0,0,0,.2)" stroke-width=".8"/>' +
      "</svg>"
    );
  }

  function oddsOptions(current) {
    const values = D.oddsChoices.slice();
    if (current && !values.includes(Number(current))) values.push(Number(current));
    values.sort(function (a, b) {
      return a - b;
    });
    return values
      .map(function (value) {
        return (
          '<option value="' +
          value +
          '"' +
          (Number(value) === Number(current) ? " selected" : "") +
          ">×" +
          value +
          "</option>"
        );
      })
      .join("");
  }

  function countdownSeconds() {
    return U.clamp(Number(state.settings.countdown) || 0, 0, 15);
  }

  function currentDistance() {
    return D.distances[state.current.distance] || D.distances[6];
  }

  function getPhase(now) {
    const c = state.current;
    if (c.phase !== "countdown" || !Number.isFinite(Number(c.startAt))) {
      return { phase: "betting", elapsed: 0, sim: null };
    }
    const sim = S.simulateCurrent(state);
    const elapsed = (Number(now == null ? Date.now() : now) - Number(c.startAt)) / 1000;
    if (elapsed < 0) {
      return { phase: "countdown", elapsed: elapsed, sim: sim };
    }
    if (elapsed >= sim.revealAt) {
      return { phase: "results", elapsed: elapsed, sim: sim };
    }
    if (sim.photo && elapsed >= sim.winnerTime + 0.58) {
      return { phase: "photo", elapsed: elapsed, sim: sim };
    }
    return { phase: "racing", elapsed: elapsed, sim: sim };
  }

  function phaseLabel(p) {
    switch (p) {
      case "betting":
        return "Betting open";
      case "countdown":
        return "Betting closed";
      case "racing":
        return "Race in progress";
      case "photo":
        return "Photo finish";
      case "results":
        return "Official result";
      default:
        return p;
    }
  }

  function raceLiveLabel(p) {
    switch (p) {
      case "countdown":
        return "Betting closed";
      case "racing":
        return "Live";
      case "photo":
        return "Photo finish";
      case "results":
        return "Official";
      default:
        return "Live";
    }
  }

  function setRaceCall(text, immediate) {
    if (!text || text === lastCallText) return;
    lastCallText = text;
    const el = els.racecallText;
    if (!el) return;
    window.clearTimeout(callTimer);
    if (immediate) {
      el.textContent = text;
      el.classList.remove("is-updating");
      return;
    }
    el.classList.add("is-updating");
    callTimer = window.setTimeout(function () {
      el.textContent = text;
      el.classList.remove("is-updating");
    }, 110);
  }

  function toast(message) {
    if (!message) return;
    const node = document.createElement("div");
    node.className = "toast";
    node.textContent = message;
    els.toastStack.appendChild(node);
    while (els.toastStack.children.length > 3) {
      els.toastStack.removeChild(els.toastStack.firstElementChild);
    }
    window.setTimeout(function () {
      node.classList.add("is-out");
      window.setTimeout(function () {
        if (node.parentNode) node.parentNode.removeChild(node);
      }, 280);
    }, 3000);
  }

  /* ------------------------------------------------------------------------
     Brand / betting board / race chrome
     ------------------------------------------------------------------------ */

  function renderBranding() {
    U.setText(els.eventName, state.event.name);
    U.setText(els.eventTagline, state.event.tagline);
    document.title = state.event.name + " | " + state.event.tagline;
  }

  function renderBettingBoard(force) {
    const race = state.current;
    const dist = currentDistance();
    U.setText(els.heroRaceNo, U.pad2(race.raceNo));
    U.setText(els.heroDistance, dist.label);
    U.setText(els.betTitle, race.title);

    const key = JSON.stringify({
      raceNo: race.raceNo,
      title: race.title,
      distance: race.distance,
      horses: race.horses.map(function (h) {
        return [h.num, h.name, h.jockey, h.odds, h.silk];
      })
    });
    if (!force && key === lastBoardKey) return;
    lastBoardKey = key;

    const html = race.horses
      .map(function (horse) {
        const silk = getSilk(horse);
        const uid = race.seed + "-" + horse.num;
        return (
          '<article class="horse-card" data-num="' +
          horse.num +
          '" style="' +
          silkVars(silk) +
          '">' +
          '<div class="card-main">' +
          '<div class="card-top">' +
          '<span class="gate-number">' +
          horse.num +
          "</span>" +
          silkSvg(silk, uid) +
          '<span class="silk-name">' +
          U.escapeHTML(silk.name) +
          "</span>" +
          "</div>" +
          '<div class="horse-body">' +
          '<h2 class="horse-name">' +
          U.escapeHTML(horse.name) +
          "</h2>" +
          '<p class="horse-meta">' +
          U.escapeHTML(horse.jockey) +
          '<span class="sep">·</span> Win bet' +
          "</p>" +
          "</div>" +
          '<div class="card-foot">' +
          "<span>Ticket wager</span>" +
          "<span>Win only</span>" +
          "</div>" +
          '<span class="card-watermark" aria-hidden="true">' +
          horse.num +
          "</span>" +
          "</div>" +
          '<div class="odds-panel">' +
          '<span class="odds-overline">Win pays</span>' +
          '<div class="odds-mult"><span class="odds-times">×</span><span class="odds-num">' +
          horse.odds +
          "</span></div>" +
          '<span class="odds-label">' +
          horse.odds +
          " tickets per 1</span>" +
          '<span class="odds-panel-rule" aria-hidden="true"></span>' +
          '<span class="odds-return">1 → ' +
          horse.odds +
          "</span>" +
          "</div>" +
          "</article>"
        );
      })
      .join("");

    els.grid.innerHTML = html;
  }

  function renderRaceChrome() {
    const race = state.current;
    const dist = currentDistance();
    U.setText(els.barRaceNo, String(race.raceNo));
    U.setText(els.barTitle, race.title);
    U.setText(els.barMeta, dist.label + " · " + race.horses.length + " Runners");
    U.setText(els.racecallMeta, dist.short + " · " + race.horses.length + " runners");
  }

  /* ------------------------------------------------------------------------
     Results
     ------------------------------------------------------------------------ */

  function buildResults() {
    if (!els.resultsPanel) return;
    const race = state.current;
    const sim = S.simulateCurrent(state);
    const dist = currentDistance();
    const winner = race.horses[sim.winnerIndex];
    const winSilk = getSilk(winner);
    const stakes = S.stakesForOdds();
    const payoutCells = stakes
      .map(function (stake) {
        return (
          '<div class="payout-cell"><span>' +
          stake +
          " ticket" +
          (stake > 1 ? "s" : "") +
          "</span><strong>" +
          stake * winner.odds +
          "</strong></div>"
        );
      })
      .join("");

    const rows = sim.order
      .map(function (index, pos) {
        const horse = race.horses[index];
        const silk = getSilk(horse);
        const place = pos + 1;
        const isWinner = pos === 0;
        let rowClass = "order-row";
        if (isWinner) rowClass += " is-winner";
        else if (pos === 1) rowClass += " is-place";
        const margin = isWinner ? "—" : U.formatMargin(sim.margins[index]);
        return (
          '<div class="' +
          rowClass +
          '" role="row">' +
          '<span class="order-place" role="cell">' +
          place +
          "</span>" +
          '<span class="order-horse" role="cell">' +
          '<span class="order-gate" style="background:' +
          silk.primary +
          ";color:" +
          silk.numberColor +
          '">' +
          horse.num +
          "</span>" +
          '<span class="order-name">' +
          U.escapeHTML(horse.name) +
          "</span>" +
          "</span>" +
          '<span class="order-margin" role="cell">' +
          margin +
          "</span>" +
          '<span class="order-odds" role="cell">' +
          horse.odds +
          "<span>×</span></span>" +
          "</div>"
        );
      })
      .join("");

    const photoTag = sim.photo
      ? '<span class="photo-tag">Won in a photo finish</span>'
      : "";

    els.resultsPanel.innerHTML =
      '<div class="results-head">' +
      "<div>" +
      '<p class="eyebrow">Race ' +
      race.raceNo +
      " · " +
      U.escapeHTML(dist.label) +
      " · " +
      race.horses.length +
      " runners</p>" +
      "<h2>Official Result</h2>" +
      "</div>" +
      '<div class="results-head-right">' +
      photoTag +
      '<div class="official-stamp" aria-label="Official result">Official</div>' +
      "</div>" +
      "</div>" +
      '<div class="results-body">' +
      '<section class="winner-card" aria-label="Winning horse">' +
      '<p class="eyebrow">Winning runner</p>' +
      '<div class="winner-top">' +
      '<div class="winner-number" style="--silk:' +
      winSilk.primary +
      ";--silk-text:" +
      winSilk.numberColor +
      '">' +
      winner.num +
      "</div>" +
      "<div>" +
      '<h3 class="winner-name">' +
      U.escapeHTML(winner.name) +
      "</h3>" +
      '<p class="winner-jockey">' +
      U.escapeHTML(winner.jockey) +
      " · Gate " +
      winner.num +
      "</p>" +
      "</div>" +
      "</div>" +
      '<div class="winner-pay">' +
      '<span class="winner-pay-label">Win pays<span>per winning ticket</span></span>' +
      "<strong>×" +
      winner.odds +
      "</strong>" +
      '<span class="winner-pay-note">1 ticket returns ' +
      winner.odds +
      "<br>at the cashier</span>" +
      "</div>" +
      '<div class="payout-quick">' +
      '<div class="payout-quick-label"><span>Quick pay table</span><span>stake → return</span></div>' +
      '<div class="payout-grid">' +
      payoutCells +
      "</div>" +
      "</div>" +
      '<p class="winner-foot">Payouts are made in event tickets only. Tickets have no cash value.</p>' +
      "</section>" +
      '<section class="order-card" aria-label="Full order of finish">' +
      '<div class="order-head" role="row">' +
      "<span>Fin</span><span>Horse</span><span>Behind</span><span>Odds</span>" +
      "</div>" +
      '<div class="order-list" role="table" aria-label="Order of finish">' +
      rows +
      "</div>" +
      "</section>" +
      "</div>" +
      '<div class="results-foot"><span><strong>Winning tickets are paid at the cashier.</strong> Thanks for playing.</span><span>Next race to follow · Race ' +
      (race.raceNo + 1) +
      "</span></div>";

    renderConfetti(String(race.raceNo) + "-" + race.seed);
  }

  function renderConfetti(key) {
    if (!els.confetti || confettiKey === key) return;
    confettiKey = key;
    const colors = ["#e7ce8c", "#d8b662", "#f5edd9", "#b62b36", "#4f9a77", "#c39a45"];
    let html = "";
    for (let i = 0; i < 34; i++) {
      const x = Math.round(Math.random() * 100);
      const w = 4 + Math.round(Math.random() * 6);
      const h = 7 + Math.round(Math.random() * 12);
      const dur = (2.8 + Math.random() * 2.4).toFixed(2);
      const delay = (Math.random() * 0.7).toFixed(2);
      const drift = Math.round((Math.random() * 2 - 1) * 160);
      const rot = Math.round(Math.random() * 360);
      html +=
        '<span class="confetti-piece" style="--x:' +
        x +
        "%;--w:" +
        w +
        "px;--h:" +
        h +
        "px;--dur:" +
        dur +
        "s;--delay:" +
        delay +
        "s;--drift:" +
        drift +
        "px;--rot:" +
        rot +
        "deg;--color:" +
        colors[i % colors.length] +
        ';"></span>';
    }
    els.confetti.innerHTML = html;
  }

  /* ------------------------------------------------------------------------
     Phase transitions
     ------------------------------------------------------------------------ */

  function enterPhase(nextPhase, derived, initial) {
    phase = nextPhase;
    body.dataset.phase = nextPhase;

    if (nextPhase === "betting") {
      els.viewBetting.hidden = false;
      els.viewRace.hidden = true;
      els.countdownOverlay.hidden = true;
      els.photoOverlay.hidden = true;
      els.resultsOverlay.hidden = true;
      renderBettingBoard(true);
      if (!initial) window.scrollTo({ top: 0, behavior: "auto" });
      Sound.quiet();
    } else {
      els.viewBetting.hidden = true;
      els.viewRace.hidden = false;
      renderRaceChrome();
    }

    U.setText(els.statusText, phaseLabel(nextPhase));
    U.setText(els.raceLiveText, raceLiveLabel(nextPhase));
    els.statusPill.dataset.phase = nextPhase;

    if (nextPhase === "countdown") {
      els.countdownOverlay.hidden = false;
      els.photoOverlay.hidden = true;
      els.resultsOverlay.hidden = true;
      lastCountdownValue = null;
      const total = countdownSeconds();
      const span = els.countdownNumber.querySelector("span");
      if (span) span.textContent = String(Math.max(0, Math.ceil(total)));
      $$("i", els.startLights).forEach(function (lamp) {
        lamp.classList.remove("is-lit");
      });
      setRaceCall("The field is at the gate for the " + S.plainTitle(state.current.title) + ".", true);
    }

    if (nextPhase === "racing") {
      els.countdownOverlay.hidden = true;
      els.photoOverlay.hidden = true;
      els.resultsOverlay.hidden = true;
      crowdSwelled = false;
      if (renderer) renderer.lastFrozenKey = "";
      setRaceCall("And they're off!", true);
      if (!initial) {
        showGoFlash();
        Sound.go();
      }
    }

    if (nextPhase === "photo") {
      els.countdownOverlay.hidden = true;
      els.photoOverlay.hidden = false;
      els.resultsOverlay.hidden = true;
      setRaceCall("The finish is too close to call — the stewards are checking the photo.", true);
      if (derived && derived.sim) Sound.setCrowd(0.13);
    }

    if (nextPhase === "results") {
      els.countdownOverlay.hidden = true;
      els.photoOverlay.hidden = true;
      els.resultsOverlay.hidden = false;
      buildResults();
      if (derived && derived.sim) {
        const winner = state.current.horses[derived.sim.winnerIndex];
        setRaceCall(
          "Official result — " + winner.name + " wins the " + S.plainTitle(state.current.title) + ".",
          true
        );
        if (!initial) Sound.finish(Boolean(derived.sim.photo));
      }
      if (els.resultsPanel) {
        const scrollable = els.resultsOverlay;
        if (scrollable) scrollable.scrollTop = 0;
      }
    }

    if (officeOpen) renderOffice();
    lastPhase = nextPhase;
  }

  function showGoFlash() {
    if (!els.goFlash) return;
    els.goFlash.classList.remove("is-showing");
    void els.goFlash.offsetWidth;
    els.goFlash.classList.add("is-showing");
    window.clearTimeout(goTimer);
    goTimer = window.setTimeout(function () {
      els.goFlash.classList.remove("is-showing");
    }, 1100);
  }

  /* ------------------------------------------------------------------------
     Race-day loop
     ------------------------------------------------------------------------ */

  function updateLive(derived, now, rafTime) {
    if (derived.phase === "countdown") {
      const remaining = Math.max(0, Math.ceil((Number(state.current.startAt) - now) / 1000));
      if (remaining !== lastCountdownValue) {
        lastCountdownValue = remaining;
        const span = els.countdownNumber.querySelector("span");
        if (span) span.textContent = String(remaining);
        els.countdownNumber.classList.remove("is-tick");
        void els.countdownNumber.offsetWidth;
        els.countdownNumber.classList.add("is-tick");
        const total = Math.max(1, countdownSeconds());
        const progress = U.clamp(1 - remaining / total, 0, 1);
        const lit = Math.min(5, Math.floor(progress * 5));
        $$("i", els.startLights).forEach(function (lamp, index) {
          lamp.classList.toggle("is-lit", index < lit);
        });
        if (remaining > 0 && remaining <= 3) Sound.tick(remaining === 1);
      }
      updateOfficeLive("Starting in " + remaining + "s");
      return;
    }

    if (derived.phase === "racing" && derived.sim) {
      const sim = derived.sim;
      let call = "And they're off!";
      for (let i = 0; i < sim.callouts.length; i++) {
        if (sim.callouts[i].at <= derived.elapsed) call = sim.callouts[i].text;
      }
      setRaceCall(call);
      if (!crowdSwelled && derived.elapsed >= sim.winnerTime * 0.82) {
        crowdSwelled = true;
        Sound.setCrowd(0.12);
      }
      updateOfficeLive("Race underway · result in a few seconds");
      return;
    }

    if (derived.phase === "photo") {
      updateOfficeLive("Checking the photo finish");
      return;
    }

    if (derived.phase === "results") {
      updateOfficeLive("Official result ready");
      if (Sound.enabled && !crowdSwelled) {
        crowdSwelled = true;
        Sound.setCrowd(0.02);
      }
    }
  }

  function updateOfficeLive(text) {
    if (!officeOpen) return;
    const node = document.getElementById("office-live");
    if (node && node.textContent !== text) node.textContent = text;
  }

  function loop(rafTime) {
    window.requestAnimationFrame(loop);
    const now = Date.now();
    const derived = getPhase(now);
    if (derived.phase !== lastPhase) {
      enterPhase(derived.phase, derived, lastPhase === null);
    }

    updateLive(derived, now, rafTime);

    if (derived.phase === "countdown" && derived.sim) {
      renderer.draw(state.current, derived.sim, 0, {
        mode: "countdown",
        clock: rafTime / 1000
      });
    } else if ((derived.phase === "racing" || derived.phase === "photo") && derived.sim) {
      renderer.draw(state.current, derived.sim, derived.elapsed, {
        mode: "race",
        clock: rafTime / 1000
      });
    } else if (derived.phase === "results" && derived.sim) {
      // The result card sits over a frozen final frame; draw once on entry.
      if (lastPhase === "results" && !els.resultsOverlay.hidden) {
        if (!renderer.lastFrozenKey || renderer.lastFrozenKey !== derived.sim.key) {
          renderer.lastFrozenKey = derived.sim.key;
          renderer.draw(state.current, derived.sim, derived.sim.revealAt, {
            mode: "race",
            clock: 0
          });
        }
      }
    }
  }

  /* ------------------------------------------------------------------------
     Office: build
     ------------------------------------------------------------------------ */

  function renderOffice() {
    if (!els.officeBody) return;
    const derived = getPhase(Date.now());
    const race = state.current;
    const dist = currentDistance();
    const sim = derived.sim;
    const locked = derived.phase !== "betting";
    const disabledAttr = locked ? "disabled" : "";
    const countdown = countdownSeconds();

    let winnerLine = "";
    if (derived.phase === "results" && sim) {
      const winner = race.horses[sim.winnerIndex];
      winnerLine =
        "Winner: <strong>" +
        U.escapeHTML(winner.name) +
        "</strong> at ×" +
        winner.odds +
        ". Winning tickets pay " +
        winner.odds +
        " per ticket.";
    }

    const statusSub =
      derived.phase === "betting"
        ? "Betting is open. Start the race when the windows are ready."
        : derived.phase === "countdown"
          ? "Betting is closed. The field is at the gate."
          : derived.phase === "racing"
            ? "The race is underway. Results will appear automatically."
            : derived.phase === "photo"
              ? "The stewards are reviewing a photo finish."
              : winnerLine || "The result is official.";

    const liveText =
      derived.phase === "betting"
        ? "Waiting for the betting windows"
        : derived.phase === "countdown"
          ? "Starting shortly"
          : derived.phase === "racing"
            ? "Race underway"
            : derived.phase === "photo"
              ? "Checking the photo finish"
              : "Result ready";

    let actions = "";
    if (derived.phase === "betting") {
      actions =
        '<button class="btn btn-primary" type="button" data-action="start">Start race<small>' +
        (countdown > 0
          ? "Closes betting · " + countdown + "-second countdown"
          : "Starts immediately") +
        "</small></button>";
    } else if (derived.phase === "countdown") {
      actions =
        '<button class="btn btn-primary" type="button" data-action="start-now">Start now<small>Skip the remaining countdown</small></button>' +
        '<button class="btn btn-quiet" type="button" data-action="cancel-start">Cancel start<small>Reopen betting with this card</small></button>';
    } else if (derived.phase === "racing" || derived.phase === "photo") {
      actions =
        '<button class="btn btn-secondary" type="button" disabled>Race in progress<small>Results appear automatically</small></button>' +
        '<button class="btn btn-danger" type="button" data-action="abort">Abort and reopen betting<small>Recovery option only · asks to confirm</small></button>';
    } else {
      actions =
        '<button class="btn btn-primary" type="button" data-action="next">Next race<small>Log this result and open Race ' +
        (race.raceNo + 1) +
        "</small></button>";
    }

    const displayQuick = isDisplayMode
      ? ""
      : '<button class="office-quick" type="button" data-action="display">' +
        ICONS.display +
        "<span>Open display window</span></button>";
    const fullscreenLabel = document.fullscreenElement ? "Exit fullscreen" : "Fullscreen";
    const soundLabel = soundEnabled ? "Mute sound" : "Enable sound";
    const quickGrid =
      '<div class="office-quick-grid">' +
      displayQuick +
      '<button class="office-quick" type="button" data-action="fullscreen">' +
      ICONS.fullscreen +
      "<span>" +
      fullscreenLabel +
      "</span></button>" +
      '<button class="office-quick" type="button" data-action="mute">' +
      (soundEnabled ? ICONS.sound : ICONS.muted) +
      "<span>" +
      soundLabel +
      "</span></button>" +
      '<button class="office-quick" type="button" data-action="print">' +
      ICONS.print +
      "<span>Print race card</span></button>" +
      "</div>";

    const controlHTML =
      '<div class="office-status">' +
      '<span class="office-status-tag">' +
      U.escapeHTML(phaseLabel(derived.phase)) +
      "</span>" +
      '<p class="office-status-main" id="office-status-main">Race ' +
      race.raceNo +
      " · " +
      U.escapeHTML(race.title) +
      "</p>" +
      '<p class="office-status-sub">' +
      statusSub +
      "</p>" +
      '<span class="office-live" id="office-live">' +
      liveText +
      "</span>" +
      "</div>" +
      '<div class="action-stack">' +
      actions +
      "</div>" +
      quickGrid +
      '<p class="office-note"><strong>One browser, two windows.</strong> Open the display window and put it on the projector. Both windows share the same race and stay in sync. The office closes itself when the race begins.</p>' +
      '<div class="office-section">' +
      '<p class="office-section-title">The card <span>Race ' +
      race.raceNo +
      "</span></p>" +
      '<div class="office-kv">' +
      "<span>Distance</span><strong>" +
      U.escapeHTML(dist.label) +
      "</strong>" +
      "<span>Runners</span><strong>" +
      race.horses.length +
      "</strong>" +
      "<span>Betting</span><strong>Win only · fixed multiplier</strong>" +
      "<span>Countdown</span><strong>" +
      (countdown > 0 ? countdown + " seconds" : "Immediate") +
      "</strong>" +
      "</div>" +
      "</div>" +
      '<div class="office-section">' +
      '<p class="office-section-title">Run of show</p>' +
      "<ol class=\"run-sheet\">" +
      "<li><strong>Set the card.</strong> Use the Card tab to change names, odds and the race title.</li>" +
      "<li><strong>Open the windows.</strong> Students wager physical tickets on a horse to win.</li>" +
      "<li><strong>Run the race.</strong> Press Start Race when the windows are clear.</li>" +
      "<li><strong>Pay the winners.</strong> The result screen shows the multiplier and a quick pay table.</li>" +
      "<li><strong>Next race.</strong> Press Next Race to log the result and open the next card.</li>" +
      "</ol>" +
      "</div>" +
      '<div class="office-keys"><span><span class="kbd">O</span>office</span><span><span class="kbd">F</span>fullscreen</span><span><span class="kbd">M</span>sound</span></div>' +
      '<p class="small-print">All outcomes are simulated. No real-money wagering is handled by this site. Physical tickets have no cash value.</p>';

    const distanceOptions = Object.keys(D.distances)
      .map(function (key) {
        return (
          '<option value="' +
          key +
          '"' +
          (Number(key) === Number(race.distance) ? " selected" : "") +
          ">" +
          U.escapeHTML(D.distances[key].label) +
          "</option>"
        );
      })
      .join("");

    const cardRows = race.horses
      .map(function (horse, index) {
        const silk = getSilk(horse);
        return (
          '<div class="card-row" style="' +
          silkVars(silk) +
          '">' +
          '<span class="card-row-gate">' +
          horse.num +
          "</span>" +
          '<div class="horse-editor-wrap">' +
          '<input class="horse-editor-name" type="text" maxlength="30" value="' +
          U.escapeHTML(horse.name) +
          '" data-field="horse-name" data-index="' +
          index +
          '" aria-label="Gate ' +
          horse.num +
          " name\" " +
          disabledAttr +
          ">" +
          '<p class="horse-editor-meta">' +
          U.escapeHTML(horse.jockey) +
          " · " +
          U.escapeHTML(silk.name) +
          "</p>" +
          "</div>" +
          '<select class="horse-editor-odds" data-field="horse-odds" data-index="' +
          index +
          '" aria-label="Gate ' +
          horse.num +
          " odds\" " +
          disabledAttr +
          ">" +
          oddsOptions(horse.odds) +
          "</select>" +
          '<button class="icon-btn" type="button" data-action="reroll" data-index="' +
          index +
          '" title="Reroll name" aria-label="Reroll gate ' +
          horse.num +
          " name\" " +
          disabledAttr +
          ">" +
          ICONS.dice +
          "</button>" +
          "</div>"
        );
      })
      .join("");

    const lockedNote = locked
      ? '<div class="locked-note">' +
        ICONS.lock +
        "<span>The card is locked while the countdown or race is under way. Use Next Race after the result to prepare a fresh card.</span></div>"
      : "";

    const cardHTML =
      '<p class="office-section-title">Race card editor <span>Before the start</span></p>' +
      lockedNote +
      '<div class="field"><label for="field-race-title">Race title</label><input id="field-race-title" type="text" maxlength="60" value="' +
      U.escapeHTML(race.title) +
      '" data-field="race-title" ' +
      disabledAttr +
      "></div>" +
      '<div class="field-row">' +
      '<div class="field"><label for="field-distance">Distance</label><select id="field-distance" data-field="distance" ' +
      disabledAttr +
      ">" +
      distanceOptions +
      "</select></div>" +
      '<div class="field"><label>Gate order</label><input value="' +
      race.horses.length +
      ' runners" disabled></div>' +
      "</div>" +
      '<div class="office-section-title" style="margin-top:16px">Runners <span>Odds = return per ticket</span></div>' +
      '<div class="card-editor">' +
      cardRows +
      "</div>" +
      '<div class="editor-rail">' +
      '<button class="btn btn-secondary" type="button" data-action="shuffle" ' +
      disabledAttr +
      ">" +
      '<span style="display:inline-flex;align-items:center;gap:6px">' +
      ICONS.shuffle +
      "Shuffle field</span></button>" +
      '<button class="btn btn-secondary" type="button" data-action="print" ' +
      disabledAttr +
      ">Print card</button>" +
      "</div>" +
      '<p class="form-hint">Odds are whole-ticket multipliers from ×3 to ×12 (maximum ×12). A ×4 horse returns 4 tickets for every 1 ticket wagered, including the stake. Edit the card before betting begins; changing odds after wagers are placed is not recommended.</p>';

    const countdownValues = [0, 3, 5, 10];
    if (!countdownValues.includes(countdown)) countdownValues.push(countdown);
    countdownValues.sort(function (a, b) {
      return a - b;
    });
    const countdownOptions = countdownValues
      .map(function (value) {
        return (
          '<option value="' +
          value +
          '"' +
          (Number(value) === countdown ? " selected" : "") +
          ">" +
          (value === 0 ? "Immediate" : value + " seconds") +
          "</option>"
        );
      })
      .join("");

    const eventHTML =
      '<p class="office-section-title">Event identity <span>Shown on air</span></p>' +
      '<div class="field"><label for="field-event-name">Event name</label><input id="field-event-name" type="text" maxlength="48" value="' +
      U.escapeHTML(state.event.name) +
      '" data-field="event-name"></div>' +
      '<div class="field"><label for="field-event-tagline">Tagline</label><input id="field-event-tagline" type="text" maxlength="64" value="' +
      U.escapeHTML(state.event.tagline) +
      '" data-field="event-tagline"></div>' +
      '<div class="field"><label for="field-countdown">Starting countdown</label><select id="field-countdown" data-field="countdown">' +
      countdownOptions +
      "</select></div>" +
      '<p class="form-hint">The countdown is the pause between pressing Start Race and the gates opening. Use 0 for an immediate start.</p>' +
      '<div class="office-section">' +
      '<p class="office-section-title">Sound & screen <span>This window</span></p>' +
      '<div class="office-quick-grid" style="margin-top:0">' +
      '<button class="office-quick" type="button" data-action="mute">' +
      (soundEnabled ? ICONS.sound : ICONS.muted) +
      "<span>" +
      soundLabel +
      "</span></button>" +
      '<button class="office-quick" type="button" data-action="fullscreen">' +
      ICONS.fullscreen +
      "<span>" +
      fullscreenLabel +
      "</span></button>" +
      "</div>" +
      '<p class="form-hint">The display window opens muted to avoid doubled audio. The operator window can carry the sound, or unmute the display from its own header.</p>' +
      "</div>" +
      '<div class="office-section">' +
      '<p class="office-section-title">Projector</p>' +
      '<p class="form-hint">Open a display window on a second screen, drag it to the projector and press <span class="kbd">F</span>. The operator can keep this office on the laptop screen. If you use one screen, the office closes when the race starts.</p>' +
      "</div>" +
      '<div class="danger-zone">' +
      '<p class="office-section-title">Reset</p>' +
      '<button class="btn btn-danger" type="button" data-action="reset">Reset the night<small>Clear the current race and race log</small></button>' +
      '<p class="small-print">Event name, tagline and countdown are kept. The race log is cleared.</p>' +
      "</div>";

    const history = state.history.slice().reverse();
    const logItems = history
      .map(function (item) {
        const distLabel = D.distances[item.distance] ? D.distances[item.distance].label : "";
        return (
          '<div class="log-item">' +
          '<div class="log-item-head"><span>Race ' +
          item.raceNo +
          " · " +
          U.escapeHTML(item.title) +
          "</span><span>" +
          U.escapeHTML(U.formatDate(item.finishedAt)) +
          "</span></div>" +
          '<p class="log-item-win">' +
          U.escapeHTML(item.winner.name) +
          " <span>×" +
          item.winner.odds +
          "</span></p>" +
          '<p class="log-item-meta">' +
          (item.second ? "Second: " + U.escapeHTML(item.second) + " · " : "") +
          U.escapeHTML(distLabel) +
          (item.photo ? " · photo finish" : "") +
          "</p>" +
          "</div>"
        );
      })
      .join("");

    const currentResultNote =
      derived.phase === "results"
        ? '<div class="locked-note">' +
          ICONS.lock +
          "<span>Race " +
          race.raceNo +
          " will be added to the log when you press Next Race.</span></div>"
        : "";

    const logHTML =
      currentResultNote +
      (history.length
        ? '<div class="log-list">' + logItems + "</div>"
        : '<div class="log-empty"><strong>No races logged yet</strong>Results are written here each time you press Next Race.</div>') +
      '<div class="editor-rail"><button class="btn btn-secondary" type="button" data-action="export" ' +
      (history.length ? "" : "disabled") +
      '><span class="btn-icon-label">' +
      ICONS.export +
      " Export race log (CSV)</span></button></div>" +
      '<p class="small-print">The log is stored in this browser. Export a CSV after the event for your records.</p>';

    els.panelControl.innerHTML = controlHTML;
    els.panelCard.innerHTML = cardHTML;
    els.panelEvent.innerHTML = eventHTML;
    els.panelLog.innerHTML = logHTML;
    setOfficeTab(officeTab, true);
  }

  function setOfficeTab(tab, silent) {
    if (!["control", "card", "event", "log"].includes(tab)) tab = "control";
    officeTab = tab;
    $$(".office-tab", els.office).forEach(function (button) {
      const selected = button.dataset.tab === tab;
      button.classList.toggle("is-active", selected);
      button.setAttribute("aria-selected", selected ? "true" : "false");
      button.tabIndex = selected ? 0 : -1;
    });
    $$("[data-tab-panel]", els.office).forEach(function (panel) {
      panel.hidden = panel.dataset.tabPanel !== tab;
    });
    if (tab === "card" && !silent) {
      const title = $("#field-race-title");
      if (title) title.focus();
    }
  }

  /* ------------------------------------------------------------------------
     Office: open / close
     ------------------------------------------------------------------------ */

  function openOffice(tab) {
    if (tab) officeTab = tab;
    renderOffice();
    officeOpen = true;
    previousFocus = document.activeElement;
    document.body.classList.add("office-open");
    els.officeBackdrop.hidden = false;
    requestAnimationFrame(function () {
      els.officeBackdrop.classList.add("is-open");
    });
    els.office.classList.add("is-open");
    els.office.setAttribute("aria-hidden", "false");
    els.btnOffice.setAttribute("aria-expanded", "true");
    window.setTimeout(function () {
      const close = $("#office-close");
      if (close) close.focus({ preventScroll: true });
    }, 60);
  }

  function closeOffice(returnFocus) {
    if (!officeOpen) return;
    const active = document.activeElement;
    if (active && els.office.contains(active) && typeof active.blur === "function") {
      active.blur();
    }
    officeOpen = false;
    document.body.classList.remove("office-open");
    els.office.classList.remove("is-open");
    els.officeBackdrop.classList.remove("is-open");
    els.office.setAttribute("aria-hidden", "true");
    els.btnOffice.setAttribute("aria-expanded", "false");
    window.setTimeout(function () {
      if (!officeOpen) els.officeBackdrop.hidden = true;
    }, 320);
    if (returnFocus !== false && !isDisplayMode) {
      const target = previousFocus && document.contains(previousFocus) ? previousFocus : els.btnOffice;
      if (target && target.focus) {
        try {
          target.focus({ preventScroll: true });
        } catch (err) {
          /* ignore */
        }
      }
    }
  }

  /* ------------------------------------------------------------------------
     Actions
     ------------------------------------------------------------------------ */

  function beginRace() {
    if (getPhase(Date.now()).phase !== "betting") return;
    if (soundEnabled) Sound.setEnabled(true);
    const countdown = countdownSeconds();
    state.current.phase = "countdown";
    state.current.startAt = Date.now() + countdown * 1000;
    lastCountdownValue = null;
    lastCallText = "";
    crowdSwelled = false;
    renderer.lastFrozenKey = "";
    commit();
    closeOffice(true);
  }

  function startNow() {
    if (getPhase(Date.now()).phase !== "countdown") return;
    if (soundEnabled) Sound.setEnabled(true);
    state.current.phase = "countdown";
    state.current.startAt = Date.now();
    lastCountdownValue = null;
    crowdSwelled = false;
    renderer.lastFrozenKey = "";
    commit();
    closeOffice(true);
  }

  function cancelStart() {
    if (getPhase(Date.now()).phase !== "countdown") return;
    state.current.phase = "betting";
    state.current.startAt = null;
    lastCallText = "";
    Sound.quiet();
    commit();
    renderOffice();
  }

  async function abortRace() {
    if (!["racing", "photo", "countdown"].includes(getPhase(Date.now()).phase)) return;
    const ok = await askConfirm({
      title: "Abort this race?",
      message:
        "The race will stop and betting will reopen with the same card. This result will not be logged. Use this only if something has gone wrong.",
      confirmLabel: "Abort race",
      danger: true
    });
    if (!ok) return;
    const stillLive = ["racing", "photo", "countdown"].includes(getPhase(Date.now()).phase);
    if (!stillLive) {
      toast("That race has already finished");
      return;
    }
    state.current.phase = "betting";
    state.current.startAt = null;
    lastCallText = "";
    Sound.quiet();
    commit();
    renderOffice();
  }

  function nextRace() {
    const derived = getPhase(Date.now());
    if (derived.phase !== "results" || !derived.sim) return;
    const entry = S.makeHistoryEntry(state.current, derived.sim);
    state.history.push(entry);
    state.history = state.history.slice(-60);
    const nextNo = state.current.raceNo + 1;
    state.current = S.createNextRace(state.current, nextNo);
    lastBoardKey = "";
    lastCountdownValue = null;
    lastCallText = "";
    confettiKey = "";
    crowdSwelled = false;
    Sound.quiet();
    commit();
    closeOffice(true);
    toast("Race " + nextNo + " card is open for betting");
  }

  async function shuffleField() {
    if (getPhase(Date.now()).phase !== "betting") return;
    const ok = await askConfirm({
      title: "Shuffle the field?",
      message:
        "This replaces all eight runners and their posted odds. Do this before wagers are placed; any physical bets already written for the old card stay on the old card.",
      confirmLabel: "Shuffle field"
    });
    if (!ok) return;
    if (getPhase(Date.now()).phase !== "betting") {
      toast("The card is locked while the race is under way");
      renderOffice();
      return;
    }
    state.current = S.remixCurrentCard(state.current);
    lastBoardKey = "";
    renderer.lastFrozenKey = "";
    commit();
    renderBettingBoard(true);
    renderRaceChrome();
    renderOffice();
    toast("A fresh field is on the board");
  }

  async function resetEvent() {
    const ok = await askConfirm({
      title: "Reset the night?",
      message:
        "This clears the current race and the full race log, and returns to a fresh Race 1. Your event name, tagline and countdown settings are kept.",
      confirmLabel: "Reset event",
      danger: true
    });
    if (!ok) return;
    const fresh = S.createInitialState();
    fresh.event = { name: state.event.name, tagline: state.event.tagline };
    fresh.settings = { countdown: state.settings.countdown };
    state = fresh;
    lastBoardKey = "";
    lastCountdownValue = null;
    lastCallText = "";
    confettiKey = "";
    crowdSwelled = false;
    renderer.lastFrozenKey = "";
    Sound.quiet();
    commit();
    renderBranding();
    renderBettingBoard(true);
    renderRaceChrome();
    renderOffice();
    toast("Event reset · Race 1 is ready");
  }

  function toggleSound() {
    soundEnabled = !soundEnabled;
    U.storageSet(SOUND_KEY, soundEnabled ? "1" : "0");
    Sound.setEnabled(soundEnabled);
    updateSoundUI();
    if (officeOpen) renderOffice();
    toast(soundEnabled ? "Sound on" : "Sound muted");
  }

  function updateSoundUI() {
    body.dataset.muted = soundEnabled ? "false" : "true";
    if (!els.btnSound) return;
    els.btnSound.setAttribute("aria-label", soundEnabled ? "Mute sound" : "Enable sound");
    els.btnSound.setAttribute("title", soundEnabled ? "Mute sound (M)" : "Enable sound (M)");
    els.btnSound.setAttribute("aria-pressed", soundEnabled ? "true" : "false");
  }

  function openDisplayWindow() {
    const url = new URL(window.location.href);
    url.search = "?display=1";
    url.hash = "";
    const win = window.open(url.toString(), "cnd-display", "popup=yes,width=1600,height=900");
    if (!win) {
      toast("Pop-up blocked — allow pop-ups and try again");
      return;
    }
    try {
      win.focus();
    } catch (err) {
      /* ignore */
    }
    toast("Display window opened · press F there for fullscreen");
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      const request = document.documentElement.requestFullscreen;
      if (!request) {
        toast("Fullscreen is not available in this browser");
        return;
      }
      document.documentElement.requestFullscreen().catch(function () {
        toast("Fullscreen was blocked by the browser");
      });
    } else {
      document.exitFullscreen().catch(function () {});
    }
  }

  function rerollHorse(index) {
    if (getPhase(Date.now()).phase !== "betting") return;
    const race = state.current;
    if (!race.horses[index]) return;
    const usedNames = new Set(
      race.horses.map(function (horse) {
        return horse.name;
      })
    );
    const available = D.horseNames.filter(function (name) {
      return !usedNames.has(name);
    });
    const nextName = U.pick(available.length ? available : D.horseNames);
    const currentJockey = race.horses[index].jockey;
    let nextJockey = currentJockey;
    let guard = 0;
    while (nextJockey === currentJockey && guard < 20) {
      nextJockey = U.pick(D.jockeys);
      guard++;
    }
    race.horses[index].name = nextName;
    race.horses[index].jockey = nextJockey;
    lastBoardKey = "";
    commit();
    renderBettingBoard(true);
    renderRaceChrome();
    renderOffice();
    toast("Gate " + race.horses[index].num + " has a new runner");
  }

  function exportHistory() {
    if (!state.history.length) {
      toast("There are no logged races yet");
      return;
    }
    const rows = [
      ["Race", "Title", "Distance", "Winner Gate", "Winner", "Odds", "Second", "Photo Finish", "Logged"]
    ];
    state.history.forEach(function (item) {
      const dist = D.distances[item.distance] ? D.distances[item.distance].label : "";
      rows.push([
        item.raceNo,
        item.title,
        dist,
        item.winner.num,
        item.winner.name,
        item.winner.odds,
        item.second,
        item.photo ? "Yes" : "No",
        new Date(item.finishedAt).toISOString()
      ]);
    });
    const csv = rows
      .map(function (row) {
        return row
          .map(function (value) {
            return '"' + String(value == null ? "" : value).replace(/"/g, '""') + '"';
          })
          .join(",");
      })
      .join("\r\n");
    const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "casino-night-derby-results.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1000);
    toast("Race log exported");
  }

  /* ------------------------------------------------------------------------
     Print sheet
     ------------------------------------------------------------------------ */

  function printRaceCard() {
    const race = state.current;
    const dist = currentDistance();
    const dateText = new Date().toLocaleString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit"
    });
    const rows = race.horses
      .map(function (horse) {
        const silk = getSilk(horse);
        return (
          "<tr>" +
          '<td><span class="print-gate" style="background:' +
          silk.primary +
          ";color:" +
          silk.numberColor +
          '">' +
          horse.num +
          "</span></td>" +
          "<td>" +
          '<span class="print-swatch" style="background:linear-gradient(90deg,' +
          silk.primary +
          " 0 68%," +
          silk.secondary +
          ' 68% 100%)"></span>' +
          '<span class="print-horse">' +
          U.escapeHTML(horse.name) +
          "</span>" +
          '<span class="print-jockey">' +
          U.escapeHTML(horse.jockey) +
          "</span>" +
          "</td>" +
          '<td class="print-odds">×' +
          horse.odds +
          "</td>" +
          '<td class="print-odds">' +
          horse.odds +
          "</td>" +
          "</tr>"
        );
      })
      .join("");

    els.printSheet.innerHTML =
      '<div class="print-inner">' +
      '<div class="print-topline"><div><div class="print-brand">' +
      U.escapeHTML(state.event.name) +
      "</div><div>" +
      U.escapeHTML(state.event.tagline) +
      "</div></div><div>" +
      U.escapeHTML(dateText) +
      "</div></div>" +
      '<p class="print-kicker">Official race card · Win betting</p>' +
      "<h1>Race " +
      race.raceNo +
      " — " +
      U.escapeHTML(race.title) +
      "</h1>" +
      '<div class="print-meta"><span><strong>' +
      U.escapeHTML(dist.label) +
      "</strong> distance</span><span><strong>" +
      race.horses.length +
      "</strong> runners</span><span><strong>Win only</strong> one winning horse</span><span><strong>Payout</strong> posted multiplier</span></div>" +
      "<table>" +
      "<thead><tr><th>Gate</th><th>Horse & jockey</th><th style=\"text-align:right\">Odds</th><th style=\"text-align:right\">Returns per 1</th></tr></thead>" +
      "<tbody>" +
      rows +
      "</tbody>" +
      "</table>" +
      '<div class="print-instructions"><strong>How it works:</strong> Choose one horse to win. Hand your physical tickets to the betting window. If your runner wins, you receive tickets equal to your stake multiplied by the posted multiplier. For example, 2 tickets on a ×4 horse returns 8 tickets. Winning tickets are paid at the cashier.</div>' +
      '<div class="print-foot"><div><strong>' +
      U.escapeHTML(state.event.name) +
      '</strong><br>For entertainment only. No real money. Tickets have no cash value.</div><div style="text-align:right">Post time: when the bell rings<br>Win bets only · Payouts at the cashier</div></div>' +
      '<div class="print-checkers"></div>' +
      "</div>";

    window.setTimeout(function () {
      try {
        window.print();
      } catch (err) {
        toast("The print dialog could not be opened");
      }
    }, 80);
  }

  /* ------------------------------------------------------------------------
     Confirm modal
     ------------------------------------------------------------------------ */

  function askConfirm(options) {
    return new Promise(function (resolve) {
      if (confirmResolver) {
        const old = confirmResolver;
        confirmResolver = null;
        old(false);
      }
      confirmResolver = resolve;
      U.setText(els.confirmTitle, options.title || "Please confirm");
      U.setText(els.confirmMessage, options.message || "");
      U.setText(els.confirmOk, options.confirmLabel || "Confirm");
      els.confirmOk.className = "btn " + (options.danger ? "btn-danger" : "btn-primary");
      els.confirmLayer.hidden = false;
      requestAnimationFrame(function () {
        els.confirmCancel.focus({ preventScroll: true });
      });
    });
  }

  function resolveConfirm(value) {
    if (els.confirmLayer.hidden) return;
    els.confirmLayer.hidden = true;
    const resolve = confirmResolver;
    confirmResolver = null;
    if (resolve) resolve(value);
    if (officeOpen) {
      const close = $("#office-close");
      if (close) close.focus({ preventScroll: true });
    }
  }

  /* ------------------------------------------------------------------------
     Office events
     ------------------------------------------------------------------------ */

  function handleOfficeAction(action, button) {
    switch (action) {
      case "start":
        beginRace();
        break;
      case "start-now":
        startNow();
        break;
      case "cancel-start":
        cancelStart();
        break;
      case "abort":
        abortRace();
        break;
      case "next":
        nextRace();
        break;
      case "print":
        printRaceCard();
        break;
      case "display":
        openDisplayWindow();
        break;
      case "fullscreen":
        toggleFullscreen();
        break;
      case "mute":
        toggleSound();
        break;
      case "shuffle":
        shuffleField();
        break;
      case "reset":
        resetEvent();
        break;
      case "export":
        exportHistory();
        break;
      case "reroll":
        rerollHorse(Number(button.dataset.index));
        break;
      default:
        break;
    }
  }

  function handleOfficeField(field) {
    const name = field.dataset.field;
    const derived = getPhase(Date.now());
    const isCardField = ["race-title", "distance", "horse-name", "horse-odds"].includes(name);
    if (isCardField && derived.phase !== "betting") {
      renderOffice();
      return;
    }

    if (name === "event-name") {
      const value = String(field.value || "").trim().slice(0, 48) || D.defaults.eventName;
      field.value = value;
      state.event.name = value;
      commit();
      renderBranding();
      return;
    }

    if (name === "event-tagline") {
      const value = String(field.value || "").trim().slice(0, 64) || D.defaults.eventTagline;
      field.value = value;
      state.event.tagline = value;
      commit();
      renderBranding();
      return;
    }

    if (name === "countdown") {
      state.settings.countdown = U.clamp(Number(field.value) || 0, 0, 15);
      commit();
      return;
    }

    if (name === "race-title") {
      const value = String(field.value || "").trim().slice(0, 60) || state.current.title;
      field.value = value;
      state.current.title = value;
      lastBoardKey = "";
      commit();
      renderBettingBoard(true);
      renderRaceChrome();
      return;
    }

    if (name === "distance") {
      const value = Number(field.value);
      if (!D.distances[value]) return;
      state.current.distance = value;
      lastBoardKey = "";
      commit();
      renderBettingBoard(true);
      renderRaceChrome();
      return;
    }

    if (name === "horse-name") {
      const index = Number(field.dataset.index);
      const horse = state.current.horses[index];
      if (!horse) return;
      const value = String(field.value || "").trim().slice(0, 30) || horse.name;
      field.value = value;
      horse.name = value;
      lastBoardKey = "";
      commit();
      renderBettingBoard(true);
      return;
    }

    if (name === "horse-odds") {
      const index = Number(field.dataset.index);
      const horse = state.current.horses[index];
      if (!horse) return;
      const value = U.clamp(
        Math.round(Number(field.value) || horse.odds),
        D.minOdds,
        D.maxOdds
      );
      horse.odds = value;
      field.value = String(value);
      lastBoardKey = "";
      commit();
      renderBettingBoard(true);
      return;
    }
  }

  function bindOfficeEvents() {
    els.officeTabs.addEventListener("click", function (event) {
      const button = event.target.closest("[data-tab]");
      if (!button) return;
      setOfficeTab(button.dataset.tab);
    });

    els.officeBody.addEventListener("click", function (event) {
      const button = event.target.closest("[data-action]");
      if (!button) return;
      event.preventDefault();
      handleOfficeAction(button.dataset.action, button);
    });

    els.officeBody.addEventListener("change", function (event) {
      const field = event.target.closest("[data-field]");
      if (!field) return;
      handleOfficeField(field);
    });

    els.officeBody.addEventListener("keydown", function (event) {
      if (event.key !== "Enter") return;
      const field = event.target.closest("input[data-field]");
      if (!field) return;
      event.preventDefault();
      field.blur();
    });

    $("#office-close").addEventListener("click", function () {
      closeOffice(true);
    });

    els.officeBackdrop.addEventListener("click", function () {
      closeOffice(true);
    });
  }

  /* ------------------------------------------------------------------------
     Keyboard / global events
     ------------------------------------------------------------------------ */

  function isTypingTarget(target) {
    if (!target) return false;
    const tag = target.tagName;
    return tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA" || target.isContentEditable;
  }

  function bindKeyboard() {
    document.addEventListener("keydown", function (event) {
      if (event.defaultPrevented) return;
      if (event.key === "Escape") {
        if (!els.confirmLayer.hidden) {
          event.preventDefault();
          resolveConfirm(false);
          return;
        }
        if (officeOpen) {
          event.preventDefault();
          closeOffice(true);
        }
        return;
      }
      if (isTypingTarget(event.target)) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key === "o") {
        event.preventDefault();
        if (officeOpen) closeOffice(true);
        else openOffice();
      } else if (key === "f") {
        event.preventDefault();
        toggleFullscreen();
      } else if (key === "m") {
        event.preventDefault();
        toggleSound();
      }
    });
  }

  /* ------------------------------------------------------------------------
     Init
     ------------------------------------------------------------------------ */

  function cacheElements() {
    const ids = [
      "event-name",
      "event-tagline",
      "status-pill",
      "status-text",
      "btn-sound",
      "btn-office",
      "office-backdrop",
      "office",
      "office-close",
      "office-tabs",
      "office-body",
      "view-betting",
      "view-race",
      "horse-grid",
      "hero-race-no",
      "hero-distance",
      "bet-race-title",
      "bar-race-no",
      "bar-title",
      "bar-meta",
      "race-live",
      "race-live-text",
      "racecall-text",
      "racecall-meta",
      "track",
      "track-wrap",
      "countdown-overlay",
      "countdown-number",
      "start-lights",
      "go-flash",
      "photo-overlay",
      "results-overlay",
      "results-panel",
      "confetti",
      "office",
      "confirm-layer",
      "confirm-title",
      "confirm-message",
      "confirm-cancel",
      "confirm-ok",
      "toast-stack",
      "print-sheet"
    ];
    ids.forEach(function (id) {
      const el = document.getElementById(id);
      if (el) els[id.replace(/-([a-z])/g, function (_, c) { return c.toUpperCase(); })] = el;
    });
    els.grid = document.getElementById("horse-grid");
    els.panelControl = $('[data-tab-panel="control"]');
    els.panelCard = $('[data-tab-panel="card"]');
    els.panelEvent = $('[data-tab-panel="event"]');
    els.panelLog = $('[data-tab-panel="log"]');
  }

  function bindStaticEvents() {
    els.btnOffice.addEventListener("click", function () {
      if (officeOpen) closeOffice(true);
      else openOffice();
    });
    els.btnSound.addEventListener("click", function () {
      if (!soundEnabled) Sound.ensure();
      toggleSound();
    });
    els.confirmCancel.addEventListener("click", function () {
      resolveConfirm(false);
    });
    els.confirmOk.addEventListener("click", function () {
      resolveConfirm(true);
    });
    els.confirmLayer.addEventListener("click", function (event) {
      if (event.target === els.confirmLayer) resolveConfirm(false);
    });
    document.addEventListener("fullscreenchange", function () {
      if (officeOpen) renderOffice();
    });
    window.addEventListener("beforeunload", function () {
      Sound.quiet();
    });
    window.addEventListener("resize", function () {
      if (renderer) renderer.invalidate();
    });
  }

  function init() {
    cacheElements();
    state = readState();
    if (getPhase(Date.now()).phase === "betting") {
      els.viewBetting.hidden = false;
      els.viewRace.hidden = true;
    } else {
      els.viewBetting.hidden = true;
      els.viewRace.hidden = false;
    }

    renderer = new CND.TrackRenderer(els.track);
    updateSoundUI();
    renderBranding();
    renderBettingBoard(true);
    renderRaceChrome();
    renderOffice();
    bindStaticEvents();
    bindOfficeEvents();
    bindKeyboard();
    setupSync();

    const derived = getPhase(Date.now());
    enterPhase(derived.phase, derived, true);
    window.requestAnimationFrame(loop);

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        renderer.invalidate();
      });
    }
  }

  init();
})();
