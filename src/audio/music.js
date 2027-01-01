import { url } from '../core/assets.js';

// public/music/<level>.mp3 is your own file if you add one; otherwise the bundled default plays.
export function createMusic() {
  const audio = new Audio();
  audio.loop = true;
  audio.volume = 0.4;
  let current = null;
  let muted = false;
  let unlocked = false;

  const start = () => {
    if (unlocked && !muted) audio.play().catch(() => {});
  };

  return {
    play(key) {
      if (key === current) return;
      current = key;
      // A missing file comes back as the HTML page, which fails to decode and lands here.
      audio.onerror = () => {
        audio.onerror = null;
        audio.src = url(`music/default/${key}.mp3`);
        start();
      };
      audio.src = url(`music/${key}.mp3`);
      start();
    },
    // Browsers only allow audio to begin from a click or tap.
    unlock() {
      unlocked = true;
      start();
    },
    mute(value) {
      muted = value;
      if (muted) audio.pause();
      else start();
    },
  };
}
