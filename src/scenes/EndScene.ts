import Phaser from 'phaser';
import { TelemetryManager } from '../systems/TelemetryManager';

interface EndSceneData {
  telemetry: TelemetryManager;
  floorsCompleted: number;
  floorsSkipped: number;
  totalAttempts: number;
  totalTime: number;
  gemsCollected: number;
  highestFloor: number;
}

export class EndScene extends Phaser.Scene {
  private endData!: EndSceneData;

  constructor() {
    super({ key: 'EndScene' });
  }

  init(data: EndSceneData): void {
    this.endData = data;
  }

  create(): void {
    const W = this.scale.width;
    const H = this.scale.height;
    const d = this.endData;

    this.add.rectangle(W / 2, H / 2, W, H, 0x1a1a2e);

    // Title
    this.add.text(W / 2, 80, `You made it to\nFloor ${d.highestFloor}!`, {
      fontSize: '32px',
      color: '#f1c40f',
      fontFamily: 'Arial, sans-serif',
      fontStyle: 'bold',
      align: 'center',
    }).setOrigin(0.5, 0.5);

    // Stats
    const stats = [
      `Floors completed: ${d.floorsCompleted}`,
      `Floors skipped: ${d.floorsSkipped}`,
      d.gemsCollected > 0 ? `Stars collected: ${d.gemsCollected}` : '',
      `You tried ${d.totalAttempts} times and never gave up!`,
    ].filter(Boolean);

    this.add.text(W / 2, 200, stats.join('\n'), {
      fontSize: '18px',
      color: '#ffffff',
      fontFamily: 'Arial, sans-serif',
      align: 'center',
      lineSpacing: 10,
    }).setOrigin(0.5, 0.5);

    // Time
    const mins = Math.floor(d.totalTime / 60000);
    const secs = Math.floor((d.totalTime % 60000) / 1000);
    this.add.text(W / 2, 280, `Time: ${mins}m ${secs}s`, {
      fontSize: '16px',
      color: '#aaaaaa',
      fontFamily: 'Arial, sans-serif',
    }).setOrigin(0.5, 0.5);

    // Persistence metrics (dev mode)
    if (d.telemetry) {
      const metrics = d.telemetry.computePersistenceMetrics();
      const metricsText = [
        '--- Persistence Metrics ---',
        `Avg Retry Count: ${metrics.retryCount}`,
        `Active/Idle Ratio: ${metrics.activeIdleRatio}`,
        `Strategy Evolution: ${metrics.strategyEvolution}`,
        `Recovery Speed: ${metrics.recoverySpeed}ms`,
        `Voluntary Difficulty: ${(metrics.voluntaryDifficulty * 100).toFixed(0)}%`,
        `Completion Persistence: ${(metrics.completionPersistence * 100).toFixed(0)}%`,
      ];

      this.add.text(W / 2, 420, metricsText.join('\n'), {
        fontSize: '12px',
        color: '#00ff00',
        fontFamily: 'monospace',
        align: 'center',
        lineSpacing: 4,
      }).setOrigin(0.5, 0.5);
    }

    // Export button
    const exportBg = this.add.rectangle(W / 2 - 80, 540, 130, 36, 0x2c3e50);
    exportBg.setStrokeStyle(1, 0x5dade2);
    this.add.text(W / 2 - 80, 540, 'Export Data', {
      fontSize: '14px',
      color: '#5dade2',
      fontFamily: 'Arial, sans-serif',
    }).setOrigin(0.5, 0.5);
    exportBg.setInteractive({ useHandCursor: true });
    exportBg.on('pointerdown', () => {
      if (d.telemetry) d.telemetry.exportJSON();
    });

    // Play again button
    const playBg = this.add.rectangle(W / 2 + 80, 540, 130, 36, 0x2ecc71);
    this.add.text(W / 2 + 80, 540, 'Play Again', {
      fontSize: '14px',
      color: '#ffffff',
      fontFamily: 'Arial, sans-serif',
      fontStyle: 'bold',
    }).setOrigin(0.5, 0.5);
    playBg.setInteractive({ useHandCursor: true });
    playBg.on('pointerdown', () => {
      this.cameras.main.fadeOut(300, 0, 0, 0);
      this.time.delayedCall(300, () => {
        this.scene.start('GameScene');
      });
    });

    // Celebratory particles
    for (let i = 0; i < 20; i++) {
      const px = Phaser.Math.Between(20, W - 20);
      const star = this.add.star(px, -20, 4, 3, 7, 0xf1c40f);
      this.tweens.add({
        targets: star,
        y: H + 20,
        rotation: Math.PI * 2,
        duration: 2000 + Math.random() * 3000,
        delay: Math.random() * 2000,
        repeat: -1,
        ease: 'Linear',
      });
    }

    this.cameras.main.fadeIn(500);
  }
}
