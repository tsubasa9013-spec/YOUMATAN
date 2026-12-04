import { Game } from './game.js';
const canvas = document.querySelector('#game');
const game = new Game(canvas);
game.start();
const soundButton = document.querySelector('#sound-toggle');
soundButton.addEventListener('click', () => {
  game.soundEnabled = !game.soundEnabled;
  soundButton.textContent = game.soundEnabled ? '♪ SOUND: ON' : '♪ SOUND: OFF';
});
document.querySelectorAll('[data-key]').forEach(button => {
  const key = button.dataset.key;
  const down = e => { e.preventDefault(); game.setVirtualKey(key, true); if (game.state !== 'playing') window.dispatchEvent(new KeyboardEvent('keydown', { key: key === 'z' ? 'z' : key, bubbles: true })); };
  const up = e => { e.preventDefault(); game.setVirtualKey(key, false); if (game.state !== 'playing') window.dispatchEvent(new KeyboardEvent('keyup', { key: key === 'z' ? 'z' : key, bubbles: true })); };
  button.addEventListener('pointerdown', down);
  button.addEventListener('pointerup', up);
  button.addEventListener('pointercancel', up);
  button.addEventListener('pointerleave', up);
});
window.addEventListener('contextmenu', e => e.preventDefault());
