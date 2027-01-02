import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { slashAudio } from '@/services/audio/slashAudio';

class MockAudioParam {
  value = 0;
  setValueAtTime = vi.fn();
  linearRampToValueAtTime = vi.fn();
  exponentialRampToValueAtTime = vi.fn();
}

const createdOscillators: Array<{ start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> }> = [];
let mockCtxInstance: MockAudioContext | null = null;

class MockAudioContext {
  state = 'running';
  currentTime = 0;
  sampleRate = 44100;
  destination = {};
  resume = vi.fn(() => Promise.resolve());
  suspend = vi.fn(() => Promise.resolve());

  constructor() {
    mockCtxInstance = this;
  }

  createOscillator = vi.fn(() => {
    const osc = {
      type: 'sine',
      frequency: new MockAudioParam(),
      connect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
    };
    createdOscillators.push(osc);
    return osc;
  });

  createGain = vi.fn(() => ({
    gain: new MockAudioParam(),
    connect: vi.fn(),
  }));

  createBiquadFilter = vi.fn(() => ({
    type: 'lowpass',
    frequency: new MockAudioParam(),
    Q: new MockAudioParam(),
    connect: vi.fn(),
  }));

  createBuffer = vi.fn((_channels: number, length: number) => ({
    sampleRate: 44100,
    getChannelData: () => new Float32Array(length),
  }));

  createBufferSource = vi.fn(() => ({
    buffer: null,
    connect: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
  }));

  createDynamicsCompressor = vi.fn(() => ({
    threshold: new MockAudioParam(),
    knee: new MockAudioParam(),
    ratio: new MockAudioParam(),
    attack: new MockAudioParam(),
    release: new MockAudioParam(),
    connect: vi.fn(),
  }));
}

describe('slashAudio (v1.3.0 Web Audio Engine)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    createdOscillators.length = 0;
    mockCtxInstance = null;
    (window as unknown as { AudioContext: unknown }).AudioContext = MockAudioContext;
    slashAudio.setEnabled(true);
    slashAudio.setBgmEnabled(true);
    slashAudio.setBgmMode('lobby');
    slashAudio.setBgmRush(false);
    slashAudio.setBgmCombo(0);
    // Reset internal cached ctx on singleton so fresh mock attaches
    (slashAudio as unknown as { ctx: null; masterNode: null }).ctx = null;
    (slashAudio as unknown as { ctx: null; masterNode: null }).masterNode = null;
  });

  afterEach(() => {
    slashAudio.stopBgm();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('plays lobby & battle BGM with rush and combo escalation and stops cleanly', () => {
    slashAudio.startBgm();
    vi.advanceTimersByTime(1000);
    expect(mockCtxInstance).not.toBeNull();
    expect(createdOscillators.length).toBeGreaterThan(0);

    const afterLobby = createdOscillators.length;
    slashAudio.setBgmMode('play');
    slashAudio.setBgmCombo(10);
    slashAudio.setBgmRush(true);
    vi.advanceTimersByTime(1000);
    expect(createdOscillators.length).toBeGreaterThan(afterLobby + 5);

    const countBeforeStop = createdOscillators.length;
    slashAudio.stopBgm();
    vi.advanceTimersByTime(2000);
    expect(createdOscillators.length).toBe(countBeforeStop);
  });

  it('suppresses all audio synthesis when disabled', () => {
    slashAudio.setEnabled(false);
    slashAudio.setBgmEnabled(false);
    slashAudio.startBgm();
    slashAudio.playSliceHit(5, 3);
    slashAudio.playGachaSummon('mythic');
    slashAudio.playSynergyAwaken();
    vi.advanceTimersByTime(1000);
    expect(createdOscillators.length).toBe(0);
  });

  it('keeps BGM playing independently when SFX is disabled and mutes only SFX', () => {
    slashAudio.setEnabled(false);
    slashAudio.setBgmEnabled(true);
    slashAudio.playSliceHit(5, 3);
    slashAudio.playUiTap();
    expect(createdOscillators.length).toBe(0);

    slashAudio.startBgm();
    vi.advanceTimersByTime(1000);
    expect(createdOscillators.length).toBeGreaterThan(0);
  });

  it('suspends AudioContext when page becomes hidden and resumes when visible', () => {
    slashAudio.startBgm();
    vi.advanceTimersByTime(500);
    expect(mockCtxInstance).not.toBeNull();
    const ctx = mockCtxInstance!;
    ctx.state = 'running';

    const originalDesc = Object.getOwnPropertyDescriptor(document, 'visibilityState');
    try {
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        get: () => 'hidden',
      });
      document.dispatchEvent(new Event('visibilitychange'));
      expect(ctx.suspend).toHaveBeenCalledTimes(1);

      ctx.state = 'suspended';
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        get: () => 'visible',
      });
      document.dispatchEvent(new Event('visibilitychange'));
      expect(ctx.resume).toHaveBeenCalled();
    } finally {
      if (originalDesc) {
        Object.defineProperty(document, 'visibilityState', originalDesc);
      } else {
        delete (document as unknown as { visibilityState?: string }).visibilityState;
      }
    }
  });

  it('triggers every v1.3.0 SFX cleanly through the master compressor bus', () => {
    slashAudio.playUiTap();
    slashAudio.playDashWhoosh();
    slashAudio.playSlowMoEnter();
    slashAudio.playArrowFire();
    slashAudio.playBossAppear();
    slashAudio.playSliceHit(8, 3);
    slashAudio.playCoinBurst(2);
    slashAudio.playBomb();
    slashAudio.playLightning();
    slashAudio.playFlameWave();
    slashAudio.playSakuraRush();
    slashAudio.playSynergyAwaken();
    slashAudio.playGachaSummon('rare');
    slashAudio.playGachaSummon('epic');
    slashAudio.playGachaSummon('legendary');
    slashAudio.playGachaSummon('mythic');
    slashAudio.playComboMilestone(20);
    slashAudio.playScrollSelect();
    slashAudio.playBossHit();
    slashAudio.playBossDefeat();
    slashAudio.playShieldBreak();
    slashAudio.playShieldShatterBreak();
    slashAudio.playGraze();
    slashAudio.playParry();
    slashAudio.playShieldClank();
    slashAudio.playNewRecord();
    slashAudio.playFail();

    expect(mockCtxInstance?.createDynamicsCompressor).toHaveBeenCalledTimes(1);
    expect(createdOscillators.length).toBeGreaterThan(45);
  });
});
