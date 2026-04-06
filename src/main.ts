import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { TitleScene } from './scenes/TitleScene';
import { IntroScene } from './scenes/IntroScene';
import { GameScene } from './scenes/GameScene';
import { EndScene } from './scenes/EndScene';

// Use Canvas renderer when ?renderer=canvas is in URL (for headless testing)
const params = new URLSearchParams(window.location.search);
const renderType = params.get('renderer') === 'canvas' ? Phaser.CANVAS : Phaser.AUTO;

const config: Phaser.Types.Core.GameConfig = {
  type: renderType,
  width: 480,
  height: 720,
  parent: document.body,
  backgroundColor: '#1a1a2e',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { x: 0, y: 750 }, // lighter gravity for kid-friendly feel
      debug: false,
    },
  },
  scene: [BootScene, TitleScene, IntroScene, GameScene, EndScene],
  input: {
    activePointers: 3,
  },
  render: {
    pixelArt: false,
    antialias: true,
  },
};

const game = new Phaser.Game(config);
// Expose for automated testing
(window as unknown as Record<string, unknown>).__PHASER_GAME = game;
