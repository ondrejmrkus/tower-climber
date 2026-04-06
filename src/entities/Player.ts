import Phaser from 'phaser';
import { InputManager } from '../systems/InputManager';

const PLAYER_SIZE = 28;
const MOVE_SPEED = 210;
const ACCELERATION = 1600;
const DECELERATION = 900;
const JUMP_VELOCITY = -460; // higher jump for more forgiving platforming
const COYOTE_TIME = 130;   // more forgiving for kids
const JUMP_BUFFER_TIME = 150;

export class Player {
  body: Phaser.Physics.Arcade.Sprite;
  private scene: Phaser.Scene;
  private input: InputManager;
  private isDead = false;
  private isRespawning = false;
  private invulnerable = false;
  private spawnX = 0;
  private spawnY = 0;

  // Coyote time & jump buffer
  private lastGroundedTime = 0;
  private jumpBufferTime = 0;

  // Visual elements
  private eyes: Phaser.GameObjects.Container;
  private bodyGfx: Phaser.GameObjects.Graphics;
  private idleTimer = 0;

  // Path tracking for telemetry
  pathSamples: Array<{ x: number; y: number; t: number }> = [];
  private lastSampleTime = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, input: InputManager) {
    this.scene = scene;
    this.input = input;
    this.spawnX = x;
    this.spawnY = y;

    // Create invisible sprite for physics
    if (!scene.textures.exists('player_tex')) {
      const gfx = scene.add.graphics();
      gfx.fillStyle(0xffffff, 0);
      gfx.fillRect(0, 0, PLAYER_SIZE, PLAYER_SIZE);
      gfx.generateTexture('player_tex', PLAYER_SIZE, PLAYER_SIZE);
      gfx.destroy();
    }
    this.body = scene.physics.add.sprite(x, y, 'player_tex');
    this.body.setSize(PLAYER_SIZE - 2, PLAYER_SIZE - 2);
    this.body.setCollideWorldBounds(false);
    this.body.setAlpha(0);

    // Visual body (rounded square)
    this.bodyGfx = scene.add.graphics();

    // Eyes container
    this.eyes = scene.add.container(x, y);
    const leftEye = scene.add.circle(-4, -3, 2.5, 0xffffff);
    const rightEye = scene.add.circle(4, -3, 2.5, 0xffffff);
    const leftPupil = scene.add.circle(-4, -3, 1.2, 0x1a1a2e);
    const rightPupil = scene.add.circle(4, -3, 1.2, 0x1a1a2e);
    this.eyes.add([leftEye, rightEye, leftPupil, rightPupil]);
    this.eyes.setDepth(10);
  }

  setColor(color: number): void {
    // Color is set each frame in drawBody
    this.bodyGfx.setData('color', color);
  }

  update(time: number, delta: number): void {
    if (this.isDead || this.isRespawning) return;

    const b = this.body.body as Phaser.Physics.Arcade.Body;
    const onGround = b.blocked.down || b.touching.down;

    if (onGround) {
      this.lastGroundedTime = time;
    }

    // Horizontal movement with acceleration
    if (this.input.left) {
      b.velocity.x = Math.max(b.velocity.x - ACCELERATION * (delta / 1000), -MOVE_SPEED);
    } else if (this.input.right) {
      b.velocity.x = Math.min(b.velocity.x + ACCELERATION * (delta / 1000), MOVE_SPEED);
    } else {
      // Decelerate
      if (b.velocity.x > 0) {
        b.velocity.x = Math.max(0, b.velocity.x - DECELERATION * (delta / 1000));
      } else if (b.velocity.x < 0) {
        b.velocity.x = Math.min(0, b.velocity.x + DECELERATION * (delta / 1000));
      }
    }

    // Jump buffering
    if (this.input.jumpPressed) {
      this.jumpBufferTime = time;
    }

    // Jump with coyote time and input buffering
    const canCoyoteJump = (time - this.lastGroundedTime) < COYOTE_TIME;
    const hasBufferedJump = (time - this.jumpBufferTime) < JUMP_BUFFER_TIME;

    if ((onGround || canCoyoteJump) && hasBufferedJump) {
      b.velocity.y = JUMP_VELOCITY;
      this.jumpBufferTime = 0;
      this.lastGroundedTime = 0;
    }

    // Squash and stretch visuals
    this.drawBody(time, delta, onGround);

    // Path sampling for telemetry
    if (time - this.lastSampleTime > 200) {
      this.pathSamples.push({ x: this.body.x, y: this.body.y, t: time });
      this.lastSampleTime = time;
    }
  }

  private drawBody(time: number, _delta: number, onGround: boolean): void {
    const x = this.body.x;
    const y = this.body.y;
    const b = this.body.body as Phaser.Physics.Arcade.Body;
    const color = this.bodyGfx.getData('color') || 0x5dade2;

    let scaleX = 1;
    let scaleY = 1;

    if (!onGround) {
      // Jumping: stretch vertically
      if (b.velocity.y < -100) {
        scaleX = 0.85;
        scaleY = 1.18;
      } else if (b.velocity.y > 100) {
        // Falling
        scaleX = 0.9;
        scaleY = 1.1;
      }
    } else {
      if (Math.abs(b.velocity.y) < 20 && Math.abs(b.velocity.x) < 10) {
        // Idle: subtle bob
        this.idleTimer += 0.03;
        scaleY = 1 + Math.sin(this.idleTimer) * 0.03;
      }
    }

    const hw = (PLAYER_SIZE / 2) * scaleX;
    const hh = (PLAYER_SIZE / 2) * scaleY;

    this.bodyGfx.clear();
    this.bodyGfx.fillStyle(color, 1);
    this.bodyGfx.fillRoundedRect(x - hw, y - hh, hw * 2, hh * 2, 4);
    this.bodyGfx.setDepth(9);

    // Update eye position (idle bob applied here)
    const tilt = b.velocity.x * 0.01;
    const idleBob = (onGround && Math.abs(b.velocity.x) < 10) ? Math.sin(this.idleTimer) * 1.5 : 0;
    this.eyes.setPosition(x + tilt * 3, y - hh * 0.2 + idleBob);
    this.eyes.setRotation(tilt * 0.05);
  }

  die(onComplete?: () => void): void {
    if (this.isDead || this.invulnerable) return;
    this.isDead = true;
    const b = this.body.body as Phaser.Physics.Arcade.Body;
    b.velocity.x = 0;
    b.velocity.y = 0;
    b.enable = false;

    // Poof particle effect
    const x = this.body.x;
    const y = this.body.y;
    const color = this.bodyGfx.getData('color') || 0x5dade2;

    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      const particle = this.scene.add.circle(x, y, 3, color, 0.8);
      particle.setDepth(10);
      this.scene.tweens.add({
        targets: particle,
        x: x + Math.cos(angle) * 30,
        y: y + Math.sin(angle) * 30,
        alpha: 0,
        scale: 0.2,
        duration: 300,
        ease: 'Power2',
        onComplete: () => particle.destroy(),
      });
    }

    this.bodyGfx.clear();
    this.eyes.setVisible(false);

    this.scene.time.delayedCall(350, () => {
      if (onComplete) onComplete();
    });
  }

  respawn(x?: number, y?: number): void {
    this.isDead = false;
    this.isRespawning = true;
    this.invulnerable = true;
    const sx = x ?? this.spawnX;
    const sy = y ?? this.spawnY;
    this.body.setPosition(sx, sy);
    const b = this.body.body as Phaser.Physics.Arcade.Body;
    b.enable = true;
    b.velocity.x = 0;
    b.velocity.y = 0;

    this.eyes.setVisible(true);
    this.eyes.setAlpha(0);
    this.bodyGfx.setAlpha(0);

    this.scene.tweens.add({
      targets: [this.eyes, this.bodyGfx],
      alpha: 1,
      duration: 200,
      onComplete: () => {
        this.isRespawning = false;
      },
    });

    // Brief invulnerability after respawn to prevent death loops
    this.scene.time.delayedCall(400, () => {
      this.invulnerable = false;
    });

    this.pathSamples = [];
    this.lastSampleTime = 0;
    this.idleTimer = 0;
  }

  setSpawn(x: number, y: number): void {
    this.spawnX = x;
    this.spawnY = y;
  }

  get dead(): boolean {
    return this.isDead;
  }

  get isInvulnerable(): boolean {
    return this.invulnerable;
  }

  get x(): number {
    return this.body.x;
  }

  get y(): number {
    return this.body.y;
  }

  destroy(): void {
    this.body.destroy();
    this.bodyGfx.destroy();
    this.eyes.destroy();
  }
}
