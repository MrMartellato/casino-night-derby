/* Casino Night Derby — race cards, odds and the deterministic race engine */
(function () {
  "use strict";

  const CND = window.CND;
  const U = CND.util;
  const D = CND.data;

  const STATE_VERSION = 1;
  const FIELD_SIZE = 8;
  const CURVE_STEPS = 320;
  const cache = new Map();

  function titleForRace(raceNo) {
    const item = D.raceTitles[(Math.max(1, raceNo) - 1) % D.raceTitles.length];
    return { title: item.title, distance: item.distance };
  }

  function plainTitle(title) {
    return String(title || "").replace(/^the\s+/i, "");
  }

  function createCard(options) {
    const opts = options || {};
    const raceNo = Math.max(1, Number(opts.raceNo) || 1);
    const meta = titleForRace(raceNo);
    const title = opts.title || meta.title;
    const distance = D.distances[opts.distance] ? Number(opts.distance) : meta.distance;
    const seed = (opts.seed != null ? opts.seed : U.randomSeed()) >>> 0;
    const rng = U.mulberry32((seed ^ 0x9e3779b9) >>> 0);

    const names = U.shuffle(D.horseNames, rng);
    const jockeys = U.shuffle(D.jockeys, rng);
    const profile = U.pick(D.oddsProfiles, rng).slice();
    const odds = U.shuffle(profile, rng);

    const horses = [];
    for (let i = 0; i < FIELD_SIZE; i++) {
      horses.push({
        num: i + 1,
        name: names[i],
        jockey: jockeys[i],
        silk: i,
        odds: odds[i],
        coat: i % D.coats.length,
        skin: (i * 3 + 1) % D.skins.length
      });
    }

    return {
      raceNo,
      title,
      distance,
      seed,
      horses,
      phase: "betting",
      startAt: null,
      createdAt: Date.now()
    };
  }

  function createInitialState() {
    return {
      v: STATE_VERSION,
      event: {
        name: D.defaults.eventName,
        tagline: D.defaults.eventTagline
      },
      settings: {
        countdown: D.defaults.countdown
      },
      current: createCard({ raceNo: 1 }),
      history: [],
      updatedAt: Date.now()
    };
  }

  function createNextRace(current, raceNo) {
    const meta = titleForRace(raceNo);
    return createCard({
      raceNo,
      title: meta.title,
      distance: meta.distance
    });
  }

  function remixCurrentCard(current) {
    const next = createCard({
      raceNo: current.raceNo,
      title: current.title,
      distance: current.distance
    });
    return next;
  }

  function sanitizeName(value, max, fallback) {
    const name = String(value == null ? "" : value)
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, max);
    return name || fallback;
  }

  function normalizeState(raw) {
    if (!raw || typeof raw !== "object" || raw.v !== STATE_VERSION) return null;
    if (!raw.current || typeof raw.current !== "object") return null;
    if (!Array.isArray(raw.current.horses) || raw.current.horses.length !== FIELD_SIZE) return null;

    const event = raw.event || {};
    const settings = raw.settings || {};
    const current = raw.current;
    const horses = [];

    for (let i = 0; i < FIELD_SIZE; i++) {
      const h = current.horses[i] || {};
      const num = i + 1;
      const odds = Number(h.odds);
      horses.push({
        num,
        name: sanitizeName(h.name, 30, "Untitled Runner"),
        jockey: sanitizeName(h.jockey, 24, "T. B. D."),
        silk: Number.isFinite(Number(h.silk)) ? U.clamp(Number(h.silk), 0, 7) : i,
        odds: Number.isFinite(odds)
          ? U.clamp(Math.round(odds), D.minOdds, D.maxOdds)
          : 10,
        coat: Number.isFinite(Number(h.coat)) ? U.clamp(Number(h.coat), 0, 7) : i,
        skin: Number.isFinite(Number(h.skin)) ? U.clamp(Number(h.skin), 0, 7) : i % 8
      });
    }

    const distance = D.distances[current.distance] ? Number(current.distance) : 6;
    const startAt = Number(current.startAt);
    let phase = current.phase === "countdown" ? "countdown" : "betting";
    if (phase === "countdown" && !Number.isFinite(startAt)) phase = "betting";

    const history = Array.isArray(raw.history)
      ? raw.history
          .filter(function (item) {
            return item && item.raceNo && item.winner;
          })
          .slice(-60)
          .map(function (item) {
            return {
              raceNo: Number(item.raceNo) || 0,
              title: sanitizeName(item.title, 60, "Race"),
              distance: D.distances[item.distance] ? Number(item.distance) : 6,
              winner: {
                num: Number(item.winner.num) || 1,
                name: sanitizeName(item.winner.name, 30, "Winner"),
                odds: U.clamp(Number(item.winner.odds) || D.minOdds, D.minOdds, D.maxOdds)
              },
              second: sanitizeName(item.second, 30, ""),
              photo: Boolean(item.photo),
              finishedAt: Number(item.finishedAt) || Date.now()
            };
          })
      : [];

    return {
      v: STATE_VERSION,
      event: {
        name: sanitizeName(event.name, 48, D.defaults.eventName),
        tagline: sanitizeName(event.tagline, 64, D.defaults.eventTagline)
      },
      settings: {
        countdown: U.clamp(Number(settings.countdown) || 0, 0, 15)
      },
      current: {
        raceNo: Math.max(1, Number(current.raceNo) || 1),
        title: sanitizeName(current.title, 60, titleForRace(current.raceNo).title),
        distance,
        seed: (Number(current.seed) || U.randomSeed()) >>> 0,
        horses,
        phase,
        startAt: phase === "countdown" ? startAt : null,
        createdAt: Number(current.createdAt) || Date.now()
      },
      history,
      updatedAt: Number(raw.updatedAt) || Date.now()
    };
  }

  function makeCurve(style, rng, shapeScale) {
    const scale = shapeScale == null ? 1 : shapeScale;
    const biasMap = { front: 0.56, stalk: 0.2, even: 0.02, closer: -0.6 };
    const bias = (biasMap[style] != null ? biasMap[style] : 0) * (0.82 + rng() * 0.34) * scale;
    const bumps = [];
    const bumpCount = 1 + (rng() > 0.48 ? 1 : 0);
    for (let b = 0; b < bumpCount; b++) {
      let center = 0.18 + rng() * 0.62;
      if (style === "closer" && b === 0) center = 0.68 + rng() * 0.18;
      if (style === "front" && b === 0) center = 0.1 + rng() * 0.16;
      const width = 0.055 + rng() * 0.1;
      const amount = (0.06 + rng() * 0.14) * (style === "closer" ? 1.1 : 1) * scale;
      bumps.push({ center, width, amount });
    }

    const raw = new Float64Array(CURVE_STEPS + 1);
    let total = 0;
    for (let i = 0; i <= CURVE_STEPS; i++) {
      const s = i / CURVE_STEPS;
      let speed = 1 + bias * (0.5 - s);
      for (let b = 0; b < bumps.length; b++) {
        const bump = bumps[b];
        const z = (s - bump.center) / bump.width;
        speed += bump.amount * Math.exp(-z * z);
      }
      speed = Math.max(0.32, speed);
      if (i > 0) {
        const prevS = (i - 1) / CURVE_STEPS;
        let prevSpeed = 1 + bias * (0.5 - prevS);
        for (let b = 0; b < bumps.length; b++) {
          const bump = bumps[b];
          const z = (prevS - bump.center) / bump.width;
          prevSpeed += bump.amount * Math.exp(-z * z);
        }
        prevSpeed = Math.max(0.32, prevSpeed);
        total += ((prevSpeed + speed) / 2) * (1 / CURVE_STEPS);
      }
      raw[i] = total;
    }

    const curve = new Float32Array(CURVE_STEPS + 1);
    const denominator = raw[CURVE_STEPS] || 1;
    for (let i = 0; i <= CURVE_STEPS; i++) {
      curve[i] = raw[i] / denominator;
    }
    curve[0] = 0;
    curve[CURVE_STEPS] = 1;
    return curve;
  }

  function curveValue(curve, fraction) {
    if (fraction <= 0) return 0;
    if (fraction >= 1) return 1;
    const x = fraction * CURVE_STEPS;
    const i = Math.floor(x);
    const t = x - i;
    return curve[i] + (curve[i + 1] - curve[i]) * t;
  }

  function raceKey(race) {
    return [
      race.seed,
      race.distance,
      race.title,
      race.horses
        .map(function (h) {
          return [h.num, h.name, h.odds, h.jockey].join("~");
        })
        .join("|")
    ].join("::");
  }

  function simulate(race) {
    const key = raceKey(race);
    if (cache.has(key)) return cache.get(key);

    const horses = race.horses;
    const rng = U.mulberry32((race.seed ^ 0x85ebca6b) >>> 0);
    const n = horses.length;
    const beta = 0.94 + rng() * 0.13;
    const scores = horses.map(function (horse) {
      const price = U.clamp(Number(horse.odds) || D.maxOdds, D.minOdds, D.maxOdds);
      const implied = Math.pow(1 / price, beta);
      return Math.log(implied) + U.gumbel(rng);
    });

    const order = horses
      .map(function (_, index) {
        return index;
      })
      .sort(function (a, b) {
        return scores[b] - scores[a];
      });

    const distanceInfo = D.distances[race.distance] || D.distances[6];
    const baseTime = distanceInfo.baseTime * (0.955 + rng() * 0.09);
    const photoWanted = rng() < 0.19;
    const times = new Array(n);
    times[order[0]] = baseTime;

    let cursor = baseTime;
    for (let pos = 1; pos < n; pos++) {
      let gap;
      if (pos === 1) {
        gap = photoWanted ? 0.035 + rng() * 0.095 : 0.17 + rng() * 0.34;
      } else {
        gap = 0.06 + Math.pow(rng(), 1.8) * 0.42;
      }
      cursor += gap;
      times[order[pos]] = cursor;
    }

    const gaps = new Array(n);
    for (let pos = 1; pos < n; pos++) {
      gaps[pos] = times[order[pos]] - times[order[pos - 1]];
    }
    const spread = times[order[n - 1]] - baseTime;
    const maxSpread = 2.15;
    if (spread > maxSpread) {
      const factor = maxSpread / spread;
      cursor = baseTime;
      for (let pos = 1; pos < n; pos++) {
        cursor += gaps[pos] * factor;
        times[order[pos]] = cursor;
      }
    }

    const winnerTime = times[order[0]];
    const lastTime = times[order[n - 1]];
    const secondGap = times[order[1]] - times[order[0]];
    const photo = secondGap < 0.145;

    const styleOptions = ["front", "stalk", "closer", "even"];
    const styles = new Array(n);
    const curves = new Array(n);
    const rankOf = new Map();
    order.forEach(function (index, rank) {
      rankOf.set(index, rank);
    });

    for (let i = 0; i < n; i++) {
      const rank = rankOf.get(i);
      let style;
      if (rank < 3) {
        style = styleOptions[Math.floor(rng() * styleOptions.length)];
      } else if (rank < 6) {
        style = styleOptions[Math.floor(rng() * 3)];
      } else {
        style = rng() < 0.55 ? "front" : rng() < 0.5 ? "even" : "stalk";
      }
      const marginFraction = (times[i] - winnerTime) / Math.max(1, winnerTime);
      const rankScale = rank < 3 ? 1 : rank < 6 ? 0.72 : 0.42;
      const marginScale = 1 / (1 + 16 * marginFraction);
      styles[i] = style;
      curves[i] = makeCurve(style, rng, rankScale * marginScale);
    }

    function progressAt(index, seconds) {
      const finish = times[index];
      if (seconds <= 0) return 0;
      if (seconds >= finish) return 1;
      return curveValue(curves[index], seconds / finish);
    }

    function standingsAt(seconds) {
      return horses
        .map(function (_, index) {
          return {
            index,
            progress: progressAt(index, seconds),
            time: times[index]
          };
        })
        .sort(function (a, b) {
          if (Math.abs(a.progress - b.progress) < 1e-7) return a.time - b.time;
          return b.progress - a.progress;
        });
    }

    const callouts = [];
    function addCallout(at, text) {
      if (!text) return;
      const last = callouts[callouts.length - 1];
      if (last && last.text === text) return;
      callouts.push({ at: Math.max(0, at), text });
    }

    const startStanding = standingsAt(Math.max(0.35, winnerTime * 0.06));
    addCallout(0.35, "And they're off in the " + plainTitle(race.title) + "!");

    const earlyTime = winnerTime * 0.19;
    const early = standingsAt(earlyTime);
    const earlyLeader = horses[early[0].index];
    const earlySecond = horses[early[1].index];
    addCallout(earlyTime, earlyLeader.name + " sets the early pace, with " + earlySecond.name + " in close pursuit.");

    const halfTime = winnerTime * 0.46;
    const half = standingsAt(halfTime);
    addCallout(
      halfTime,
      horses[half[0].index].name + " leads " + horses[half[1].index].name + " as they reach the halfway call."
    );

    const moveFromTime = winnerTime * 0.54;
    const moveToTime = winnerTime * 0.68;
    const before = standingsAt(moveFromTime);
    const after = standingsAt(moveToTime);
    const beforeRank = new Map();
    before.forEach(function (row, i) {
      beforeRank.set(row.index, i + 1);
    });
    let moverIndex = after[0].index;
    let biggestGain = 0;
    after.forEach(function (row, i) {
      const gained = (beforeRank.get(row.index) || 8) - (i + 1);
      if (gained > biggestGain) {
        biggestGain = gained;
        moverIndex = row.index;
      }
    });
    const mover = horses[moverIndex];
    if (biggestGain >= 2) {
      addCallout(moveToTime, mover.name + " is making a big move on the outside!");
    } else if (after[0].index !== half[0].index) {
      addCallout(moveToTime, horses[after[0].index].name + " takes over at the three-eighths pole!");
    } else {
      addCallout(moveToTime, horses[after[0].index].name + " still calls the tune with " + horses[after[1].index].name + " stalking.");
    }

    const stretchTime = winnerTime * 0.84;
    const stretch = standingsAt(stretchTime);
    const stretchGap = stretch[0].progress - stretch[1].progress;
    if (stretchGap < 0.009) {
      addCallout(
        stretchTime,
        "It's a blanket finish — " + horses[stretch[0].index].name + " and " + horses[stretch[1].index].name + " are locked together!"
      );
    } else {
      addCallout(
        stretchTime,
        horses[stretch[0].index].name + " kicks for home with " + horses[stretch[1].index].name + " giving chase!"
      );
    }

    const winner = horses[order[0]];
    const place = horses[order[1]];
    if (photo) {
      addCallout(
        winnerTime + 0.25,
        winner.name + " and " + place.name + " hit the line together — photo finish!"
      );
    } else {
      addCallout(winnerTime + 0.25, winner.name + " wins the " + plainTitle(race.title) + "!");
    }

    const margins = new Array(n);
    for (let i = 0; i < n; i++) {
      margins[i] = times[i] - winnerTime;
    }

    const result = {
      key,
      order,
      times,
      margins,
      styles,
      curves,
      winnerTime,
      lastTime,
      secondGap,
      photo,
      revealAt: lastTime + (photo ? 4.0 : 1.8),
      callouts,
      progressAt,
      standingsAt,
      winnerIndex: order[0],
      placeIndex: order[1]
    };

    if (cache.size > 30) {
      const firstKey = cache.keys().next().value;
      cache.delete(firstKey);
    }
    cache.set(key, result);
    return result;
  }

  function simulateCurrent(state) {
    return simulate(state.current);
  }

  function stakesForOdds() {
    return [1, 2, 5, 10, 20];
  }

  function makeHistoryEntry(race, result) {
    const winner = race.horses[result.winnerIndex];
    const second = race.horses[result.placeIndex];
    return {
      raceNo: race.raceNo,
      title: race.title,
      distance: race.distance,
      winner: {
        num: winner.num,
        name: winner.name,
        odds: winner.odds
      },
      second: second ? second.name : "",
      photo: result.photo,
      finishedAt: Date.now()
    };
  }

  CND.sim = {
    FIELD_SIZE,
    STATE_VERSION,
    titleForRace,
    plainTitle,
    createCard,
    createInitialState,
    createNextRace,
    remixCurrentCard,
    normalizeState,
    simulate,
    simulateCurrent,
    stakesForOdds,
    makeHistoryEntry,
    curveValue
  };
})();
