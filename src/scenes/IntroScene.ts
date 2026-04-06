import Phaser from 'phaser';

const INTRO_SCREENS = [
  'Climb the tower!',
  'Each floor is a challenge.',
  "Don't worry about falling\n— just try again!",
];

export class IntroScene extends Phaser.Scene {
  private currentScreen = 0;
  private textObj!: Phaser.GameObjects.Text;
  private dotContainer!: Phaser.GameObjects.Container;

  constructor() {
    super({ key: 'IntroScene' });
  }

  create(): void {
    const W = this.scale.width;
    const H = this.scale.height;

    this.add.rectangle(W / 2, H / 2, W, H, 0x1a1a2e);

    this.textObj = this.add.text(W / 2, H * 0.4, INTRO_SCREENS[0], {
      fontSize: '28px',
      color: '#ffffff',
      fontFamily: 'Arial, sans-serif',
      fontStyle: 'bold',
      align: 'center',
      wordWrap: { width: W - 80 },
    }).setOrigin(0.5, 0.5);

    // Progress dots
    this.dotContainer = this.add.container(W / 2, H * 0.6);
    for (let i = 0; i < INTRO_SCREENS.length; i++) {
      const dot = this.add.circle((i - 1) * 20, 0, 5, i === 0 ? 0xffffff : 0x444466);
      this.dotContainer.add(dot);
    }

    // Tap anywhere to advance
    this.add.text(W / 2, H - 60, 'Tap to continue', {
      fontSize: '14px',
      color: '#666688',
      fontFamily: 'Arial, sans-serif',
    }).setOrigin(0.5, 0.5);

    // Skip button
    const skipText = this.add.text(W - 16, 16, 'Skip >', {
      fontSize: '16px',
      color: '#888888',
      fontFamily: 'Arial, sans-serif',
    }).setOrigin(1, 0);
    skipText.setInteractive({ useHandCursor: true });
    skipText.on('pointerdown', (pointer: Phaser.Input.Pointer, _lx: number, _ly: number, event: Phaser.Types.Input.EventData) => {
      event.stopPropagation();
      this.startGame();
    });

    this.input.on('pointerdown', () => {
      this.advance();
    });

    this.cameras.main.fadeIn(300);
  }

  private advance(): void {
    this.currentScreen++;
    if (this.currentScreen >= INTRO_SCREENS.length) {
      this.startGame();
      return;
    }

    // Update dots
    const dots = this.dotContainer.list as Phaser.GameObjects.Arc[];
    dots.forEach((d, i) => {
      d.setFillStyle(i === this.currentScreen ? 0xffffff : 0x444466);
    });

    // Fade text transition
    this.tweens.add({
      targets: this.textObj,
      alpha: 0,
      duration: 150,
      onComplete: () => {
        this.textObj.setText(INTRO_SCREENS[this.currentScreen]);
        this.tweens.add({
          targets: this.textObj,
          alpha: 1,
          duration: 150,
        });
      },
    });
  }

  private startGame(): void {
    this.cameras.main.fadeOut(300, 0, 0, 0);
    this.time.delayedCall(300, () => {
      this.scene.start('GameScene');
    });
  }
}
