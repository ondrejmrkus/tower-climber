import Phaser from 'phaser';

export class TitleScene extends Phaser.Scene {
  constructor() {
    super({ key: 'TitleScene' });
  }

  create(): void {
    const W = this.scale.width;
    const H = this.scale.height;

    // Background gradient effect with layered rects
    this.add.rectangle(W / 2, H / 2, W, H, 0x1a1a2e);

    // Decorative tower silhouette
    const tower = this.add.graphics();
    tower.fillStyle(0x16213e, 0.6);
    tower.fillRect(W / 2 - 60, 200, 120, H - 200);
    tower.fillRect(W / 2 - 80, 200, 160, 30);
    tower.fillRect(W / 2 - 40, 160, 80, 50);
    tower.fillRect(W / 2 - 20, 130, 40, 40);

    // Decorative windows
    for (let y = 260; y < H - 60; y += 80) {
      for (let x = -30; x <= 30; x += 60) {
        this.add.rectangle(W / 2 + x, y, 20, 25, 0xf1c40f, 0.3);
      }
    }

    // Title
    this.add.text(W / 2, 320, 'TOWER', {
      fontSize: '52px',
      color: '#f1c40f',
      fontFamily: 'Arial, sans-serif',
      fontStyle: 'bold',
    }).setOrigin(0.5, 0.5);

    this.add.text(W / 2, 375, 'CLIMBER', {
      fontSize: '42px',
      color: '#ffffff',
      fontFamily: 'Arial, sans-serif',
      fontStyle: 'bold',
    }).setOrigin(0.5, 0.5);

    // Play button
    const btnBg = this.add.rectangle(W / 2, 500, 200, 60, 0x2ecc71);
    btnBg.setStrokeStyle(2, 0x27ae60);
    const btnText = this.add.text(W / 2, 500, 'PLAY', {
      fontSize: '28px',
      color: '#ffffff',
      fontFamily: 'Arial, sans-serif',
      fontStyle: 'bold',
    }).setOrigin(0.5, 0.5);

    // Pulse animation on button
    this.tweens.add({
      targets: [btnBg, btnText],
      scaleX: 1.05,
      scaleY: 1.05,
      duration: 800,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    btnBg.setInteractive({ useHandCursor: true });
    btnBg.on('pointerdown', () => {
      this.cameras.main.fadeOut(300, 0, 0, 0);
      this.time.delayedCall(300, () => {
        this.scene.start('GameScene');
      });
    });

    // Subtle instruction
    this.add.text(W / 2, H - 40, 'Tap to play', {
      fontSize: '14px',
      color: '#666688',
      fontFamily: 'Arial, sans-serif',
    }).setOrigin(0.5, 0.5);

    this.cameras.main.fadeIn(500);
  }
}
