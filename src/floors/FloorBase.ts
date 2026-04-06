import Phaser from 'phaser';
import { Player } from '../entities/Player';
import { DifficultyManager } from '../systems/DifficultyManager';

export interface ZonePalette {
  bg: number;
  plat: number;
  accent: number;
  playerColor: number;
}

export interface FloorConfig {
  scene: Phaser.Scene;
  floorNumber: number;
  yOffset: number; // top-left Y of this floor in world coords
  width: number;
  height: number;
  difficulty: DifficultyManager;
  templateId: number;
  palette: ZonePalette;
}

export const FLOOR_W = 480;
export const FLOOR_H = 720;

export type FloorType = 'timing' | 'puzzle' | 'memory' | 'choice';

export abstract class FloorBase {
  protected scene: Phaser.Scene;
  protected floorNumber: number;
  protected yOffset: number;
  protected width: number;
  protected height: number;
  protected difficulty: DifficultyManager;
  protected templateId: number;
  protected palette: ZonePalette;

  platforms: Phaser.Physics.Arcade.StaticGroup;
  movingPlatforms: Phaser.Physics.Arcade.Group;
  hazards: Phaser.Physics.Arcade.Group;
  protected objects: Phaser.GameObjects.GameObject[] = [];
  protected tweens: Phaser.Tweens.Tween[] = [];

  exitZone!: Phaser.GameObjects.Zone;
  spawnX: number;
  spawnY: number;
  deathTriggered = false;

  // Special platform tracking
  protected crumblingPlatforms: Array<{ rect: Phaser.GameObjects.Rectangle; timer: number; crumbling: boolean }> = [];
  protected bouncePads: Phaser.GameObjects.Rectangle[] = [];
  protected togglePlatforms: Array<{ rect: Phaser.GameObjects.Rectangle; onTime: number; offTime: number; timer: number; isOn: boolean }> = [];
  bounceTriggered = false; // read by GameScene to apply super-jump

  abstract readonly floorType: FloorType;

  constructor(config: FloorConfig) {
    this.scene = config.scene;
    this.floorNumber = config.floorNumber;
    this.yOffset = config.yOffset;
    this.width = config.width;
    this.height = config.height;
    this.difficulty = config.difficulty;
    this.templateId = config.templateId;
    this.palette = config.palette;

    this.platforms = this.scene.physics.add.staticGroup();
    this.movingPlatforms = this.scene.physics.add.group({ allowGravity: false });
    this.hazards = this.scene.physics.add.group({ allowGravity: false });

    this.spawnX = this.width / 2;
    this.spawnY = this.yOffset + this.height - 50;
  }

  abstract build(): void;

  abstract update(time: number, delta: number, player: Player): void;

  protected addPlatform(x: number, y: number, w: number, h: number, color?: number): Phaser.GameObjects.Rectangle {
    if (color === undefined) color = this.palette.plat;
    const wy = this.yOffset + y;
    const rect = this.scene.add.rectangle(x, wy, w, h, color);
    rect.setOrigin(0.5, 0.5);
    this.scene.physics.add.existing(rect, true);
    this.platforms.add(rect);
    if (rect.body) {
      (rect.body as Phaser.Physics.Arcade.StaticBody).setSize(w, h);
    }
    rect.setData('isRoundedPlatform', true);
    this.objects.push(rect);
    return rect;
  }

  protected addHazard(x: number, y: number, w: number, h: number): Phaser.GameObjects.Rectangle {
    const wy = this.yOffset + y;
    const rect = this.scene.add.rectangle(x, wy, w, h, 0xe74c3c);
    rect.setOrigin(0.5, 0.5);
    this.scene.physics.add.existing(rect, false);
    const body = rect.body as Phaser.Physics.Arcade.Body;
    body.allowGravity = false;
    body.immovable = true;
    this.hazards.add(rect);
    this.objects.push(rect);

    // Pulsing effect for hazards
    this.scene.tweens.add({
      targets: rect,
      alpha: 0.6,
      duration: 600,
      yoyo: true,
      repeat: -1,
    });

    return rect;
  }

  protected addMovingHazard(
    x: number, y: number, w: number, h: number,
    toX: number, toY: number, speed: number
  ): Phaser.GameObjects.Rectangle {
    const rect = this.addHazard(x, y, w, h);
    const wy = this.yOffset + y;
    const wty = this.yOffset + toY;
    const dist = Phaser.Math.Distance.Between(x, wy, toX, wty);
    const duration = (dist / speed) * 1000;

    const tween = this.scene.tweens.add({
      targets: rect,
      x: toX,
      y: wty,
      duration,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
      onUpdate: () => {
        (rect.body as Phaser.Physics.Arcade.Body).updateFromGameObject();
      },
    });
    this.tweens.push(tween);
    return rect;
  }

  protected addMovingPlatform(
    x: number, y: number, w: number, h: number,
    toX: number, toY: number, speed: number, color?: number
  ): Phaser.GameObjects.Rectangle {
    if (color === undefined) color = this.palette.accent;
    const wy = this.yOffset + y;
    const wty = this.yOffset + toY;
    const rect = this.scene.add.rectangle(x, wy, w, h, color);
    rect.setOrigin(0.5, 0.5);
    this.scene.physics.add.existing(rect, false);
    const body = rect.body as Phaser.Physics.Arcade.Body;
    body.allowGravity = false;
    body.immovable = true;
    body.setSize(w, h);
    this.movingPlatforms.add(rect);
    this.objects.push(rect);

    // Track previous position for velocity calculation
    let prevX = x;
    let prevY = wy;

    const dist = Phaser.Math.Distance.Between(x, wy, toX, wty);
    const duration = (dist / speed) * 1000;

    const tween = this.scene.tweens.add({
      targets: rect,
      x: toX,
      y: wty,
      duration,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
      onUpdate: () => {
        // Calculate actual velocity from position delta so player can ride the platform
        const dx = rect.x - prevX;
        const dy = rect.y - prevY;
        body.velocity.x = dx * 60; // approximate: delta * fps
        body.velocity.y = dy * 60;
        body.updateFromGameObject();
        prevX = rect.x;
        prevY = rect.y;
      },
    });
    this.tweens.push(tween);
    return rect;
  }

  // Crumbling platform: disappears ~0.5s after player stands on it
  protected addCrumblingPlatform(x: number, y: number, w: number, h: number): Phaser.GameObjects.Rectangle {
    const rect = this.addPlatform(x, y, w, h, 0x9b7653);
    // Visual: dashed/cracked appearance
    const cracks = this.scene.add.rectangle(rect.x, rect.y, w - 6, 2, 0x6b4c33, 0.5);
    this.objects.push(cracks);
    this.crumblingPlatforms.push({ rect, timer: 0, crumbling: false });
    return rect;
  }

  // Bounce pad: launches player extra high
  protected addBouncePad(x: number, y: number, w: number): Phaser.GameObjects.Rectangle {
    const rect = this.addPlatform(x, y, w, 12, 0xf39c12);
    // Visual: spring-like stripes
    const stripe = this.scene.add.rectangle(rect.x, rect.y, w - 10, 4, 0xffffff, 0.4);
    this.objects.push(stripe);
    this.bouncePads.push(rect);
    return rect;
  }

  // Toggle platform: appears/disappears on a cycle
  protected addTogglePlatform(x: number, y: number, w: number, h: number, onTime: number, offTime: number, startOn: boolean = true): Phaser.GameObjects.Rectangle {
    const wy = this.yOffset + y;
    const color = this.palette.accent;
    const rect = this.scene.add.rectangle(x, wy, w, h, color);
    rect.setOrigin(0.5, 0.5);
    this.scene.physics.add.existing(rect, true);
    this.platforms.add(rect);
    this.objects.push(rect);
    if (rect.body) (rect.body as Phaser.Physics.Arcade.StaticBody).setSize(w, h);

    if (!startOn) {
      rect.setAlpha(0.2);
      (rect.body as Phaser.Physics.Arcade.StaticBody).enable = false;
    }
    this.togglePlatforms.push({ rect, onTime, offTime, timer: 0, isOn: startOn });
    return rect;
  }

  // Call from subclass update() to process special platforms
  protected updateSpecialPlatforms(delta: number, player: Player): void {
    // Crumbling platforms
    for (const cp of this.crumblingPlatforms) {
      if (cp.crumbling) {
        cp.timer += delta;
        cp.rect.setAlpha(1 - cp.timer / 500);
        if (cp.timer > 500) {
          // Disappear
          const body = cp.rect.body as Phaser.Physics.Arcade.StaticBody;
          body.enable = false;
          cp.rect.setVisible(false);
        }
      } else {
        // Check if player is standing on it
        const body = cp.rect.body as Phaser.Physics.Arcade.StaticBody;
        if (body.enable) {
          const px = player.x, py = player.y;
          const platTop = cp.rect.y - cp.rect.displayHeight / 2;
          if (Math.abs(px - cp.rect.x) < cp.rect.displayWidth / 2 + 5 &&
              py < platTop && py > platTop - 30) {
            const playerBody = player.body.body as Phaser.Physics.Arcade.Body;
            if (playerBody.blocked.down) {
              cp.crumbling = true;
              cp.timer = 0;
              // Shake effect
              this.scene.tweens.add({
                targets: cp.rect, x: cp.rect.x + 2, duration: 50,
                yoyo: true, repeat: 4,
              });
            }
          }
        }
      }
    }

    // Bounce pads
    this.bounceTriggered = false;
    for (const bp of this.bouncePads) {
      const platTop = bp.y - bp.displayHeight / 2;
      const playerBody = player.body.body as Phaser.Physics.Arcade.Body;
      if (playerBody.blocked.down &&
          Math.abs(player.x - bp.x) < bp.displayWidth / 2 + 5 &&
          Math.abs(player.y - platTop) < 20) {
        this.bounceTriggered = true;
        // Visual squish
        this.scene.tweens.add({
          targets: bp, scaleY: 0.5, duration: 80,
          yoyo: true, ease: 'Bounce.easeOut',
        });
      }
    }

    // Toggle platforms
    for (const tp of this.togglePlatforms) {
      tp.timer += delta;
      const cycleDuration = tp.isOn ? tp.onTime : tp.offTime;
      if (tp.timer >= cycleDuration) {
        tp.timer = 0;
        tp.isOn = !tp.isOn;
        const body = tp.rect.body as Phaser.Physics.Arcade.StaticBody;
        if (tp.isOn) {
          body.enable = true;
          tp.rect.setAlpha(1);
        } else {
          body.enable = false;
          tp.rect.setAlpha(0.2);
        }
      }
    }
  }

  protected createExitZone(x: number, y: number, w: number, h: number): void {
    const wy = this.yOffset + y;
    this.exitZone = this.scene.add.zone(x, wy, w, h);
    this.scene.physics.add.existing(this.exitZone, true);
    this.objects.push(this.exitZone);

    // Visual indicator for exit — wide glowing bar + upward arrows
    const glowWide = this.scene.add.rectangle(x, wy, w + 40, 8, this.palette.accent, 0.15);
    const glow = this.scene.add.rectangle(x, wy, w, 6, 0xf1c40f, 0.7);
    const glowInner = this.scene.add.rectangle(x, wy, w - 10, 3, 0xffffff, 0.4);
    this.objects.push(glowWide, glow, glowInner);

    // Pulsing animation
    this.scene.tweens.add({
      targets: [glow, glowInner],
      alpha: 0.2,
      duration: 700,
      yoyo: true,
      repeat: -1,
    });
    this.scene.tweens.add({
      targets: glowWide,
      scaleX: 1.1,
      alpha: 0.05,
      duration: 900,
      yoyo: true,
      repeat: -1,
    });

    // Small upward arrow indicators
    for (let i = -1; i <= 1; i++) {
      const arrow = this.scene.add.triangle(x + i * 30, wy - 12, 0, 8, 5, 0, 10, 8, 0xf1c40f, 0.4);
      this.objects.push(arrow);
      this.scene.tweens.add({
        targets: arrow,
        y: wy - 18,
        alpha: 0.1,
        duration: 600,
        yoyo: true,
        repeat: -1,
        delay: (i + 1) * 150,
      });
    }
  }

  protected addText(x: number, y: number, text: string, style?: Phaser.Types.GameObjects.Text.TextStyle): Phaser.GameObjects.Text {
    const wy = this.yOffset + y;
    const t = this.scene.add.text(x, wy, text, {
      fontSize: '14px',
      color: '#ffffff',
      fontFamily: 'Arial, sans-serif',
      ...style,
    });
    t.setOrigin(0.5, 0.5);
    this.objects.push(t);
    return t;
  }

  destroy(): void {
    for (const tween of this.tweens) {
      tween.destroy();
    }
    this.tweens = [];
    // Clear groups (removes from physics world + destroys children)
    try { this.platforms.clear(true, true); } catch { /* may fail during scene shutdown */ }
    try { this.movingPlatforms.clear(true, true); } catch { /* may fail during scene shutdown */ }
    try { this.hazards.clear(true, true); } catch { /* may fail during scene shutdown */ }
    // Destroy remaining non-group objects (text, zones, decorative elements)
    for (const obj of this.objects) {
      if (obj && obj.active !== false && 'destroy' in obj) {
        try { (obj as Phaser.GameObjects.GameObject).destroy(); } catch { /* already destroyed */ }
      }
    }
    this.objects = [];
  }
}
