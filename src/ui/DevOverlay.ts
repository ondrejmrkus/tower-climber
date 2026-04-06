import Phaser from 'phaser';
import { TelemetryManager } from '../systems/TelemetryManager';
import { DifficultyManager } from '../systems/DifficultyManager';

export class DevOverlay {
  private scene: Phaser.Scene;
  private telemetry: TelemetryManager;
  private difficulty: DifficultyManager;
  private container: Phaser.GameObjects.Container;
  private bg: Phaser.GameObjects.Rectangle;
  private textDisplay: Phaser.GameObjects.Text;
  private visible = false;

  constructor(scene: Phaser.Scene, telemetry: TelemetryManager, difficulty: DifficultyManager) {
    this.scene = scene;
    this.telemetry = telemetry;
    this.difficulty = difficulty;

    const w = 260;
    const h = 200;
    const x = scene.scale.width - w - 8;
    const y = 50;

    this.container = scene.add.container(x, y);
    this.container.setScrollFactor(0);
    this.container.setDepth(200);

    this.bg = scene.add.rectangle(0, 0, w, h, 0x000000, 0.8);
    this.bg.setOrigin(0, 0);
    this.bg.setStrokeStyle(1, 0x444444);

    this.textDisplay = scene.add.text(8, 8, '', {
      fontSize: '11px',
      color: '#00ff00',
      fontFamily: 'monospace',
      lineSpacing: 4,
    });

    this.container.add([this.bg, this.textDisplay]);
    this.container.setVisible(false);

    // F9 toggle
    if (scene.input.keyboard) {
      scene.input.keyboard.on('keydown-F9', () => {
        this.toggle();
      });
    }
  }

  toggle(): void {
    this.visible = !this.visible;
    this.container.setVisible(this.visible);
  }

  update(floorNumber: number, attempts: number): void {
    if (!this.visible) return;

    const stats = this.telemetry.getSessionStats();
    const successRate = this.difficulty.getSuccessRate();
    const level = this.difficulty.getLevel();

    const lines = [
      `--- DEV TELEMETRY (F9) ---`,
      `Floor: ${floorNumber}  Attempts: ${attempts}`,
      `Difficulty: ${level.toFixed(2)}`,
      `Success Rate: ${(successRate * 100).toFixed(0)}%`,
      `Floors Done: ${stats.floorsCompleted}`,
      `Floors Skipped: ${stats.floorsSkipped}`,
      `Total Attempts: ${stats.totalAttempts}`,
      `Session Time: ${(stats.totalTime / 1000).toFixed(0)}s`,
      `Events Logged: ${this.telemetry.getEvents().length}`,
      ``,
      `Obs Speed: ${this.difficulty.getObstacleSpeed().toFixed(0)}`,
      `Plat Width: ${this.difficulty.getPlatformWidth().toFixed(0)}`,
      `Gap Dist: ${this.difficulty.getGapDistance().toFixed(0)}`,
    ];

    this.textDisplay.setText(lines.join('\n'));
  }

  destroy(): void {
    this.container.destroy();
  }
}
