import Phaser from 'phaser';
import { FloorBase, FloorConfig, FloorType } from './FloorBase';
import { Player } from '../entities/Player';

interface MemoryPlatform {
  rect: Phaser.GameObjects.Rectangle;
  safe: boolean;
  revealed: boolean;
  col: number;
  row: number;
}

export class MemoryFloor extends FloorBase {
  readonly floorType: FloorType = 'memory';
  private memPlatforms: MemoryPlatform[] = [];
  private isRevealing = true;
  private gracePeriod = false;
  private graceTimer = 0;
  private readonly graceDuration = 500; // ms of immunity after reveal ends
  private revealTimer = 0;
  private revealDuration = 2500; // ms to show safe path
  private playerStarted = false;
  private safeColor = 0x2ecc71;
  private dangerColor = 0xe74c3c;
  private neutralColor = 0x555577;

  constructor(config: FloorConfig) {
    super(config);
    // Shorter reveal time at higher difficulty
    // Generous reveal time for kids: 4s at easy, 2.5s at hard
    this.revealDuration = 4000 - config.difficulty.getLevel() * 1500;
  }

  build(): void {
    switch (this.templateId) {
      case 0: this.buildTemplate0(); break;
      case 1: this.buildTemplate1(); break;
      case 2: this.buildTemplate2(); break;
      default: this.buildTemplate0();
    }
  }

  // Template 0: Grid path - 3 columns, multiple rows, one safe per row
  private buildTemplate0(): void {
    const W = this.width;
    this.addPlatform(W / 2, 690, W, 30);
    this.spawnX = W / 2;
    this.spawnY = this.yOffset + 665;

    const cols = 3;
    const rows = this.difficulty.getLevel() > 0.6 ? 5 : 4;
    const startY = 580;
    const rowSpacing = 85;
    const colSpacing = 110;
    const startX = W / 2 - (cols - 1) * colSpacing / 2;
    const platW = 80;

    // Generate safe path with adjacency constraint (max 1 column apart)
    const safePath: number[] = [];
    let prev = Phaser.Math.Between(0, cols - 1);
    for (let r = 0; r < rows; r++) {
      const options = [prev];
      if (prev > 0) options.push(prev - 1);
      if (prev < cols - 1) options.push(prev + 1);
      const choice = options[Phaser.Math.Between(0, options.length - 1)];
      safePath.push(choice);
      prev = choice;
    }

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = startX + c * colSpacing;
        const y = startY - r * rowSpacing;
        const isSafe = safePath[r] === c;

        const rect = this.scene.add.rectangle(x, this.yOffset + y, platW, 16, this.safeColor);
        this.scene.physics.add.existing(rect, true);
        this.platforms.add(rect);
        this.objects.push(rect);

        this.memPlatforms.push({ rect, safe: isSafe, revealed: true, col: c, row: r });
      }
    }

    // Top platform
    this.addPlatform(W / 2, startY - rows * rowSpacing, 140, 16);
    this.createExitZone(W / 2, startY - rows * rowSpacing - 40, 120, 30);

    this.addText(W / 2, 650, 'Remember the green path!', { fontSize: '12px', color: '#aaaaaa' });

    this.revealTimer = 0;
  }

  // Template 1: Wider grid, 4 columns
  private buildTemplate1(): void {
    const W = this.width;
    this.addPlatform(W / 2, 690, W, 30);
    this.spawnX = W / 2;
    this.spawnY = this.yOffset + 665;

    const cols = 4;
    const rows = 4;
    const startY = 560;
    const rowSpacing = 100;
    const colSpacing = 100;
    const startX = W / 2 - (cols - 1) * colSpacing / 2;
    const platW = 55;

    const safePath: number[] = [];
    let prev = Phaser.Math.Between(0, cols - 1);
    for (let r = 0; r < rows; r++) {
      // Adjacent columns only
      const options = [prev];
      if (prev > 0) options.push(prev - 1);
      if (prev < cols - 1) options.push(prev + 1);
      const choice = options[Phaser.Math.Between(0, options.length - 1)];
      safePath.push(choice);
      prev = choice;
    }

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = startX + c * colSpacing;
        const y = startY - r * rowSpacing;
        const isSafe = safePath[r] === c;

        const rect = this.scene.add.rectangle(x, this.yOffset + y, platW, 16, this.safeColor);
        this.scene.physics.add.existing(rect, true);
        this.platforms.add(rect);
        this.objects.push(rect);

        this.memPlatforms.push({ rect, safe: isSafe, revealed: true, col: c, row: r });
      }
    }

    this.addPlatform(W / 2, startY - rows * rowSpacing, 140, 16);
    this.createExitZone(W / 2, startY - rows * rowSpacing - 40, 120, 30);

    this.addText(W / 2, 640, 'Watch carefully!', { fontSize: '12px', color: '#aaaaaa' });
    this.revealTimer = 0;
  }

  // Template 2: Single winding path
  private buildTemplate2(): void {
    const W = this.width;
    this.addPlatform(W / 2, 690, W, 30);
    this.spawnX = 80;
    this.spawnY = this.yOffset + 665;

    const rows = this.difficulty.getLevel() > 0.6 ? 6 : 5;
    const startY = 590;
    const rowSpacing = 80;

    // Generate a winding path
    const positions: Array<{ x: number; y: number; safe: boolean }> = [];
    let lastX = 80;

    for (let r = 0; r < rows; r++) {
      const count = 3;
      const safeIdx = Phaser.Math.Between(0, count - 1);
      for (let i = 0; i < count; i++) {
        const x = 100 + i * 140;
        const y = startY - r * rowSpacing;
        positions.push({ x, y, safe: i === safeIdx });
        if (i === safeIdx) lastX = x;
      }
    }

    for (const pos of positions) {
      const rect = this.scene.add.rectangle(pos.x, this.yOffset + pos.y, 65, 16, this.safeColor);
      this.scene.physics.add.existing(rect, true);
      this.platforms.add(rect);
      this.objects.push(rect);
      this.memPlatforms.push({ rect, safe: pos.safe, revealed: true, col: 0, row: 0 });
    }

    this.addPlatform(lastX, startY - rows * rowSpacing, 120, 16);
    this.createExitZone(W / 2, startY - rows * rowSpacing - 20, W - 60, 30);

    this.revealTimer = 0;
  }

  startReveal(): void {
    this.isRevealing = true;
    this.revealTimer = 0;
    this.playerStarted = false;

    // Show safe/danger colors
    for (const mp of this.memPlatforms) {
      mp.rect.setFillStyle(mp.safe ? this.safeColor : this.dangerColor);
      mp.revealed = true;
    }
  }

  private hideAll(): void {
    for (const mp of this.memPlatforms) {
      mp.rect.setFillStyle(this.neutralColor);
      mp.revealed = false;
    }
    this.isRevealing = false;
    this.gracePeriod = true;
    this.graceTimer = 0;
  }

  update(time: number, delta: number, player: Player): void {
    if (this.isRevealing) {
      this.revealTimer += delta;
      if (this.revealTimer >= this.revealDuration) {
        this.hideAll();
      }
      return;
    }

    // Grace period after reveal ends — don't kill player immediately
    if (this.gracePeriod) {
      this.graceTimer += delta;
      if (this.graceTimer >= this.graceDuration) {
        this.gracePeriod = false;
      }
      return;
    }

    // Check if player is standing on a danger platform
    for (const mp of this.memPlatforms) {
      if (!mp.safe) {
        const body = mp.rect.body as Phaser.Physics.Arcade.StaticBody;
        const playerBody = player.body.body as Phaser.Physics.Arcade.Body;
        if (playerBody.blocked.down &&
            Math.abs(player.x - mp.rect.x) < 35 &&
            Math.abs(player.y - (mp.rect.y - 16)) < 10) {
          // Flash red then signal death to GameScene
          mp.rect.setFillStyle(this.dangerColor);
          if (!this.deathTriggered) {
            this.deathTriggered = true;
          }
        }
      }
    }
  }

  reset(): void {
    this.startReveal();
  }
}
