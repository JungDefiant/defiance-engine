//AI generated tests using DeepSeek LLM
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { CreateSoundAsync, CreateStreamingSoundAsync } from '@babylonjs/core';
import { getAudioState, getCampaignState } from '../modules/GameStateModule';
import { playSFX, playMusic } from '../modules/AudioModule';

vi.mock('@babylonjs/core', () => ({
  CreateSoundAsync: vi.fn(),
  CreateStreamingSoundAsync: vi.fn(),
}));

vi.mock('./GameStateModule', () => ({
  getAudioState: vi.fn(),
  getCampaignState: vi.fn(),
}));

type MockSound = { play: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> };
const makeSound = (): MockSound => ({ play: vi.fn(), stop: vi.fn() });

const makeAudioState = () => ({
  sfxMap: new Map<string, MockSound>(),
  musicMap: new Map<string, MockSound>(),
  audioEngine: { unlockAsync: vi.fn().mockResolvedValue(undefined) },
  currentMusic: undefined as MockSound | undefined,
});

/** Flush the `void ...then().catch()` microtask chain in playMusic. */
const flush = () => new Promise<void>((r) => setTimeout(r, 0));

beforeEach(() => {
  vi.resetAllMocks();
});

// ─────────────────────────────────────────────────────────────────────────────
describe('playSFX', () => {
  let audioState: ReturnType<typeof makeAudioState>;

  beforeEach(() => {
    audioState = makeAudioState();
    vi.mocked(getAudioState).mockReturnValue(audioState as any);
  });

  it('creates, caches, unlocks, and plays on cache miss', async () => {
    const sound = makeSound();
    vi.mocked(CreateSoundAsync).mockResolvedValue(sound as any);

    await playSFX('laser', 'assets/sfx');

    expect(CreateSoundAsync).toHaveBeenCalledWith('laser', 'assets/sfx/laser');
    expect(audioState.sfxMap.get('laser')).toBe(sound);
    expect(audioState.audioEngine.unlockAsync).toHaveBeenCalledOnce();
    expect(sound.play).toHaveBeenCalledOnce();
  });

  it('uses cached sound without recreating or overwriting', async () => {
    const cached = makeSound();
    audioState.sfxMap.set('laser', cached);

    await playSFX('laser', 'assets/sfx');

    expect(CreateSoundAsync).not.toHaveBeenCalled();
    expect(audioState.sfxMap.get('laser')).toBe(cached);
    expect(cached.play).toHaveBeenCalledOnce();
    expect(audioState.audioEngine.unlockAsync).toHaveBeenCalledOnce();
  });

  it('still plays but does not cache when audio state is missing', async () => {
    vi.mocked(getAudioState).mockReturnValue(undefined as any);
    const sound = makeSound();
    vi.mocked(CreateSoundAsync).mockResolvedValue(sound as any);

    await playSFX('laser', 'assets/sfx');

    expect(CreateSoundAsync).toHaveBeenCalledWith('laser', 'assets/sfx/laser');
    expect(sound.play).toHaveBeenCalledOnce();
  });

  it('unlocks the audio engine before playing', async () => {
    const order: string[] = [];
    const sound = makeSound();
    sound.play.mockImplementation(() => order.push('play'));
    audioState.audioEngine.unlockAsync.mockImplementation(async () => {
      order.push('unlock');
    });
    vi.mocked(CreateSoundAsync).mockResolvedValue(sound as any);

    await playSFX('laser', 'assets/sfx');

    expect(order).toEqual(['unlock', 'play']);
  });

  it('propagates unlockAsync rejection, skips play, but keeps the cached sound', async () => {
    const sound = makeSound();
    vi.mocked(CreateSoundAsync).mockResolvedValue(sound as any);
    audioState.audioEngine.unlockAsync.mockRejectedValue(new Error('locked'));

    await expect(playSFX('laser', 'assets/sfx')).rejects.toThrow('locked');
    expect(sound.play).not.toHaveBeenCalled();
    // NOTE: the sound is cached before the unlock await.
    expect(audioState.sfxMap.get('laser')).toBe(sound);
  });

  it('propagates CreateSoundAsync rejection without caching or unlocking', async () => {
    vi.mocked(CreateSoundAsync).mockRejectedValue(new Error('load fail'));

    await expect(playSFX('laser', 'assets/sfx')).rejects.toThrow('load fail');
    expect(audioState.sfxMap.size).toBe(0);
    expect(audioState.audioEngine.unlockAsync).not.toHaveBeenCalled();
  });

  it('documents the concurrent-call race: both create, only the first is cached', async () => {
    const a = makeSound();
    const b = makeSound();
    vi.mocked(CreateSoundAsync)
      .mockResolvedValueOnce(a as any)
      .mockResolvedValueOnce(b as any);

    await Promise.all([
      playSFX('laser', 'assets/sfx'),
      playSFX('laser', 'assets/sfx'),
    ]);

    expect(CreateSoundAsync).toHaveBeenCalledTimes(2);
    expect(audioState.sfxMap.get('laser')).toBe(a);
    expect(a.play).toHaveBeenCalledOnce();
    // The losing sound is orphaned but still plays — a real bug to flag.
    expect(b.play).toHaveBeenCalledOnce();
  });

  it('documents the double-slash when baseUrl ends with "/"', async () => {
    const sound = makeSound();
    vi.mocked(CreateSoundAsync).mockResolvedValue(sound as any);

    await playSFX('laser', 'assets/sfx/');

    expect(CreateSoundAsync).toHaveBeenCalledWith('laser', 'assets/sfx//laser');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('playMusic', () => {
  let audioState: ReturnType<typeof makeAudioState>;

  beforeEach(() => {
    audioState = makeAudioState();
    vi.mocked(getAudioState).mockReturnValue(audioState as any);
    vi.mocked(getCampaignState).mockReturnValue({} as any);
  });

  it('creates, caches, sets currentMusic, unlocks, and plays on cache miss', async () => {
    const music = makeSound();
    vi.mocked(CreateStreamingSoundAsync).mockResolvedValue(music as any);

    await playMusic('theme');
    await flush();

    expect(CreateStreamingSoundAsync).toHaveBeenCalledWith(
      'theme',
      'data/audio/music/theme',
      { loop: true },
    );
    expect(audioState.musicMap.get('theme')).toBe(music);
    expect(audioState.currentMusic).toBe(music);
    expect(audioState.audioEngine.unlockAsync).toHaveBeenCalledOnce();
    expect(music.play).toHaveBeenCalledOnce();
  });

  it('reuses cached music without calling CreateStreamingSoundAsync', async () => {
    const music = makeSound();
    audioState.musicMap.set('theme', music);

    await playMusic('theme');
    await flush();

    expect(CreateStreamingSoundAsync).not.toHaveBeenCalled();
    expect(audioState.currentMusic).toBe(music);
    expect(music.play).toHaveBeenCalledOnce();
  });

  it('stops the previously playing music', async () => {
    const prev = makeSound();
    const next = makeSound();
    audioState.currentMusic = prev;
    vi.mocked(CreateStreamingSoundAsync).mockResolvedValue(next as any);

    await playMusic('theme');
    await flush();

    expect(prev.stop).toHaveBeenCalledOnce();
    expect(audioState.currentMusic).toBe(next);
  });

  it('does not call stop when no music was previously playing', async () => {
    const next = makeSound();
    vi.mocked(CreateStreamingSoundAsync).mockResolvedValue(next as any);

    await playMusic('theme');
    await flush();

    expect(audioState.currentMusic).toBe(next);
  });

  it('swallows unlockAsync rejection: no play, but currentMusic is still swapped', async () => {
    const music = makeSound();
    vi.mocked(CreateStreamingSoundAsync).mockResolvedValue(music as any);
    audioState.audioEngine.unlockAsync.mockRejectedValue(new Error('nope'));

    await expect(playMusic('theme')).resolves.toBeUndefined();
    await flush();

    expect(music.play).not.toHaveBeenCalled();
    // NOTE: currentMusic is assigned before unlock, so state says "playing"
    // even though the track never started. Worth flagging.
    expect(audioState.currentMusic).toBe(music);
  });

  it('propagates CreateStreamingSoundAsync rejection without touching state', async () => {
    vi.mocked(CreateStreamingSoundAsync).mockRejectedValue(new Error('load fail'));

    await expect(playMusic('theme')).rejects.toThrow('load fail');
    expect(audioState.musicMap.size).toBe(0);
    expect(audioState.currentMusic).toBeUndefined();
  });

  it('calls getCampaignState even though the result is never used (dead call)', async () => {
    const music = makeSound();
    vi.mocked(CreateStreamingSoundAsync).mockResolvedValue(music as any);

    await playMusic('theme');
    await flush();

    expect(getCampaignState).toHaveBeenCalledOnce();
  });
});