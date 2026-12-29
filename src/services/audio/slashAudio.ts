// 동양 검격 / 칼바람 / 대나무 타격 / 벚꽃 질주 프로시저럴 Web Audio 엔진

const PENTA = [293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];

// D Hirajoshi pentatonic scale: D4, E4, F4, A4, Bb4, D5, E5, F5
const HIRAJOSHI = [293.66, 329.63, 349.23, 440.0, 466.16, 587.33, 659.25, 698.46];
// Gentle koto motif indices (rests represented by -1)
const KOTO_PATTERN = [0, 3, 2, -1, 5, 3, 4, 2, 0, -1, 3, 5, 7, 5, 3, -1];

class SlashAudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private enabled = true;
  private bgmEnabled = true;
  private bgmRequested = false;
  private bgmRush = false;
  private bgmTimer: ReturnType<typeof setInterval> | null = null;
  private bgmStep = 0;
  private unlocked = false;
  private visibilityBound = false;

  setEnabled = (enabled: boolean): void => {
    this.enabled = enabled;
    if (!enabled) {
      this.clearBgmTimer();
    } else if (this.bgmRequested && this.bgmEnabled) {
      this.ensureBgmTimer();
    }
  };

  setBgmEnabled = (enabled: boolean): void => {
    this.bgmEnabled = enabled;
    if (!enabled) {
      this.clearBgmTimer();
    } else if (this.bgmRequested && this.enabled) {
      this.ensureBgmTimer();
    }
  };

  startBgm = (): void => {
    this.bgmRequested = true;
    if (this.enabled && this.bgmEnabled) {
      this.ensureBgmTimer();
    }
  };

  stopBgm = (): void => {
    this.bgmRequested = false;
    this.clearBgmTimer();
  };

  setBgmRush = (isRush: boolean): void => {
    if (this.bgmRush === isRush) return;
    this.bgmRush = isRush;
    if (this.bgmTimer !== null) {
      this.clearBgmTimer();
      this.ensureBgmTimer();
    }
  };

  private clearBgmTimer = (): void => {
    if (this.bgmTimer !== null) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  };

  private ensureBgmTimer = (): void => {
    if (!this.enabled || !this.bgmEnabled || !this.bgmRequested) return;
    if (typeof window === 'undefined') return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    this.bindVisibilityResume();
    if (this.bgmTimer !== null) return;
    const intervalMs = this.bgmRush ? 280 : 420;
    this.bgmTimer = setInterval(() => {
      this.playBgmStep();
    }, intervalMs);
  };

  private playBgmStep = (): void => {
    if (!this.enabled || !this.bgmEnabled || !this.bgmRequested) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    const ctx = this.getCtx();
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const step = this.bgmStep;
    this.bgmStep += 1;

    // 8박자마다 부드러운 저음 샤쿠하치/드론 깔기 (D3 / A2)
    if (step % 8 === 0) {
      const droneFreq = step % 16 === 0 ? 146.83 : 110.0;
      const drone = ctx.createOscillator();
      const droneGain = ctx.createGain();
      drone.type = 'sine';
      drone.frequency.setValueAtTime(droneFreq, now);
      droneGain.gain.setValueAtTime(0.0001, now);
      droneGain.gain.linearRampToValueAtTime(0.022, now + 0.35);
      droneGain.gain.exponentialRampToValueAtTime(0.0008, now + 1.8);
      drone.connect(droneGain);
      droneGain.connect(ctx.destination);
      drone.start(now);
      drone.stop(now + 1.85);
    }

    const patternIdx = KOTO_PATTERN[step % KOTO_PATTERN.length];
    if (patternIdx < 0) return;

    // 벚꽃 질주 시 약간 더 경쾌한 옥타브/변주
    const shiftedIdx =
      this.bgmRush && step % 4 === 2
        ? Math.min(HIRAJOSHI.length - 1, patternIdx + 1)
        : patternIdx;
    const freq = HIRAJOSHI[shiftedIdx];

    // 고토 현 튕김 (삼각파 기본음 + 은은한 2배음 사인)
    const osc = ctx.createOscillator();
    const harm = ctx.createOscillator();
    const gain = ctx.createGain();
    const harmGain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    harm.type = 'sine';
    harm.frequency.setValueAtTime(freq * 2, now);

    const peak = this.bgmRush ? 0.048 : 0.038;
    const decay = this.bgmRush ? 0.42 : 0.58;

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + decay);

    harmGain.gain.setValueAtTime(0.0001, now);
    harmGain.gain.linearRampToValueAtTime(peak * 0.28, now + 0.01);
    harmGain.gain.exponentialRampToValueAtTime(0.0005, now + decay * 0.65);

    osc.connect(gain);
    harm.connect(harmGain);
    gain.connect(ctx.destination);
    harmGain.connect(ctx.destination);

    osc.start(now);
    harm.start(now);
    osc.stop(now + decay + 0.04);
    harm.stop(now + decay * 0.7);
  };

  private bindVisibilityResume = (): void => {
    if (this.visibilityBound || typeof document === 'undefined') return;
    this.visibilityBound = true;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        this.clearBgmTimer();
        return;
      }
      if (document.visibilityState === 'visible' && this.enabled) {
        if (this.ctx && this.ctx.state !== 'running') {
          void this.ctx.resume().catch(() => undefined);
        }
        if (this.bgmRequested && this.bgmEnabled) {
          this.ensureBgmTimer();
        }
      }
    });
  };

  private getCtx = (): AudioContext | null => {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
      this.bindVisibilityResume();
    }
    if (this.ctx.state !== 'running') {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  };

  private getNoiseBuffer = (ctx: AudioContext): AudioBuffer => {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const bufferSize = Math.floor(ctx.sampleRate * 0.14);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    this.noiseBuffer = buffer;
    return buffer;
  };

  unlock = (): void => {
    const ctx = this.getCtx();
    if (!ctx) return;
    if (!this.unlocked) {
      this.unlocked = true;
      try {
        const silent = ctx.createBuffer(1, 1, ctx.sampleRate);
        const src = ctx.createBufferSource();
        src.buffer = silent;
        src.connect(ctx.destination);
        src.start(0);
      } catch {
        // Ignore unlock errors on restricted environments
      }
    }
    if (this.bgmRequested && this.bgmEnabled && this.enabled) {
      this.ensureBgmTimer();
    }
  };

  playDashWhoosh = (): void => {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 날카로운 칼바람 "슈악!" (캐싱된 화이트 노이즈 밴드패스 스윕)
    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1800, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + 0.13);
    filter.Q.value = 1.6;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  };

  playSlowMoEnter = (): void => {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 집중 슬로우모션 진입 — 묵직한 호흡 하강음
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(128, now + 0.16);

    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  };

  playArrowFire = (): void => {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 활시위 튕김 + 화살 비행음
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(260, now + 0.09);

    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  };

  playBossAppear = (): void => {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 요괴 달마 출현 — 웅장한 대북 2연타 + 불길한 저음 공명
    const hits = [0, 0.14];
    hits.forEach((offset, idx) => {
      const t = now + offset;
      const drum = ctx.createOscillator();
      const gain = ctx.createGain();
      drum.type = 'triangle';
      drum.frequency.setValueAtTime(idx === 0 ? 115 : 92, t);
      drum.frequency.exponentialRampToValueAtTime(38, t + 0.34);

      gain.gain.setValueAtTime(idx === 0 ? 0.24 : 0.3, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);

      drum.connect(gain);
      gain.connect(ctx.destination);
      drum.start(t);
      drum.stop(t + 0.38);
    });

    const gong = ctx.createOscillator();
    const gongGain = ctx.createGain();
    gong.type = 'sawtooth';
    gong.frequency.setValueAtTime(196, now + 0.14);
    gong.frequency.exponentialRampToValueAtTime(146.83, now + 0.56);
    gongGain.gain.setValueAtTime(0.06, now + 0.14);
    gongGain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
    gong.connect(gongGain);
    gongGain.connect(ctx.destination);
    gong.start(now + 0.14);
    gong.stop(now + 0.6);
  };

  playSliceHit = (combo: number, multiCount: number): void => {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const idx = Math.min(PENTA.length - 1, Math.max(0, combo - 1));
    const freq = PENTA[idx] * (multiCount >= 2 ? 1.25 : 1);

    // 맑은 현악기/풍경 타격음
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.45, now + 0.08);

    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  };

  playBomb = (): void => {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.28);

    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.31);
  };

  playSakuraRush = (): void => {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [440, 523.25, 659.25, 880];

    notes.forEach((f, i) => {
      const t = now + i * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.13, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.29);
    });
  };

  playBossHit = (): void => {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 묵직한 북/징 타격음 (저음 펀치 + 금속 배음)
    const bodyOsc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    bodyOsc.type = 'triangle';
    bodyOsc.frequency.setValueAtTime(165, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(62, now + 0.18);
    bodyGain.gain.setValueAtTime(0.28, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    bodyOsc.connect(bodyGain);
    bodyGain.connect(ctx.destination);
    bodyOsc.start(now);
    bodyOsc.stop(now + 0.21);

    const clangOsc = ctx.createOscillator();
    const clangGain = ctx.createGain();
    clangOsc.type = 'square';
    clangOsc.frequency.setValueAtTime(520, now);
    clangOsc.frequency.exponentialRampToValueAtTime(290, now + 0.11);
    clangGain.gain.setValueAtTime(0.09, now);
    clangGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    clangOsc.connect(clangGain);
    clangGain.connect(ctx.destination);
    clangOsc.start(now);
    clangOsc.stop(now + 0.13);
  };

  playBossDefeat = (): void => {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 요괴 달마 격파 웅장한 북 + 승전 5음계 팡파르
    const boomOsc = ctx.createOscillator();
    const boomGain = ctx.createGain();
    boomOsc.type = 'triangle';
    boomOsc.frequency.setValueAtTime(130, now);
    boomOsc.frequency.exponentialRampToValueAtTime(36, now + 0.42);
    boomGain.gain.setValueAtTime(0.32, now);
    boomGain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
    boomOsc.connect(boomGain);
    boomGain.connect(ctx.destination);
    boomOsc.start(now);
    boomOsc.stop(now + 0.45);

    const notes = [392.0, 523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      const t = now + i * 0.06;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.15, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.35);
    });
  };

  playShieldBreak = (): void => {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 청옥 수호 부적 발동 — 맑은 옥구슬 공명 + 방어 파동
    const freqs = [1046.5, 783.99, 1318.5];
    freqs.forEach((f, i) => {
      const t = now + i * 0.035;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.72, t + 0.22);
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.25);
    });
  };

  playGraze = (): void => {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 맑고 짜릿한 수정 풍경/스파크 음 (1174Hz -> 1760Hz)
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    const gain2 = ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(1174.66, now);
    osc1.frequency.exponentialRampToValueAtTime(1760.0, now + 0.085);

    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(1760.0, now + 0.03);
    osc2.frequency.exponentialRampToValueAtTime(2349.32, now + 0.14);

    gain1.gain.setValueAtTime(0.0001, now);
    gain1.gain.linearRampToValueAtTime(0.14, now + 0.008);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    gain2.gain.setValueAtTime(0.0001, now + 0.03);
    gain2.gain.linearRampToValueAtTime(0.09, now + 0.042);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.19);

    osc1.connect(gain1);
    osc2.connect(gain2);
    gain1.connect(ctx.destination);
    gain2.connect(ctx.destination);

    osc1.start(now);
    osc2.start(now + 0.03);
    osc1.stop(now + 0.16);
    osc2.stop(now + 0.2);
  };

  playParry = (): void => {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 맑고 날카로운 금속 "챙!! 찌잉-" 패링 사운드
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();
    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(1480, now);
    osc1.frequency.exponentialRampToValueAtTime(2220, now + 0.06);
    osc2.frequency.setValueAtTime(2960, now);
    osc2.frequency.exponentialRampToValueAtTime(1980, now + 0.22);

    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);
    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.29);
    osc2.stop(now + 0.29);
  };

  playShieldClank = (): void => {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 둔탁한 철 방패 튕김 "깡!"
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(310, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.11);

    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  };

  playNewRecord = (): void => {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 맑고 상승하는 일본 히라조시 5음계 신기록 축포 차임 (D5 → E5 → F5 → A5 → D6)
    const notes = [587.33, 659.25, 698.46, 880.0, 1174.66];
    notes.forEach((f, i) => {
      const t = now + i * 0.068;
      const osc = ctx.createOscillator();
      const sparkle = ctx.createOscillator();
      const gain = ctx.createGain();
      const sparkleGain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      sparkle.type = 'sine';
      sparkle.frequency.setValueAtTime(f * 2, t);

      const dur = i === notes.length - 1 ? 0.55 : 0.3;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.14, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

      sparkleGain.gain.setValueAtTime(0.0001, t);
      sparkleGain.gain.linearRampToValueAtTime(0.045, t + 0.012);
      sparkleGain.gain.exponentialRampToValueAtTime(0.0008, t + dur * 0.75);

      osc.connect(gain);
      sparkle.connect(sparkleGain);
      gain.connect(ctx.destination);
      sparkleGain.connect(ctx.destination);

      osc.start(t);
      sparkle.start(t);
      osc.stop(t + dur + 0.02);
      sparkle.stop(t + dur * 0.8);
    });
  };

  playFail = (): void => {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.26);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.29);
  };
}

export const slashAudio = new SlashAudioEngine();
