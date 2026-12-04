/* Casino Night Derby — canvas racecourse renderer */
(function () {
  "use strict";

  const CND = window.CND;
  const U = CND.util;
  const D = CND.data;
  const TAU = Math.PI * 2;

  function roundedRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }

  function fitText(ctx, text, maxWidth, size, family, weight) {
    let fontSize = size;
    ctx.font = weight + " " + fontSize + "px " + family;
    while (ctx.measureText(text).width > maxWidth && fontSize > 10) {
      fontSize -= 0.5;
      ctx.font = weight + " " + fontSize + "px " + family;
    }
    if (ctx.measureText(text).width <= maxWidth) return text;
    let clipped = text;
    while (clipped.length > 2 && ctx.measureText(clipped + "…").width > maxWidth) {
      clipped = clipped.slice(0, -1);
    }
    return clipped + "…";
  }

  function drawLeg(ctx, hipX, hipY, phase, offset, front, coat, sock, alpha, idle, liftBase) {
    const swing = idle ? Math.sin(phase + offset) * 0.35 : Math.sin(phase + offset);
    const lift = idle ? 0 : Math.max(0, Math.sin(phase + offset + 0.8)) * liftBase;
    const reach = front ? 8.5 : 9.5;
    const kneeX = hipX + swing * reach;
    const kneeY = hipY + 14 - lift * 0.18;
    const fetlockX = kneeX + swing * 7 + (front ? 4 : -4);
    const fetlockY = Math.min(-3, kneeY + 13 - lift * 0.55);
    const hoofX = fetlockX + (front ? 2 : -3);
    const hoofY = Math.max(-1.5, Math.min(0, fetlockY + 3 - lift));

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // upper leg
    ctx.strokeStyle = coat.body;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.quadraticCurveTo(kneeX - swing * 2, hipY + 8, kneeX, kneeY);
    ctx.stroke();

    // lower leg / sock
    ctx.strokeStyle = sock || coat.body;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(kneeX, kneeY);
    ctx.quadraticCurveTo(fetlockX, kneeY + 8, fetlockX, fetlockY);
    ctx.stroke();

    // hoof
    ctx.strokeStyle = "#211b15";
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(fetlockX, fetlockY);
    ctx.lineTo(hoofX, hoofY);
    ctx.stroke();

    ctx.restore();
  }

  function drawHorse(ctx, x, groundY, scale, horse, silk, coat, phase, options) {
    const opts = options || {};
    const idle = Boolean(opts.idle);
    const bob = idle ? Math.sin(phase * 0.8) * 0.5 : Math.sin(phase * 2) * 1.15;

    // ground shadow (not bobbing)
    ctx.save();
    ctx.translate(x, groundY);
    ctx.scale(scale, scale);
    ctx.fillStyle = "rgba(1, 10, 7, 0.32)";
    ctx.beginPath();
    ctx.ellipse(-5, 2, 39, 5.2, 0, 0, TAU);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(x, groundY + bob);
    ctx.scale(scale, scale);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    const bodyColor = coat.body;
    const maneColor = coat.mane;
    const sockColor = coat.sock;

    // far legs
    drawLeg(ctx, -18, -29, phase, 2.4, false, coat, null, 0.55, idle, 5.5);
    drawLeg(ctx, 14, -31, phase, 5.1, true, coat, sockColor, 0.55, idle, 6);

    // tail
    const tailSwing = idle ? Math.sin(phase * 0.6) * 2 : Math.sin(phase * 1.15) * 4;
    ctx.strokeStyle = maneColor;
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(-39, -48);
    ctx.bezierCurveTo(-50, -46 + tailSwing, -54, -35 - tailSwing, -65, -37 + tailSwing * 0.6);
    ctx.stroke();
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-40, -45);
    ctx.bezierCurveTo(-52, -39 - tailSwing, -58, -26, -69, -25 + tailSwing * 0.4);
    ctx.stroke();
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-40, -42);
    ctx.bezierCurveTo(-51, -32, -55, -21, -63, -16 - tailSwing * 0.3);
    ctx.stroke();

    // body
    const bodyGradient = ctx.createLinearGradient(0, -60, 0, -18);
    bodyGradient.addColorStop(0, bodyColor);
    bodyGradient.addColorStop(1, U.withAlpha(bodyColor, 0.86));
    ctx.fillStyle = bodyGradient;
    ctx.beginPath();
    ctx.moveTo(-42, -47);
    ctx.bezierCurveTo(-50, -35, -44, -21, -26, -20);
    ctx.bezierCurveTo(-8, -18, 16, -23, 29, -30);
    ctx.bezierCurveTo(39, -36, 38, -49, 28, -54);
    ctx.bezierCurveTo(13, -60, -14, -61, -42, -47);
    ctx.closePath();
    ctx.fill();

    // hindquarter highlight
    ctx.fillStyle = "rgba(255,255,255,0.07)";
    ctx.beginPath();
    ctx.ellipse(-23, -45, 14, 8, -0.25, 0, TAU);
    ctx.fill();

    // neck
    ctx.fillStyle = bodyGradient;
    ctx.beginPath();
    ctx.moveTo(18, -49);
    ctx.bezierCurveTo(25, -62, 30, -72, 40, -78);
    ctx.lineTo(51, -76);
    ctx.bezierCurveTo(62, -74, 67, -66, 63, -60);
    ctx.bezierCurveTo(58, -56, 52, -60, 48, -64);
    ctx.lineTo(43, -65);
    ctx.bezierCurveTo(37, -57, 33, -47, 30, -37);
    ctx.bezierCurveTo(26, -41, 21, -46, 18, -49);
    ctx.closePath();
    ctx.fill();

    // ears
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.moveTo(40, -77);
    ctx.lineTo(37, -85);
    ctx.lineTo(45, -80);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(46, -78);
    ctx.lineTo(47, -86);
    ctx.lineTo(52, -80);
    ctx.closePath();
    ctx.fill();

    // mane
    ctx.strokeStyle = maneColor;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(24, -56);
    ctx.bezierCurveTo(29, -66, 34, -72, 39, -79);
    ctx.stroke();
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 4; i++) {
      const t = i / 3;
      const mx = 23 + t * 16;
      const my = -55 - t * 22;
      const flick = idle ? 0 : Math.sin(phase * 1.5 + i) * 2;
      ctx.beginPath();
      ctx.moveTo(mx, my);
      ctx.quadraticCurveTo(mx - 5, my - 4, mx - 4 + flick, my - 8);
      ctx.stroke();
    }

    // eye + muzzle details
    ctx.fillStyle = "#10100f";
    ctx.beginPath();
    ctx.arc(51.5, -70, 1.9, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = "#2a1a12";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(61.2, -63.2);
    ctx.quadraticCurveTo(63, -62.4, 62.4, -60.5);
    ctx.stroke();
    ctx.fillStyle = "rgba(20, 12, 9, 0.55)";
    ctx.beginPath();
    ctx.arc(62.6, -64.6, 1.15, 0, TAU);
    ctx.fill();

    // bridle
    ctx.strokeStyle = "rgba(19, 16, 12, 0.8)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(65, -61);
    ctx.quadraticCurveTo(54, -62, 46, -67);
    ctx.stroke();
    ctx.strokeStyle = "#d9bc70";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(60, -61.6, 1.5, 0, TAU);
    ctx.stroke();

    // saddle cloth
    ctx.save();
    ctx.translate(-15, -49);
    ctx.rotate(-0.08);
    ctx.fillStyle = silk.primary;
    roundedRect(ctx, -12, -7, 25, 20, 3);
    ctx.fill();
    ctx.strokeStyle = silk.secondary;
    ctx.lineWidth = 1.6;
    roundedRect(ctx, -10.5, -5.5, 22, 17, 2.4);
    ctx.stroke();
    ctx.fillStyle = silk.numberColor;
    ctx.font = "700 12px 'Barlow Condensed', 'Arial Narrow', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(horse.num), 0.5, 2.5);
    ctx.restore();

    // far jockey leg
    ctx.strokeStyle = "#202522";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-2, -57);
    ctx.quadraticCurveTo(3, -48, 8, -42);
    ctx.stroke();
    ctx.strokeStyle = "#121412";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(8, -42);
    ctx.lineTo(12, -37);
    ctx.stroke();

    // jockey torso
    const torso = new Path2D();
    torso.moveTo(-8, -53);
    torso.bezierCurveTo(-4, -62, 4, -71, 14, -74);
    torso.lineTo(21, -69);
    torso.bezierCurveTo(14, -62, 9, -52, 3, -44);
    torso.closePath();
    ctx.fillStyle = silk.primary;
    ctx.fill(torso);
    ctx.save();
    ctx.clip(torso);
    // silk pattern on the jersey
    if (silk.pattern === "sash") {
      ctx.strokeStyle = silk.secondary;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(2, -44);
      ctx.lineTo(22, -72);
      ctx.stroke();
    } else if (silk.pattern === "stripes" || silk.pattern === "hoops") {
      ctx.fillStyle = silk.secondary;
      for (let i = 0; i < 4; i++) {
        if (silk.pattern === "stripes") {
          ctx.fillRect(-10 + i * 8, -76, 3.2, 34);
        } else {
          ctx.fillRect(-10, -68 + i * 6, 34, 2.4);
        }
      }
    } else if (silk.pattern === "halves") {
      ctx.fillStyle = silk.secondary;
      ctx.fillRect(8, -78, 24, 40);
    } else if (silk.pattern === "quarters") {
      ctx.fillStyle = silk.secondary;
      ctx.fillRect(8, -78, 24, 20);
      ctx.fillRect(-12, -58, 22, 20);
    } else if (silk.pattern === "chevron") {
      ctx.strokeStyle = silk.secondary;
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(-11, -54);
      ctx.lineTo(7, -62);
      ctx.lineTo(-6, -71);
      ctx.stroke();
    } else if (silk.pattern === "stars") {
      ctx.fillStyle = silk.secondary;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(2 + i * 7, -60 - (i % 2) * 8, 1.4, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();

    // far arm
    ctx.strokeStyle = U.withAlpha(silk.secondary, 0.7);
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(12, -69);
    ctx.quadraticCurveTo(22, -65, 29, -58);
    ctx.stroke();

    // near arm
    ctx.strokeStyle = silk.secondary;
    ctx.lineWidth = 5.4;
    ctx.beginPath();
    ctx.moveTo(13, -68);
    ctx.quadraticCurveTo(24, -64, 31, -56);
    ctx.stroke();
    ctx.fillStyle = "#d9a47b";
    ctx.beginPath();
    ctx.arc(31.2, -55.8, 2.5, 0, TAU);
    ctx.fill();

    // near jockey leg
    ctx.strokeStyle = "#2a2d29";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(1, -53);
    ctx.quadraticCurveTo(7, -47, 11, -41);
    ctx.stroke();
    ctx.strokeStyle = "#151715";
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(11, -41);
    ctx.lineTo(16, -35.5);
    ctx.stroke();

    // head + helmet
    ctx.fillStyle = "#dca477";
    ctx.beginPath();
    ctx.arc(18.5, -77.5, 4.2, 0, TAU);
    ctx.fill();
    ctx.fillStyle = silk.primary;
    ctx.beginPath();
    ctx.arc(18.5, -79.3, 5.1, Math.PI * 0.98, Math.PI * 2.02);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = silk.secondary;
    ctx.beginPath();
    ctx.arc(16.8, -80.1, 1.7, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = silk.primary;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(21.6, -76.5);
    ctx.lineTo(26, -75.6);
    ctx.stroke();
    ctx.strokeStyle = "rgba(20,20,18,0.85)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(15.3, -76.1);
    ctx.lineTo(21.4, -76.4);
    ctx.stroke();
    ctx.fillStyle = "rgba(250, 244, 226, 0.65)";
    ctx.beginPath();
    ctx.arc(18, -79.7, 0.65, 0, TAU);
    ctx.fill();

    // near legs
    drawLeg(ctx, -27, -29, phase + 0.55, 0, false, coat, null, 1, idle, 5.5);
    drawLeg(ctx, 20, -31, phase + 3.2, 0, true, coat, sockColor, 1, idle, 6);

    // rein
    ctx.strokeStyle = "rgba(26, 21, 16, 0.75)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(59, -61.5);
    ctx.quadraticCurveTo(48, -59, 32, -55.5);
    ctx.stroke();

    ctx.restore();
  }

  class TrackRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.bg = document.createElement("canvas");
      this.bgCtx = this.bg.getContext("2d");
      this.bgKey = "";
      this.width = 0;
      this.height = 0;
      this.dpr = 1;
      this.layoutCache = null;
      this.time = 0;
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return false;
      let dpr = Math.min(window.devicePixelRatio || 1, 2);
      const pixelBudget = 8.5e6;
      if (rect.width * rect.height * dpr * dpr > pixelBudget) {
        dpr = Math.max(1, Math.sqrt(pixelBudget / (rect.width * rect.height)));
      }
      const pxW = Math.round(rect.width * dpr);
      const pxH = Math.round(rect.height * dpr);
      if (this.canvas.width !== pxW || this.canvas.height !== pxH) {
        this.canvas.width = pxW;
        this.canvas.height = pxH;
        this.bg.width = pxW;
        this.bg.height = pxH;
        this.bgKey = "";
      }
      this.width = rect.width;
      this.height = rect.height;
      this.dpr = dpr;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.ctx.imageSmoothingEnabled = true;
      return true;
    }

    invalidate() {
      this.bgKey = "";
    }

    layout() {
      if (this.layoutCache && this.layoutCache.w === this.width && this.layoutCache.h === this.height) {
        return this.layoutCache;
      }
      const w = this.width;
      const h = this.height;
      const narrow = w < 820;
      const labelW = narrow ? U.clamp(w * 0.3, 136, 196) : U.clamp(w * 0.172, 238, 332);
      const topPad = 8;
      const bottomPad = 8;
      const laneH = (h - topPad - bottomPad) / 8;
      const trackStart = labelW + (narrow ? 8 : 22);
      const finishX = w - (narrow ? 44 : Math.max(110, w * 0.085));
      const scale = U.clamp(laneH / 104, 0.42, 1.02);
      const startCenterX = trackStart + (narrow ? 24 : 53);
      const finishCenterX = finishX - 54 * scale;
      const layout = {
        w,
        h,
        narrow,
        labelW,
        topPad,
        bottomPad,
        laneH,
        trackStart,
        finishX,
        scale,
        startCenterX,
        finishCenterX
      };
      this.layoutCache = layout;
      return layout;
    }

    backgroundKey(race) {
      const layout = this.layout();
      return [
        layout.w,
        layout.h,
        this.dpr,
        race.distance,
        race.horses
          .map(function (h) {
            return [h.num, h.name, h.jockey, h.odds, h.silk].join("~");
          })
          .join("|")
      ].join("::");
    }

    draw(race, sim, elapsed, options) {
      if (!this.resize()) return;
      const opts = options || {};
      this.ensureBackground(race);
      const ctx = this.ctx;
      const layout = this.layout();
      const t = Number(elapsed) || 0;
      const mode = opts.mode || "race";

      ctx.clearRect(0, 0, layout.w, layout.h);
      ctx.drawImage(this.bg, 0, 0, layout.w, layout.h);

      const clock = opts.clock || 0;
      const startX = layout.startCenterX;
      const finishCenterX = layout.finishCenterX;
      const drawTime = mode === "countdown" ? 0 : Math.min(t, sim.lastTime + 0.9);

      for (let i = 0; i < race.horses.length; i++) {
        const horse = race.horses[i];
        const silk = D.silks[horse.silk % D.silks.length];
        const coat = D.coats[horse.coat % D.coats.length];
        const laneTop = layout.topPad + i * layout.laneH;
        const groundY = laneTop + layout.laneH - 5;
        let progress = mode === "countdown" ? 0 : sim.progressAt(i, drawTime);
        let x = U.lerp(startX, finishCenterX, progress);
        let idle = mode === "countdown";
        let phase = idle ? clock * 2.1 + i * 0.7 : this.time * 2.2;

        if (!idle) {
          const done = drawTime >= sim.times[i];
          if (done) {
            const post = U.clamp((drawTime - sim.times[i]) / 2.2, 0, 1);
            x += 52 * (1 - Math.pow(1 - post, 3));
            phase = clock * 2.4 + i;
          } else {
            phase = clock * 13 + i * 1.7;
          }
        }

        // dust trail
        if (!idle && progress > 0.01 && progress < 1.02) {
          const dust = ctx.createLinearGradient(x - 90, 0, x - 20, 0);
          dust.addColorStop(0, "rgba(201, 183, 144, 0)");
          dust.addColorStop(0.7, "rgba(201, 183, 144, 0.08)");
          dust.addColorStop(1, "rgba(201, 183, 144, 0.16)");
          ctx.fillStyle = dust;
          ctx.beginPath();
          ctx.ellipse(x - 57 * layout.scale, groundY - 4, 45 * layout.scale, 9, 0, 0, TAU);
          ctx.fill();
          for (let d = 0; d < 3; d++) {
            const wobble = Math.sin(clock * 4 + i * 2.1 + d * 1.7) * 5;
            ctx.fillStyle = "rgba(214, 195, 154, " + (0.11 - d * 0.03) + ")";
            ctx.beginPath();
            ctx.arc(x - (28 + d * 17) * layout.scale, groundY - 4 + wobble * 0.3 - d * 2, (4 - d) * layout.scale, 0, TAU);
            ctx.fill();
          }
        }

        drawHorse(ctx, x, groundY, layout.scale, horse, silk, coat, phase, { idle });
      }
    }

    ensureBackground(race) {
      const key = this.backgroundKey(race);
      if (key === this.bgKey) return;
      this.bgKey = key;
      const ctx = this.bgCtx;
      const layout = this.layout();
      ctx.clearRect(0, 0, layout.w, layout.h);
      ctx.save();
      this.drawBackground(ctx, race, layout);
      ctx.restore();
    }

    drawBackground(ctx, race, layout) {
      const w = layout.w;
      const h = layout.h;
      const labelW = layout.labelW;
      const topPad = layout.topPad;
      const bottomPad = layout.bottomPad;
      const laneH = layout.laneH;
      const trackStart = layout.trackStart;
      const finishX = layout.finishX;

      // overall felt
      ctx.fillStyle = "#0a241d";
      ctx.fillRect(0, 0, w, h);

      // label rail
      const labelGradient = ctx.createLinearGradient(0, 0, labelW, 0);
      labelGradient.addColorStop(0, "#061912");
      labelGradient.addColorStop(1, "#0a2119");
      ctx.fillStyle = labelGradient;
      ctx.fillRect(0, 0, labelW - 1, h);

      // track turf
      const turfGradient = ctx.createLinearGradient(0, topPad, 0, h - bottomPad);
      turfGradient.addColorStop(0, "#123b2f");
      turfGradient.addColorStop(0.45, "#103529");
      turfGradient.addColorStop(1, "#0b2a21");
      ctx.fillStyle = turfGradient;
      ctx.fillRect(labelW, 0, w - labelW, h);

      // mowing stripes
      for (let x = labelW + 10, i = 0; x < w; x += 118, i++) {
        if (i % 2 === 0) {
          ctx.fillStyle = "rgba(255, 248, 226, 0.022)";
          ctx.fillRect(x, 0, 118, h);
        }
      }

      // subtle track band
      ctx.fillStyle = "rgba(0, 0, 0, 0.09)";
      ctx.fillRect(labelW, 0, 1, h);

      // top + bottom rails
      ctx.fillStyle = "#d4b25f";
      ctx.fillRect(labelW, 0, w - labelW, 2);
      ctx.fillStyle = "rgba(238, 226, 197, 0.55)";
      ctx.fillRect(labelW, h - 3, w - labelW, 2);
      ctx.fillStyle = "rgba(212, 178, 95, 0.2)";
      ctx.fillRect(labelW, 2, w - labelW, 1);

      // lane dividers
      for (let i = 0; i <= 8; i++) {
        const y = topPad + i * laneH;
        ctx.strokeStyle = i === 0 || i === 8 ? "rgba(234, 221, 186, 0.12)" : "rgba(234, 221, 186, 0.075)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(labelW, y + 0.5);
        ctx.lineTo(w, y + 0.5);
        ctx.stroke();
      }

      // start line
      ctx.strokeStyle = "rgba(240, 229, 203, 0.55)";
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(trackStart + 8, topPad);
      ctx.lineTo(trackStart + 8, h - bottomPad);
      ctx.stroke();
      ctx.setLineDash([]);

      // furlong poles
      const distance = D.distances[race.distance] || D.distances[6];
      for (let f = 1; f <= 3; f++) {
        if (f >= distance.furlongs) continue;
        const fraction = 1 - f / distance.furlongs;
        if (fraction <= 0.02 || fraction >= 0.98) continue;
        const x = U.lerp(layout.startCenterX, layout.finishCenterX, fraction);
        ctx.strokeStyle = "rgba(235, 224, 196, 0.12)";
        ctx.lineWidth = 1;
        ctx.setLineDash([2, 9]);
        ctx.beginPath();
        ctx.moveTo(x, topPad);
        ctx.lineTo(x, h - bottomPad);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "rgba(234, 221, 186, 0.28)";
        ctx.font = "600 9px 'Barlow Condensed', 'Arial Narrow', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(f + "F", x, topPad + 11);
      }

      // finish line checkers
      const checkW = 7;
      const checkH = 8;
      const columns = 3;
      const finishWidth = columns * checkW;
      const startY = topPad;
      const endY = h - bottomPad;
      ctx.save();
      ctx.beginPath();
      ctx.rect(finishX - finishWidth / 2, startY, finishWidth, endY - startY);
      ctx.clip();
      for (let row = 0; row * checkH < endY - startY; row++) {
        for (let col = 0; col < columns; col++) {
          if ((row + col) % 2 === 0) {
            ctx.fillStyle = "#efe4cb";
          } else {
            ctx.fillStyle = "#10251d";
          }
          ctx.fillRect(finishX - finishWidth / 2 + col * checkW, startY + row * checkH, checkW, checkH);
        }
      }
      ctx.restore();
      ctx.strokeStyle = "rgba(231, 204, 131, 0.8)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(finishX - finishWidth / 2 - 1.5, startY);
      ctx.lineTo(finishX - finishWidth / 2 - 1.5, endY);
      ctx.moveTo(finishX + finishWidth / 2 + 1.5, startY);
      ctx.lineTo(finishX + finishWidth / 2 + 1.5, endY);
      ctx.stroke();

      // finish plaque
      const plaqueW = 64;
      const plaqueH = 18;
      ctx.fillStyle = "#d4b25f";
      roundedRect(ctx, finishX - plaqueW / 2, h - bottomPad - plaqueH - 7, plaqueW, plaqueH, 2);
      ctx.fill();
      ctx.fillStyle = "#0b2019";
      ctx.font = "700 10px 'Barlow Condensed', 'Arial Narrow', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("FINISH", finishX, h - bottomPad - plaqueH / 2 - 7);

      // labels panel edge
      ctx.fillStyle = "rgba(212, 178, 95, 0.5)";
      ctx.fillRect(labelW - 1.5, 0, 1.5, h);

      // title strip
      ctx.fillStyle = "rgba(4, 17, 13, 0.58)";
      ctx.fillRect(0, 0, labelW - 2, 20);
      ctx.fillStyle = "rgba(231, 202, 128, 0.82)";
      ctx.font = "600 9px 'Barlow Condensed', 'Arial Narrow', sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(layout.narrow ? "FIELD" : "TOTE BOARD", 15, 10.5);
      if (!layout.narrow) {
        ctx.textAlign = "right";
        ctx.fillStyle = "rgba(238, 229, 207, 0.45)";
        ctx.fillText("PAYS", labelW - 15, 10.5);
      }

      // horse labels
      for (let i = 0; i < race.horses.length; i++) {
        const horse = race.horses[i];
        const silk = D.silks[horse.silk % D.silks.length];
        const laneTop = topPad + i * laneH;
        const centerY = laneTop + laneH / 2;
        const rowTop = i === 0 ? 20 : laneTop;

        if (i % 2 === 1) {
          ctx.fillStyle = "rgba(255, 255, 255, 0.018)";
          ctx.fillRect(0, rowTop, labelW - 2, laneTop + laneH - rowTop);
        }

        // number square
        const badge = Math.min(layout.narrow ? 23 : 30, laneH * (layout.narrow ? 0.5 : 0.46));
        const badgeX = layout.narrow ? 10 : 14;
        const badgeY = centerY - badge / 2;
        ctx.fillStyle = silk.primary;
        roundedRect(ctx, badgeX, badgeY, badge, badge, 3);
        ctx.fill();
        ctx.strokeStyle = "rgba(231, 202, 128, 0.55)";
        ctx.lineWidth = 1;
        roundedRect(ctx, badgeX + 0.5, badgeY + 0.5, badge - 1, badge - 1, 2.5);
        ctx.stroke();
        ctx.fillStyle = silk.numberColor;
        ctx.font = "700 " + Math.round(badge * 0.54) + "px 'Barlow Condensed', 'Arial Narrow', sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(String(horse.num), badgeX + badge / 2, badgeY + badge / 2 + 0.5);

        if (layout.narrow) {
          // Compact labels for phones/tablets: number + horse name only.
          const nameX = badgeX + badge + 8;
          const nameMax = labelW - nameX - 10;
          const nameSize = Math.min(13, Math.max(10, laneH * 0.24));
          ctx.fillStyle = "#f4edd9";
          const shownName = fitText(
            ctx,
            horse.name,
            nameMax,
            nameSize,
            "'Playfair Display', Georgia, serif",
            "600"
          );
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillText(shownName, nameX, centerY + 0.5);
        } else {
          // name
          const nameX = badgeX + badge + 12;
          const oddsW = 40;
          const nameMax = labelW - nameX - oddsW - 16;
          const nameSize = Math.min(16, Math.max(11, laneH * 0.22));
          ctx.fillStyle = "#f4edd9";
          const shownName = fitText(
            ctx,
            horse.name,
            nameMax,
            nameSize,
            "'Playfair Display', Georgia, serif",
            "600"
          );
          ctx.textAlign = "left";
          ctx.textBaseline = "alphabetic";
          ctx.fillText(shownName, nameX, centerY - 1);

          // jockey
          ctx.fillStyle = "rgba(232, 220, 195, 0.5)";
          ctx.font =
            "500 " +
            Math.min(10, Math.max(8, laneH * 0.13)) +
            "px 'Barlow Condensed', 'Arial Narrow', sans-serif";
          ctx.fillText(horse.jockey.toUpperCase(), nameX, centerY + Math.min(15, laneH * 0.2));

          // odds
          ctx.fillStyle = "#e3bf68";
          ctx.textAlign = "right";
          ctx.font =
            "700 " +
            Math.min(19, Math.max(13, laneH * 0.24)) +
            "px 'Barlow Condensed', 'Arial Narrow', sans-serif";
          ctx.textBaseline = "middle";
          ctx.fillText(horse.odds + "×", labelW - 14, centerY + 0.5);
        }

        // lane divider in label
        ctx.strokeStyle = "rgba(234, 221, 186, 0.06)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, laneTop + laneH + 0.5);
        ctx.lineTo(labelW - 2, laneTop + laneH + 0.5);
        ctx.stroke();
      }
    }
  }

  CND.TrackRenderer = TrackRenderer;
})();
