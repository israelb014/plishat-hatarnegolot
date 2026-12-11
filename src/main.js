import Phaser from 'phaser';
import './fonts.css';
import { installInput } from './input.js';
import { save } from './save.js';
import { registerServiceWorker, platform, debug } from './platform.js';
import { setSuspended, music } from './audio.js';
import { W, H } from './ui.js';
import Boot from './scenes/Boot.js';
import Splash from './scenes/Splash.js';
import Menu from './scenes/Menu.js';
import TwoPlayer from './scenes/TwoPlayer.js';
import Hangar from './scenes/Hangar.js';
import MapScene from './scenes/Map.js';
import Settings from './scenes/Settings.js';
import Game from './scenes/Game.js';
import HUD from './scenes/HUD.js';
import Pause from './scenes/Pause.js';
import Results from './scenes/Results.js';
import GameOver from './scenes/GameOver.js';
import Dialog from './scenes/Dialog.js';

async function start() {
  await save.load();
  try {
    await Promise.all(['500', '800', '900'].map((w) => document.fonts.load(`${w} 40px Rubik`, 'אבג 123')));
  } catch { /* fallback font */ }
  document.getElementById('boot')?.remove();
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: W,
    height: H,
    backgroundColor: '#07031a',
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    render: { antialias: true, pixelArt: false, roundPixels: false, powerPreference: 'high-performance', maxTextures: 8 },
    input: { activePointers: 3, gamepad: false },
    fps: { target: 60 },
    disableContextMenu: true,
    banner: false,
    scene: [Boot, Splash, Menu, TwoPlayer, Hangar, MapScene, Settings, Game, HUD, Pause, Results, GameOver, Dialog],
  });
  installInput(game);
  window.__game = game;
  // Android immersive mode and rotation settle after the first layout: measure again.
  window.addEventListener('resize', () => { setTimeout(() => game.scale.refresh(), 100); setTimeout(() => game.scale.refresh(), 600); });

  const suspend = (s) => {
    setSuspended(s);
    const g = game.scene.getScene('Game');
    if (s && g && game.scene.isActive('Game') && !game.scene.isActive('Pause') && g.canPause?.()) g.pauseGame();
  };
  document.addEventListener('visibilitychange', () => suspend(document.hidden));
  if (platform() === 'android') {
    const App = window.Capacitor?.Plugins?.App;
    App?.addListener('pause', () => suspend(true));
    App?.addListener('resume', () => { suspend(false); music.refresh(); });
    App?.addListener('backButton', () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape' }));
      setTimeout(() => window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', code: 'Escape' })), 60);
    });
  }
  if (!debug.level) registerServiceWorker();
}
start();
