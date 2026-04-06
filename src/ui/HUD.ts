import Phaser from 'phaser';

export class HUD {
  private scene: Phaser.Scene;
  private floorText: Phaser.GameObjects.Text;
  private attemptText: Phaser.GameObjects.Text;
  private container: Phaser.GameObjects.Container;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.container = scene.add.container(0, 0);
    this.container.setScrollFactor(0);
    this.container.setDepth(100);

    // Floor number (top-left)
    this.floorText = scene.add.text(16, 16, 'Floor 1', {
      fontSize: '20px',
      color: '#ffffff',
      fontFamily: 'Arial, sans-serif',
      fontStyle: 'bold',
    });
    this.floorText.setAlpha(0.9);

    // Attempt counter (top-right) - subtle
    this.attemptText = scene.add.text(scene.scale.width - 16, 16, '', {
      fontSize: '14px',
      color: '#aaaaaa',
      fontFamily: 'Arial, sans-serif',
    });
    this.attemptText.setOrigin(1, 0);
    this.attemptText.setAlpha(0.5);

    this.container.add([this.floorText, this.attemptText]);
  }

  updateFloor(floorNumber: number): void {
    this.floorText.setText(`Floor ${floorNumber}`);
  }

  updateAttempts(attempts: number): void {
    if (attempts <= 1) {
      this.attemptText.setText('');
    } else {
      this.attemptText.setText(`Attempt ${attempts}`);
    }
  }

  destroy(): void {
    this.container.destroy();
  }
}
