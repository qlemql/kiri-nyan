// 동양 검격 / 칼바람 / 대북 / 샤미센 / 벚꽃 질주 프로시저럴 Web Audio 엔진 (v1.3.0)

export type BgmMode = 'lobby' | 'play';
export type GachaRarity = 'rare' | 'epic' | 'legendary' | 'mythic';

// D Yo/Pentatonic 상승 음계 (타격 콤보용)
const PENTA = [293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

// D Hirajoshi scale: D4, E4, F4, A4, Bb4, D5, E5, F5
const HIRAJOSHI = [293.66, 329.63, 349.23, 440.0, 466.16, 587.33, 659.25, 698.46];

// 로비: 평온하고 고풍스러운 고토 멜로디
const LOBBY_KOTO_PATTERN = [0, -1, 3, 2, -1, 5, 3, -1, 4, 2, -1, 0, -1, 3, 5, -1];

// 배틀: 박진감 넘치는 샤미센 리프 (D minor pentatonic / Hirajoshi)
const BATTLE_SHAMISEN_PATTERN = [0, 0, 3, 2, 0, 3, 5, 3, 4, 4, 2, 3, 5, 7, 5, 3];
const BATTLE_HIGH_COUNTER = [-1, 5, -1, 7, -1, 5, -1, 6, -1, 7, -1, 5, 7, -1, 6, 5];

class SlashAudioEngine {
  private ctx: AudioContext | null = null;
  private masterNode: AudioNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private longNoiseBuffer: AudioBuffer | null = null;
  private enabled = true;
  private bgmEnabled = true;
  private bgmRequested = false;
  private bgmMode: BgmMode = 'lobby';
  private bgmRush = false;
  private bgmCombo = 0;
  private bgmTimer: ReturnType<typeof setInterval> | null = null;
  private bgmStep = 0;
  private unlocked = false;
  private visibilityBound = false;

  setEnabled = (enabled: boolean): void => {
    this.enabled = enabled;
  };

  setBgmEnabled = (enabled: boolean): void => {
    this.bgmEnabled = enabled;
    if (!enabled) {
      this.clearBgmTimer();
    } else if (this.bgmRequested) {
      this.ensureBgmTimer();
    }
  };

  setBgmMode = (mode: BgmMode): void => {
    if (this.bgmMode === mode) return;
    this.bgmMode = mode;
    this.bgmStep = 0;
    if (this.bgmTimer !== null) {
      this.clearBgmTimer();
      this.ensureBgmTimer();
    }
  };

  setBgmCombo = (combo: number): void => {
    const prevHigh = this.bgmCombo >= 8;
    this.bgmCombo = Math.max(0, combo);
    const nextHigh = this.bgmCombo >= 8;
    if (prevHigh !== nextHigh && this.bgmMode === 'play' && !this.bgmRush && this.bgmTimer !== null) {
      this.clearBgmTimer();
      this.ensureBgmTimer();
    }
  };

  startBgm = (): void => {
    this.bgmRequested = true;
    if (this.bgmEnabled) {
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

  private getBgmIntervalMs = (): number => {
    if (this.bgmMode === 'lobby') return 360;
    if (this.bgmRush) return 155;
    if (this.bgmCombo >= 8) return 178;
    return 210;
  };

  private clearBgmTimer = (): void => {
    if (this.bgmTimer !== null) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  };

  private ensureBgmTimer = (): void => {
    if (!this.bgmEnabled || !this.bgmRequested) return;
    if (typeof window === 'undefined') return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    this.bindVisibilityResume();
    if (this.bgmTimer !== null) return;
    const intervalMs = this.getBgmIntervalMs();
    this.bgmTimer = setInterval(() => {
      this.playBgmStep();
    }, intervalMs);
  };

  private playBgmStep = (): void => {
    if (!this.bgmEnabled || !this.bgmRequested) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    const ctx = this.getCtx(true);
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const step = this.bgmStep;
    this.bgmStep += 1;

    if (this.bgmMode === 'lobby') {
      this.playLobbyBgmStep(ctx, now, step);
    } else {
      this.playBattleBgmStep(ctx, now, step);
    }
  };

  private playLobbyBgmStep = (ctx: AudioContext, now: number, step: number): void => {
    const out = this.getOutput(ctx);

    // 8박마다 은은한 샤쿠하치 드론 패드 (D3 / A2)
    if (step % 8 === 0) {
      const droneFreq = step % 16 === 0 ? 146.83 : 110.0;
      const drone = ctx.createOscillator();
      const droneGain = ctx.createGain();
      drone.type = 'sine';
      drone.frequency.setValueAtTime(droneFreq, now);
      droneGain.gain.setValueAtTime(0.0001, now);
      droneGain.gain.linearRampToValueAtTime(0.028, now + 0.35);
      droneGain.gain.exponentialRampToValueAtTime(0.0008, now + 2.2);
      drone.connect(droneGain);
      droneGain.connect(out);
      drone.start(now);
      drone.stop(now + 2.25);
    }

    // 16박마다 맑은 풍경(후린) 종소리
    if (step % 16 === 10) {
      const chime = ctx.createOscillator();
      const chimeGain = ctx.createGain();
      chime.type = 'sine';
      chime.frequency.setValueAtTime(1760, now);
      chimeGain.gain.setValueAtTime(0.0001, now);
      chimeGain.gain.linearRampToValueAtTime(0.018, now + 0.01);
      chimeGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.85);
      chime.connect(chimeGain);
      chimeGain.connect(out);
      chime.start(now);
      chime.stop(now + 0.88);
    }

    const patternIdx = LOBBY_KOTO_PATTERN[step % LOBBY_KOTO_PATTERN.length];
    if (patternIdx < 0) return;

    const freq = HIRAJOSHI[patternIdx];
    const osc = ctx.createOscillator();
    const harm = ctx.createOscillator();
    const gain = ctx.createGain();
    const harmGain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    harm.type = 'sine';
    harm.frequency.setValueAtTime(freq * 2, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.042, now + 0.016);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.65);

    harmGain.gain.setValueAtTime(0.0001, now);
    harmGain.gain.linearRampToValueAtTime(0.013, now + 0.01);
    harmGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.42);

    osc.connect(gain);
    harm.connect(harmGain);
    gain.connect(out);
    harmGain.connect(out);
    osc.start(now);
    harm.start(now);
    osc.stop(now + 0.68);
    harm.stop(now + 0.45);
  };

  private playBattleBgmStep = (ctx: AudioContext, now: number, step: number): void => {
    const out = this.getOutput(ctx);
    const beat = step % 16;
    const isHighEnergy = this.bgmRush || this.bgmCombo >= 5;

    // 1. 묵직한 타이코 대북 그루브
    const isTaikoAccent = beat === 0 || beat === 6 || beat === 8 || beat === 12 || (isHighEnergy && beat === 14);
    if (isTaikoAccent) {
      const taiko = ctx.createOscillator();
      const taikoGain = ctx.createGain();
      const startFreq = beat === 0 || beat === 8 ? 118 : 142;
      taiko.type = 'triangle';
      taiko.frequency.setValueAtTime(startFreq, now);
      taiko.frequency.exponentialRampToValueAtTime(42, now + 0.16);
      const vol = beat === 0 || beat === 8 ? 0.095 : 0.068;
      taikoGain.gain.setValueAtTime(vol, now);
      taikoGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.18);
      taiko.connect(taikoGain);
      taikoGain.connect(out);
      taiko.start(now);
      taiko.stop(now + 0.19);
    }

    // 2. 경쾌한 효시기(나무 딱따기) 리듬
    if (beat % 4 === 2 || (this.bgmRush && beat % 2 === 1)) {
      const clack = ctx.createOscillator();
      const clackGain = ctx.createGain();
      clack.type = 'square';
      clack.frequency.setValueAtTime(this.bgmRush ? 2150 : 1850, now);
      clack.frequency.exponentialRampToValueAtTime(980, now + 0.03);
      clackGain.gain.setValueAtTime(this.bgmRush ? 0.022 : 0.015, now);
      clackGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.035);
      clack.connect(clackGain);
      clackGain.connect(out);
      clack.start(now);
      clack.stop(now + 0.04);
    }

    // 3. 저음 서브 베이스 펄스 (D2 / Bb1 / A1 / C2)
    if (beat % 4 === 0) {
      const bar = Math.floor(step / 16) % 4;
      const bassNotes = [73.42, 58.27, 55.0, 65.41];
      const bass = ctx.createOscillator();
      const bassGain = ctx.createGain();
      bass.type = 'sawtooth';
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(240, now);
      bass.frequency.setValueAtTime(bassNotes[bar], now);
      bassGain.gain.setValueAtTime(0.055, now);
      bassGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.34);
      bass.connect(filter);
      filter.connect(bassGain);
      bassGain.connect(out);
      bass.start(now);
      bass.stop(now + 0.36);
    }

    // 4. 박진감 샤미센 리프 (날카로운 튕김)
    const patternIdx = BATTLE_SHAMISEN_PATTERN[beat];
    if (patternIdx >= 0) {
      const shiftedIdx = this.bgmRush && beat % 2 === 1 ? Math.min(HIRAJOSHI.length - 1, patternIdx + 1) : patternIdx;
      const freq = HIRAJOSHI[shiftedIdx];
      const osc = ctx.createOscillator();
      const harm = ctx.createOscillator();
      const gain = ctx.createGain();
      const harmGain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(this.bgmRush ? 2800 : 1950, now);
      filter.frequency.exponentialRampToValueAtTime(620, now + 0.16);

      harm.type = 'triangle';
      harm.frequency.setValueAtTime(freq * 2, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(this.bgmRush ? 0.048 : 0.036, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.18);

      harmGain.gain.setValueAtTime(0.0001, now);
      harmGain.gain.linearRampToValueAtTime(0.015, now + 0.006);
      harmGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.11);

      osc.connect(filter);
      filter.connect(gain);
      harm.connect(harmGain);
      gain.connect(out);
      harmGain.connect(out);
      osc.start(now);
      harm.start(now);
      osc.stop(now + 0.2);
      harm.stop(now + 0.12);
    }

    // 5. 콤보 5+ 또는 질주 중 고음 대선율 레이어
    if (isHighEnergy) {
      const hiIdx = BATTLE_HIGH_COUNTER[beat];
      if (hiIdx >= 0) {
        const hiFreq = HIRAJOSHI[hiIdx] * 2;
        const hiOsc = ctx.createOscillator();
        const hiGain = ctx.createGain();
        hiOsc.type = 'triangle';
        hiOsc.frequency.setValueAtTime(hiFreq, now);
        hiGain.gain.setValueAtTime(0.0001, now);
        hiGain.gain.linearRampToValueAtTime(this.bgmRush ? 0.028 : 0.02, now + 0.009);
        hiGain.gain.exponentialRampToValueAtTime(0.0006, now + 0.14);
        hiOsc.connect(hiGain);
        hiGain.connect(out);
        hiOsc.start(now);
        hiOsc.stop(now + 0.16);
      }
    }
  };

  private suspendCtx = (): void => {
    if (this.ctx && this.ctx.state === 'running' && typeof this.ctx.suspend === 'function') {
      void this.ctx.suspend().catch(() => undefined);
    }
  };

  private bindVisibilityResume = (): void => {
    if (this.visibilityBound || typeof document === 'undefined') return;
    this.visibilityBound = true;
    if (typeof window !== 'undefined') {
      window.addEventListener('pagehide', () => {
        this.clearBgmTimer();
        this.suspendCtx();
      });
    }
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        this.clearBgmTimer();
        this.suspendCtx();
        return;
      }
      if (document.visibilityState === 'visible' && (this.enabled || this.bgmEnabled)) {
        if (this.ctx && this.ctx.state !== 'running') {
          void this.ctx.resume().catch(() => undefined);
        }
        if (this.bgmRequested && this.bgmEnabled) {
          this.ensureBgmTimer();
        }
      }
    });
  };

  private getOutput = (ctx: AudioContext): AudioNode => {
    if (this.masterNode) return this.masterNode;
    try {
      if (typeof ctx.createDynamicsCompressor === 'function') {
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -14;
        comp.knee.value = 18;
        comp.ratio.value = 6;
        comp.attack.value = 0.004;
        comp.release.value = 0.14;

        const master = ctx.createGain();
        master.gain.value = 0.92;
        comp.connect(master);
        master.connect(ctx.destination);
        this.masterNode = comp;
        return comp;
      }
    } catch {
      // Fallback to direct destination
    }
    this.masterNode = ctx.destination;
    return ctx.destination;
  };

  private getCtx = (forBgm = false): AudioContext | null => {
    if ((forBgm ? !this.bgmEnabled : !this.enabled) || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      try {
        this.ctx = new Ctor();
        this.masterNode = null;
        this.bindVisibilityResume();
      } catch {
        return null;
      }
    }
    if (this.ctx.state !== 'running') {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  };

  private getNoiseBuffer = (ctx: AudioContext, long = false): AudioBuffer => {
    const targetDur = long ? 0.36 : 0.14;
    if (long && this.longNoiseBuffer && this.longNoiseBuffer.sampleRate === ctx.sampleRate) {
      return this.longNoiseBuffer;
    }
    if (!long && this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const bufferSize = Math.floor(ctx.sampleRate * targetDur);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    if (long) {
      this.longNoiseBuffer = buffer;
    } else {
      this.noiseBuffer = buffer;
    }
    return buffer;
  };

  unlock = (): void => {
    if (!this.enabled && !this.bgmEnabled) return;
    const ctx = this.getCtx(!this.enabled);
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
        // Ignore unlock errors
      }
    }
    if (this.bgmRequested && this.bgmEnabled) {
      this.ensureBgmTimer();
    }
  };

  playUiTap = (): void => {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutput(ctx);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(560, now + 0.045);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.055);
  };

  playDashWhoosh = (): void => {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutput(ctx);

    // 1. 날카로운 칼바람 "슈악!"
    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2400, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + 0.14);
    filter.Q.value = 1.5;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.26, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    noise.start(now);

    // 2. 발도 금속 잔향 ("스릉!")
    const ring = ctx.createOscillator();
    const ringGain = ctx.createGain();
    ring.type = 'sine';
    ring.frequency.setValueAtTime(2650, now);
    ring.frequency.exponentialRampToValueAtTime(1680, now + 0.12);
    ringGain.gain.setValueAtTime(0.06, now);
    ringGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    ring.connect(ringGain);
    ringGain.connect(out);
    ring.start(now);
    ring.stop(now + 0.14);
  };

  playSlowMoEnter = (): void => {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutput(ctx);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(380, now);
    osc.frequency.exponentialRampToValueAtTime(118, now + 0.18);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.21);
  };

  playArrowFire = (): void => {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutput(ctx);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(840, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.1);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.12);
  };

  playBossAppear = (): void => {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutput(ctx);

    [0, 0.14, 0.28].forEach((offset, idx) => {
      const t = now + offset;
      const drum = ctx.createOscillator();
      const gain = ctx.createGain();
      drum.type = 'triangle';
      drum.frequency.setValueAtTime(idx === 2 ? 84 : 118 - idx * 14, t);
      drum.frequency.exponentialRampToValueAtTime(34, t + 0.36);
      gain.gain.setValueAtTime(0.24 + idx * 0.04, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      drum.connect(gain);
      gain.connect(out);
      drum.start(t);
      drum.stop(t + 0.4);
    });

    const gong = ctx.createOscillator();
    const gongGain = ctx.createGain();
    gong.type = 'sawtooth';
    gong.frequency.setValueAtTime(196, now + 0.14);
    gong.frequency.exponentialRampToValueAtTime(140, now + 0.72);
    const gongFilter = ctx.createBiquadFilter();
    gongFilter.type = 'lowpass';
    gongFilter.frequency.setValueAtTime(880, now + 0.14);
    gongGain.gain.setValueAtTime(0.09, now + 0.14);
    gongGain.gain.exponentialRampToValueAtTime(0.001, now + 0.74);
    gong.connect(gongFilter);
    gongFilter.connect(gongGain);
    gongGain.connect(out);
    gong.start(now + 0.14);
    gong.stop(now + 0.76);
  };

  playSliceHit = (combo: number, multiCount: number): void => {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutput(ctx);

    // 1. 묵직한 타격 펀치 서브 붐
    const thump = ctx.createOscillator();
    const thumpGain = ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(multiCount >= 2 ? 175 : 145, now);
    thump.frequency.exponentialRampToValueAtTime(42, now + 0.11);
    thumpGain.gain.setValueAtTime(multiCount >= 2 ? 0.28 : 0.2, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    thump.connect(thumpGain);
    thumpGain.connect(out);
    thump.start(now);
    thump.stop(now + 0.13);

    // 2. 절단 노이즈 버스트
    const cut = ctx.createBufferSource();
    cut.buffer = this.getNoiseBuffer(ctx);
    const cutFilter = ctx.createBiquadFilter();
    cutFilter.type = 'highpass';
    cutFilter.frequency.setValueAtTime(1900, now);
    const cutGain = ctx.createGain();
    cutGain.gain.setValueAtTime(multiCount >= 2 ? 0.18 : 0.11, now);
    cutGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    cut.connect(cutFilter);
    cutFilter.connect(cutGain);
    cutGain.connect(out);
    cut.start(now);

    // 3. 콤보 상승 5음계 카타나 링
    const idx = Math.min(PENTA.length - 1, Math.max(0, combo - 1));
    const freq = PENTA[idx] * (multiCount >= 2 ? 1.12 : 1);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.48, now + 0.09);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.23);

    // 4. 연참/고콤보 5도 하모닉 스파클
    if (multiCount >= 2 || combo >= 5) {
      const sp = ctx.createOscillator();
      const spGain = ctx.createGain();
      sp.type = 'sine';
      sp.frequency.setValueAtTime(freq * 1.5, now + 0.02);
      sp.frequency.exponentialRampToValueAtTime(freq * 2, now + 0.14);
      spGain.gain.setValueAtTime(0.11, now + 0.02);
      spGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      sp.connect(spGain);
      spGain.connect(out);
      sp.start(now + 0.02);
      sp.stop(now + 0.25);
    }
  };

  playCoinBurst = (intensity = 1): void => {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutput(ctx);
    const notes = intensity >= 2 ? [1567.98, 1975.53, 2093.0, 2637.02] : [1567.98, 2093.0, 2637.02];
    notes.forEach((f, i) => {
      const t = now + i * 0.04;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.22);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.23);
    });
  };

  playBomb = (): void => {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutput(ctx);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.34);
    gain.gain.setValueAtTime(0.36, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.38);

    // 폭발 파편 노이즈 버스트
    const boom = ctx.createBufferSource();
    boom.buffer = this.getNoiseBuffer(ctx, true);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(220, now + 0.32);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.28, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    boom.connect(filter);
    filter.connect(nGain);
    nGain.connect(out);
    boom.start(now);
  };

  playLightning = (): void => {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutput(ctx);

    // 고전압 크랙 노이즈
    const crack = ctx.createBufferSource();
    crack.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(3200, now);
    filter.Q.value = 1.2;
    const cGain = ctx.createGain();
    cGain.gain.setValueAtTime(0.22, now);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    crack.connect(filter);
    filter.connect(cGain);
    cGain.connect(out);
    crack.start(now);

    // 번개 하강 잽
    const zap = ctx.createOscillator();
    const zGain = ctx.createGain();
    zap.type = 'sawtooth';
    zap.frequency.setValueAtTime(1800, now);
    zap.frequency.exponentialRampToValueAtTime(180, now + 0.16);
    zGain.gain.setValueAtTime(0.11, now);
    zGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    zap.connect(zGain);
    zGain.connect(out);
    zap.start(now);
    zap.stop(now + 0.19);
  };

  playFlameWave = (): void => {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutput(ctx);

    const whoosh = ctx.createBufferSource();
    whoosh.buffer = this.getNoiseBuffer(ctx, true);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(320, now);
    filter.frequency.exponentialRampToValueAtTime(1450, now + 0.12);
    filter.frequency.exponentialRampToValueAtTime(240, now + 0.34);
    filter.Q.value = 1.1;
    const wGain = ctx.createGain();
    wGain.gain.setValueAtTime(0.28, now);
    wGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    whoosh.connect(filter);
    filter.connect(wGain);
    wGain.connect(out);
    whoosh.start(now);

    const boom = ctx.createOscillator();
    const bGain = ctx.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(135, now);
    boom.frequency.exponentialRampToValueAtTime(36, now + 0.25);
    bGain.gain.setValueAtTime(0.24, now);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.27);
    boom.connect(bGain);
    bGain.connect(out);
    boom.start(now);
    boom.stop(now + 0.28);
  };

  playSakuraRush = (): void => {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutput(ctx);

    // 대북 롤 펀치
    const drum = ctx.createOscillator();
    const dGain = ctx.createGain();
    drum.type = 'triangle';
    drum.frequency.setValueAtTime(145, now);
    drum.frequency.exponentialRampToValueAtTime(42, now + 0.24);
    dGain.gain.setValueAtTime(0.26, now);
    dGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    drum.connect(dGain);
    dGain.connect(out);
    drum.start(now);
    drum.stop(now + 0.28);

    const notes = [440, 523.25, 659.25, 880, 1046.5];
    notes.forEach((f, i) => {
      const t = now + i * 0.048;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  };

  playSynergyAwaken = (): void => {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutput(ctx);

    // 공명 각성: 대북 + 천상 코드 스웰 + 상승 반짝임 아르페지오
    const chord = [293.66, 440, 587.33, 659.25, 880];
    chord.forEach((f, i) => {
      const t = now + i * 0.055;
      const osc = ctx.createOscillator();
      const sp = ctx.createOscillator();
      const gain = ctx.createGain();
      const spGain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      sp.type = 'sine';
      sp.frequency.setValueAtTime(f * 2, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.14, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.65);
      spGain.gain.setValueAtTime(0.0001, t);
      spGain.gain.linearRampToValueAtTime(0.06, t + 0.015);
      spGain.gain.exponentialRampToValueAtTime(0.0006, t + 0.5);
      osc.connect(gain);
      sp.connect(spGain);
      gain.connect(out);
      spGain.connect(out);
      osc.start(t);
      sp.start(t);
      osc.stop(t + 0.68);
      sp.stop(t + 0.52);
    });

    const taiko = ctx.createOscillator();
    const tGain = ctx.createGain();
    taiko.type = 'triangle';
    taiko.frequency.setValueAtTime(125, now);
    taiko.frequency.exponentialRampToValueAtTime(34, now + 0.4);
    tGain.gain.setValueAtTime(0.32, now);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    taiko.connect(tGain);
    tGain.connect(out);
    taiko.start(now);
    taiko.stop(now + 0.44);
  };

  playGachaSummon = (rarity: GachaRarity): void => {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutput(ctx);

    const patterns: Record<GachaRarity, number[]> = {
      rare: [523.25, 659.25, 783.99],
      epic: [523.25, 659.25, 783.99, 1046.5],
      legendary: [440, 587.33, 659.25, 880, 1174.66],
      mythic: [293.66, 440, 587.33, 739.99, 880, 1174.66, 1479.98],
    };

    if (rarity === 'legendary' || rarity === 'mythic') {
      const taiko = ctx.createOscillator();
      const tGain = ctx.createGain();
      taiko.type = 'triangle';
      taiko.frequency.setValueAtTime(132, now);
      taiko.frequency.exponentialRampToValueAtTime(32, now + 0.45);
      tGain.gain.setValueAtTime(0.34, now);
      tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      taiko.connect(tGain);
      tGain.connect(out);
      taiko.start(now);
      taiko.stop(now + 0.5);
    }

    const notes = patterns[rarity];
    notes.forEach((f, i) => {
      const t = now + i * 0.06;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i === notes.length - 1 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, t);
      const dur = i === notes.length - 1 ? 0.68 : 0.3;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(rarity === 'mythic' ? 0.16 : 0.13, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    });
  };

  playComboMilestone = (milestone: number): void => {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutput(ctx);
    const base = milestone >= 30 ? 1.25 : milestone >= 20 ? 1.12 : 1;
    const notes = [587.33, 739.99, 880, 1174.66].map((f) => f * base);
    notes.forEach((f, i) => {
      const t = now + i * 0.045;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.34);
    });
  };

  playScrollSelect = (): void => {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutput(ctx);

    const unfurl = ctx.createBufferSource();
    unfurl.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(2200, now + 0.1);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.14, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    unfurl.connect(filter);
    filter.connect(nGain);
    nGain.connect(out);
    unfurl.start(now);

    const stamp = ctx.createOscillator();
    const sGain = ctx.createGain();
    stamp.type = 'triangle';
    stamp.frequency.setValueAtTime(587.33, now + 0.04);
    stamp.frequency.exponentialRampToValueAtTime(880, now + 0.16);
    sGain.gain.setValueAtTime(0.14, now + 0.04);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    stamp.connect(sGain);
    sGain.connect(out);
    stamp.start(now + 0.04);
    stamp.stop(now + 0.26);
  };

  playBossHit = (): void => {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutput(ctx);

    const bodyOsc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    bodyOsc.type = 'triangle';
    bodyOsc.frequency.setValueAtTime(175, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(52, now + 0.2);
    bodyGain.gain.setValueAtTime(0.32, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    bodyOsc.connect(bodyGain);
    bodyGain.connect(out);
    bodyOsc.start(now);
    bodyOsc.stop(now + 0.23);

    const clangOsc = ctx.createOscillator();
    const clangGain = ctx.createGain();
    clangOsc.type = 'square';
    clangOsc.frequency.setValueAtTime(560, now);
    clangOsc.frequency.exponentialRampToValueAtTime(280, now + 0.12);
    clangGain.gain.setValueAtTime(0.1, now);
    clangGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    clangOsc.connect(clangGain);
    clangGain.connect(out);
    clangOsc.start(now);
    clangOsc.stop(now + 0.14);
  };

  playBossDefeat = (): void => {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutput(ctx);

    [0, 0.12].forEach((offset, i) => {
      const boomOsc = ctx.createOscillator();
      const boomGain = ctx.createGain();
      boomOsc.type = 'triangle';
      boomOsc.frequency.setValueAtTime(i === 0 ? 140 : 112, now + offset);
      boomOsc.frequency.exponentialRampToValueAtTime(32, now + offset + 0.44);
      boomGain.gain.setValueAtTime(0.34, now + offset);
      boomGain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.46);
      boomOsc.connect(boomGain);
      boomGain.connect(out);
      boomOsc.start(now + offset);
      boomOsc.stop(now + offset + 0.48);
    });

    const notes = [392.0, 523.25, 659.25, 783.99, 1046.5, 1174.66];
    notes.forEach((f, i) => {
      const t = now + i * 0.058;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.44);
    });
  };

  playShieldBreak = (): void => {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutput(ctx);

    const freqs = [1046.5, 783.99, 1318.5];
    freqs.forEach((f, i) => {
      const t = now + i * 0.035;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.72, t + 0.24);
      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.27);
    });
  };

  playShieldShatterBreak = (): void => {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutput(ctx);

    const crack = ctx.createBufferSource();
    crack.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(2200, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.24, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    crack.connect(filter);
    filter.connect(nGain);
    nGain.connect(out);
    crack.start(now);

    [1318.5, 1760, 2093].forEach((f, i) => {
      const t = now + i * 0.025;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.55, t + 0.22);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.25);
    });
  };

  playGraze = (): void => {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutput(ctx);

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
    gain1.gain.linearRampToValueAtTime(0.15, now + 0.008);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    gain2.gain.setValueAtTime(0.0001, now + 0.03);
    gain2.gain.linearRampToValueAtTime(0.1, now + 0.042);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.19);

    osc1.connect(gain1);
    osc2.connect(gain2);
    gain1.connect(out);
    gain2.connect(out);
    osc1.start(now);
    osc2.start(now + 0.03);
    osc1.stop(now + 0.16);
    osc2.stop(now + 0.2);
  };

  playParry = (): void => {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutput(ctx);

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();
    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(1520, now);
    osc1.frequency.exponentialRampToValueAtTime(2360, now + 0.06);
    osc2.frequency.setValueAtTime(3040, now);
    osc2.frequency.exponentialRampToValueAtTime(1980, now + 0.26);

    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(out);
    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.31);
    osc2.stop(now + 0.31);

    const punch = ctx.createOscillator();
    const pGain = ctx.createGain();
    punch.type = 'sine';
    punch.frequency.setValueAtTime(220, now);
    punch.frequency.exponentialRampToValueAtTime(60, now + 0.09);
    pGain.gain.setValueAtTime(0.22, now);
    pGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    punch.connect(pGain);
    pGain.connect(out);
    punch.start(now);
    punch.stop(now + 0.11);
  };

  playShieldClank = (): void => {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutput(ctx);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(310, now);
    osc.frequency.exponentialRampToValueAtTime(130, now + 0.12);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.14);
  };

  playNewRecord = (): void => {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutput(ctx);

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

      const dur = i === notes.length - 1 ? 0.58 : 0.3;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.15, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      sparkleGain.gain.setValueAtTime(0.0001, t);
      sparkleGain.gain.linearRampToValueAtTime(0.055, t + 0.012);
      sparkleGain.gain.exponentialRampToValueAtTime(0.0008, t + dur * 0.75);

      osc.connect(gain);
      sparkle.connect(sparkleGain);
      gain.connect(out);
      sparkleGain.connect(out);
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
    const out = this.getOutput(ctx);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(82, now + 0.32);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.35);
  };
}

export const slashAudio = new SlashAudioEngine();
