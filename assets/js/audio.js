/* Casino Night Derby — tiny synthesized race-day soundscape (no audio files) */
(function () {
  "use strict";

  const CND = window.CND;

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.crowdSource = null;
      this.crowdGain = null;
      this.enabled = false;
      this.active = false;
    }

    ensure() {
      if (this.ctx) {
        if (this.ctx.state === "suspended") {
          this.ctx.resume().catch(function () {});
        }
        return true;
      }
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return false;
      try {
        this.ctx = new Ctx();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.enabled ? 0.55 : 0;
        this.master.connect(this.ctx.destination);
      } catch (err) {
        this.ctx = null;
        return false;
      }
      return true;
    }

    setEnabled(enabled) {
      this.enabled = Boolean(enabled);
      if (!this.enabled) {
        this.stopCrowd();
        if (this.master && this.ctx) {
          this.master.gain.cancelScheduledValues(this.ctx.currentTime);
          this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
        }
        return;
      }
      if (this.ensure() && this.master) {
        this.master.gain.cancelScheduledValues(this.ctx.currentTime);
        this.master.gain.setTargetAtTime(0.55, this.ctx.currentTime, 0.08);
      }
    }

    tone(freq, duration, gain, type, when, glide) {
      if (!this.enabled || !this.ensure()) return;
      const ctx = this.ctx;
      const t = (when == null ? ctx.currentTime : when);
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = type || "sine";
      osc.frequency.setValueAtTime(freq, t);
      if (glide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, glide), t + duration);
      env.gain.setValueAtTime(0.0001, t);
      env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0001, t + duration);
      osc.connect(env);
      env.connect(this.master);
      osc.start(t);
      osc.stop(t + duration + 0.03);
    }

    tick(urgent) {
      if (!this.enabled) return;
      this.ensure();
      const ctx = this.ctx;
      if (!ctx) return;
      this.tone(urgent ? 1040 : 760, 0.09, 0.16, "triangle", ctx.currentTime);
      if (urgent) this.tone(1560, 0.06, 0.07, "sine", ctx.currentTime + 0.01);
    }

    bell() {
      if (!this.enabled || !this.ensure()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      [880, 1320, 1760, 2640].forEach((freq, i) => {
        this.tone(freq, 1.5 - i * 0.18, 0.12 / (i + 1), "sine", now + i * 0.004);
      });
    }

    go() {
      if (!this.enabled) return;
      this.bell();
      this.startCrowd();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      this.tone(330, 0.22, 0.08, "sawtooth", now);
      this.tone(440, 0.28, 0.07, "triangle", now + 0.16);
      this.tone(660, 0.5, 0.06, "triangle", now + 0.3);
    }

    makeNoiseBuffer() {
      const ctx = this.ctx;
      const length = Math.floor(ctx.sampleRate * 2.2);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        last = last * 0.96 + white * 0.04;
        data[i] = last * 0.75 + white * 0.12;
      }
      return buffer;
    }

    startCrowd() {
      if (!this.enabled || !this.ensure()) return;
      if (this.crowdSource) return;
      const ctx = this.ctx;
      const buffer = this.makeNoiseBuffer();
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 520;
      filter.Q.value = 0.55;
      const gain = ctx.createGain();
      gain.gain.value = 0.02;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      src.start();
      this.crowdSource = src;
      this.crowdGain = gain;
      this.active = true;
      gain.gain.setTargetAtTime(0.05, ctx.currentTime, 0.8);
    }

    setCrowd(level) {
      if (!this.crowdGain || !this.ctx) return;
      const target = Math.max(0, Math.min(0.15, level));
      this.crowdGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.35);
    }

    stopCrowd() {
      if (!this.crowdSource || !this.ctx) return;
      const src = this.crowdSource;
      const gain = this.crowdGain;
      this.crowdSource = null;
      this.crowdGain = null;
      try {
        if (gain) gain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.15);
        src.stop(this.ctx.currentTime + 0.8);
      } catch (err) {
        /* ignore */
      }
      this.active = false;
    }

    finish(photo) {
      if (!this.enabled || !this.ensure()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      this.setCrowd(0.14);
      this.bell();
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        this.tone(freq, 0.42, 0.055, "triangle", now + 0.12 + i * 0.11);
        this.tone(freq / 2, 0.55, 0.035, "sine", now + 0.12 + i * 0.11);
      });
      this.tone(photo ? 392 : 523.25, 1.2, 0.05, "sine", now + 0.65);
      this.tone(photo ? 493.88 : 659.25, 1.1, 0.04, "sine", now + 0.66);
      this.tone(photo ? 587.33 : 783.99, 1.0, 0.035, "sine", now + 0.67);
      window.setTimeout(
        () => {
          this.setCrowd(0.02);
        },
        4200
      );
    }

    quiet() {
      this.stopCrowd();
    }
  }

  CND.Sound = new SoundEngine();
})();
