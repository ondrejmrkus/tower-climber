import Phaser from 'phaser';

export class InputManager {
  private scene: Phaser.Scene;
  private keys!: {
    left: Phaser.Input.Keyboard.Key;
    right: Phaser.Input.Keyboard.Key;
    up: Phaser.Input.Keyboard.Key;
    space: Phaser.Input.Keyboard.Key;
    a: Phaser.Input.Keyboard.Key;
    d: Phaser.Input.Keyboard.Key;
    w: Phaser.Input.Keyboard.Key;
    r: Phaser.Input.Keyboard.Key;
  };

  // Touch state
  private touchLeft = false;
  private touchRight = false;
  private touchJump = false;
  private touchJumpTriggered = false;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.setupKeyboard();
    this.setupTouch();
  }

  private setupKeyboard(): void {
    if (!this.scene.input.keyboard) return;
    this.keys = {
      left: this.scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT),
      right: this.scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT),
      up: this.scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.UP),
      space: this.scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE),
      a: this.scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A),
      d: this.scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D),
      w: this.scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W),
      r: this.scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.R),
    };
  }

  private setupTouch(): void {
    const w = this.scene.scale.width;
    const jumpZoneY = this.scene.scale.height * 0.35;

    this.scene.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (pointer.y < jumpZoneY) {
        this.touchJump = true;
        this.touchJumpTriggered = true;
      } else if (pointer.x < w / 2) {
        this.touchLeft = true;
      } else {
        this.touchRight = true;
      }
    });

    this.scene.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      if (pointer.y < jumpZoneY) {
        this.touchJump = false;
      }
      // Re-evaluate remaining pointers
      this.touchLeft = false;
      this.touchRight = false;
      this.touchJump = false;
      for (const p of this.scene.input.manager.pointers) {
        if (p.isDown) {
          if (p.y < jumpZoneY) {
            this.touchJump = true;
          } else if (p.x < w / 2) {
            this.touchLeft = true;
          } else {
            this.touchRight = true;
          }
        }
      }
    });
  }

  get left(): boolean {
    return this.touchLeft ||
      (this.keys && (this.keys.left.isDown || this.keys.a.isDown));
  }

  get right(): boolean {
    return this.touchRight ||
      (this.keys && (this.keys.right.isDown || this.keys.d.isDown));
  }

  get jumpPressed(): boolean {
    const kbJump = this.keys && (
      Phaser.Input.Keyboard.JustDown(this.keys.space) ||
      Phaser.Input.Keyboard.JustDown(this.keys.up) ||
      Phaser.Input.Keyboard.JustDown(this.keys.w)
    );
    const tj = this.touchJumpTriggered;
    this.touchJumpTriggered = false;
    return kbJump || tj;
  }

  get restartPressed(): boolean {
    return this.keys && Phaser.Input.Keyboard.JustDown(this.keys.r);
  }

  destroy(): void {
    this.scene.input.off('pointerdown');
    this.scene.input.off('pointerup');
  }
}
