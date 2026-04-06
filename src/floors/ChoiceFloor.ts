import Phaser from 'phaser';
import { FloorBase, FloorConfig, FloorType } from './FloorBase';
import { Player } from '../entities/Player';

export class ChoiceFloor extends FloorBase {
  readonly floorType: FloorType = 'choice';
  chosenPath: 'easy' | 'hard' | null = null;
  private easyZone!: Phaser.GameObjects.Zone;
  private hardZone!: Phaser.GameObjects.Zone;
  private gemCollected = false;
  private gem: Phaser.GameObjects.Star | null = null;
  private onChoice: ((path: 'easy' | 'hard') => void) | null = null;

  build(): void {
    const W = this.width;
    const speed = this.difficulty.getObstacleSpeed();
    const pw = this.difficulty.getPlatformWidth();

    // Full-width ground — player walks left or right to choose
    this.addPlatform(W / 2, 690, W, 24);
    this.spawnX = W / 2;
    this.spawnY = this.yOffset + 665;

    // Wall starts ABOVE ground level — player walks freely underneath to pick a side
    // Wall stops BELOW the convergence platform so the top is completely open
    const wallTop = 210;
    const wallBottom = 590;
    const wallRect = this.scene.add.rectangle(W / 2, this.yOffset + (wallTop + wallBottom) / 2, 12, wallBottom - wallTop, this.palette.plat);
    this.scene.physics.add.existing(wallRect, true);
    this.platforms.add(wallRect);
    this.objects.push(wallRect);

    // Clear labels and instructions
    this.addText(W * 0.25, 660, 'EASY', { fontSize: '18px', color: '#2ecc71' });
    this.addText(W * 0.75, 660, 'HARD', { fontSize: '18px', color: '#e74c3c' });
    this.addText(W / 2, 640, 'Walk left or right, then jump up!', { fontSize: '11px', color: '#888888' });

    // Arrows pointing left and right on the ground
    const arrowL = this.scene.add.triangle(W * 0.12, this.yOffset + 665, 12, 0, 0, 8, 12, 16, 0x2ecc71, 0.5);
    const arrowR = this.scene.add.triangle(W * 0.88, this.yOffset + 665, 0, 0, 12, 8, 0, 16, 0xe74c3c, 0.5);
    this.objects.push(arrowL, arrowR);

    const easyPW = pw + 50;
    const hardPW = Math.max(pw, 70);

    // Four unique path layouts based on templateId
    switch (this.templateId) {
      case 0: default:
        // Staircase — easy has wide straight, hard has zigzag + 1 hazard
        this.buildEasyPath(W, easyPW, [
          [0.22, 600], [0.18, 510], [0.25, 420], [0.20, 330], [0.22, 240],
        ]);
        this.buildHardPath(W, hardPW, [
          [0.75, 600], [0.82, 510], [0.68, 420], [0.78, 330], [0.72, 240],
        ]);
        this.addMovingHazard(W * 0.58, 460, 18, 18, W * 0.88, 460, speed * 0.5);
        break;

      case 1:
        // Ladder — easy has centered platforms, hard has offset + 2 hazards
        this.buildEasyPath(W, easyPW, [
          [0.20, 595], [0.22, 505], [0.18, 415], [0.22, 325], [0.20, 240],
        ]);
        this.buildHardPath(W, hardPW, [
          [0.72, 595], [0.85, 510], [0.65, 425], [0.80, 340], [0.70, 255],
        ]);
        this.addMovingHazard(W * 0.58, 470, 18, 18, W * 0.90, 470, speed * 0.5);
        this.addMovingHazard(W * 0.90, 370, 18, 18, W * 0.58, 370, speed * 0.4);
        break;

      case 2:
        // Moving platform — easy is static, hard has a moving platform gap
        this.buildEasyPath(W, easyPW + 10, [
          [0.20, 590], [0.25, 490], [0.18, 390], [0.22, 290],
        ]);
        // Hard: static + moving platform section
        this.addPlatform(W * 0.72, 590, hardPW, 16);
        this.addPlatform(W * 0.65, 390, hardPW, 16);
        this.addMovingPlatform(W * 0.62, 490, hardPW - 10, 14, W * 0.88, 490, speed * 0.3);
        this.addPlatform(W * 0.78, 300, hardPW, 16);
        break;

      case 3:
        // Dense — easy has 6 wide steps, hard has 4 narrow + 2 hazards
        this.buildEasyPath(W, easyPW + 15, [
          [0.22, 598], [0.18, 520], [0.24, 442], [0.16, 364], [0.22, 286],
        ]);
        this.buildHardPath(W, hardPW - 5, [
          [0.78, 590], [0.68, 480], [0.82, 370], [0.72, 260],
        ]);
        this.addMovingHazard(W * 0.56, 540, 18, 18, W * 0.92, 540, speed * 0.6);
        this.addMovingHazard(W * 0.92, 420, 18, 18, W * 0.56, 420, speed * 0.5);
        break;
    }

    // Gem on hard path (placed in the middle-upper area of the right side)
    const gemX = W * 0.75;
    const gemY = this.yOffset + 350;
    this.gem = this.scene.add.star(gemX, gemY, 5, 6, 14, 0xf1c40f) as unknown as Phaser.GameObjects.Star;
    this.objects.push(this.gem as unknown as Phaser.GameObjects.GameObject);
    this.scene.tweens.add({ targets: this.gem, scaleX: 1.3, scaleY: 1.3, duration: 700, yoyo: true, repeat: -1 });

    // Converge at top
    this.addPlatform(W * 0.25, 175, easyPW, 18);
    this.addPlatform(W * 0.75, 175, hardPW, 18);

    // Choice detection zones
    this.easyZone = this.scene.add.zone(W * 0.25, this.yOffset + 600, W / 2 - 20, 60);
    this.scene.physics.add.existing(this.easyZone, true);
    this.objects.push(this.easyZone);

    this.hardZone = this.scene.add.zone(W * 0.75, this.yOffset + 600, W / 2 - 20, 60);
    this.scene.physics.add.existing(this.hardZone, true);
    this.objects.push(this.hardZone);

    this.createExitZone(W / 2, 140, W - 40, 30);
  }

  private buildEasyPath(W: number, pw: number, positions: number[][]): void {
    for (const [xFrac, y] of positions) {
      this.addPlatform(W * xFrac, y, pw, 18);
    }
  }

  private buildHardPath(W: number, pw: number, positions: number[][]): void {
    for (const [xFrac, y] of positions) {
      this.addPlatform(W * xFrac, y, pw, 16);
    }
  }

  setChoiceCallback(cb: (path: 'easy' | 'hard') => void): void {
    this.onChoice = cb;
  }

  update(_time: number, _delta: number, player: Player): void {
    if (this.chosenPath === null) {
      // Detect which side the player jumped to (above ground level)
      if (player.y < this.yOffset + 620) {
        if (player.x < this.width / 2) {
          this.chosenPath = 'easy';
        } else {
          this.chosenPath = 'hard';
        }
        if (this.onChoice) {
          this.onChoice(this.chosenPath);
        }
      }
    }

    // Gem collection
    if (this.gem && !this.gemCollected) {
      const dist = Phaser.Math.Distance.Between(player.x, player.y, this.gem.x, this.gem.y);
      if (dist < 24) {
        this.gemCollected = true;
        this.scene.tweens.add({
          targets: this.gem,
          alpha: 0,
          scaleX: 2,
          scaleY: 2,
          duration: 250,
          onComplete: () => {
            if (this.gem) this.gem.setVisible(false);
          },
        });
      }
    }
  }

  get collectedGem(): boolean {
    return this.gemCollected;
  }
}
