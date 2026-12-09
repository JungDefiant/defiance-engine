import { CreateSoundAsync, CreateStreamingSoundAsync } from "@babylonjs/core";
import { getAudioState } from "./GameStateModule";
import { getPublicRoot } from "./Utils";

export async function playSFX(sfxId: string) {
    const audioState = getAudioState();
    let sound = audioState && audioState.sfxMap.get(sfxId);
    if (!sound) {
        sound = await CreateSoundAsync(
            sfxId,
            `${getPublicRoot()}/audio/sfx/${sfxId}`,
        );
    }

    if (audioState) {
        if (!audioState.sfxMap.has(sfxId)) {
            audioState.sfxMap.set(sfxId, sound);
        }
        await audioState.audioEngine.unlockAsync();
    }
    sound.play();
}

export async function playMusic(musicId: string) {
    const audioState = getAudioState();

    let music = audioState.musicMap.get(musicId);
    if (!music) {
        music = await CreateStreamingSoundAsync(
            musicId,
            `${getPublicRoot()}/audio/music/${musicId}`,
            {
                loop: true,
            },
        );
        audioState.musicMap.set(musicId, music);
    }

    if (audioState.currentMusic) {
        audioState.currentMusic.stop();
    }
    audioState.currentMusic = music;

    void audioState.audioEngine
        .unlockAsync()
        .then(() => {
            music?.play();
        })
        .catch(() => {});
}
