import Phaser from 'phaser';

export class SkipButton {
  private scene: Phaser.Scene;
  private container: Phaser.GameObjects.Container;
  private bg: Phaser.GameObjects.Rectangle;
  private text: Phaser.GameObjects.Text;
  private visible = false;
  private onSkip: (() => void) | null = null;
  private threshold: number;

  constructor(scene: Phaser.Scene, threshold: number = 8) {
    this.scene = scene;
    this.threshold = threshold;

    this.container = scene.add.container(scene.scale.width / 2, scene.scale.height - 60);
    this.container.setScrollFactor(0);
    this.container.setDepth(100);

    this.bg = scene.add.rectangle(0, 0, 180, 40, 0x2c3e50, 0.85);
    this.bg.setStrokeStyle(1, 0xf39c12);

    this.text = scene.add.text(0, 0, 'Skip for now?', {
      fontSize: '16px',
      color: '#f39c12',
      fontFamily: 'Arial, sans-serif',
    });
    this.text.setOrigin(0.5, 0.5);

    this.container.add([this.bg, this.text]);
    this.container.setAlpha(0);
    this.container.setVisible(false);

    this.bg.setInteractive({ useHandCursor: true });
    this.bg.on('pointerdown', () => {
      if (this.onSkip) this.onSkip();
    });
  }

  setCallback(cb: () => void): void {
    this.onSkip = cb;
  }

  checkShow(attempts: number): boolean {
    if (attempts >= this.threshold && !this.visible) {
      this.show();
      return true;
    }
    return false;
  }

  show(): void {
    this.visible = true;
    this.container.setVisible(true);
    this.scene.tweens.add({
      targets: this.container,
      alpha: 1,
      duration: 400,
    });
  }

  hide(): void {
    this.visible = false;
    this.scene.tweens.add({
      targets: this.container,
      alpha: 0,
      duration: 200,
      onComplete: () => {
        this.container.setVisible(false);
      },
    });
  }

  get isVisible(): boolean {
    return this.visible;
  }

  destroy(): void {
    this.container.destroy();
  }
}
