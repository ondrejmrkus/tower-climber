import { FloorBase, FloorConfig, FloorType } from './FloorBase';
import { Player } from '../entities/Player';

export class TimingFloor extends FloorBase {
  readonly floorType: FloorType = 'timing';

  build(): void {
    const d = this.difficulty;
    const pw = d.getPlatformWidth();
    const speed = d.getObstacleSpeed();
    const W = this.width;

    switch (this.templateId) {
      case 0: this.t0_tutorial(pw, W); break;
      case 1: this.t1_firstHazard(pw, speed, W); break;
      case 2: this.t2_movingPlatforms(pw, speed, W); break;
      case 3: this.t3_crumbleRush(pw, W); break;
      case 4: this.t4_bouncePads(pw, W); break;
      case 5: this.t5_togglePlatforms(pw, W); break;
      case 6: this.t6_gauntlet(pw, speed, W); break;
      case 7: this.t7_elevatorDodge(pw, speed, W); break;
      case 8: this.t8_crumbleCrossfire(pw, speed, W); break;
      case 9: this.t9_bossCombo(pw, speed, W); break;
      default: this.t0_tutorial(pw, W);
    }
  }

  // === 1. TUTORIAL: Just platforms, learn jumping. No hazards. ===
  private t0_tutorial(pw: number, W: number): void {
    this.addPlatform(W / 2, 690, W, 30);
    this.spawnX = 80; this.spawnY = this.yOffset + 660;
    this.addPlatform(100, 600, pw + 40, 18);
    this.addPlatform(280, 520, pw + 40, 18);
    this.addPlatform(400, 440, pw + 40, 18);
    this.addPlatform(240, 360, pw + 40, 18);
    this.addPlatform(100, 280, pw + 40, 18);
    this.addPlatform(W / 2, 200, pw + 40, 18);
    this.createExitZone(W / 2, 160, 160, 30);
  }

  // === 2. FIRST HAZARD: Static platforms + 1 slow crossing hazard. ===
  private t1_firstHazard(pw: number, speed: number, W: number): void {
    this.addPlatform(W / 2, 690, W, 30);
    this.spawnX = W / 2; this.spawnY = this.yOffset + 660;
    this.addPlatform(120, 595, pw + 30, 18);
    this.addPlatform(360, 510, pw + 30, 18);
    this.addPlatform(120, 425, pw + 30, 18);
    this.addPlatform(360, 340, pw + 30, 18);
    this.addPlatform(240, 260, pw + 30, 18);
    // Single hazard crossing through the middle
    this.addMovingHazard(30, 470, 22, 22, W - 30, 470, speed * 0.5);
    this.createExitZone(240, 220, 140, 30);
  }

  // === 3. MOVING PLATFORMS: Ride platforms across gaps to safe ledges. ===
  private t2_movingPlatforms(pw: number, speed: number, W: number): void {
    this.addPlatform(W / 2, 690, W, 30);
    this.spawnX = 60; this.spawnY = this.yOffset + 660;
    // Step up
    this.addPlatform(70, 595, 110, 18);
    // Safe ledges on alternating sides
    this.addPlatform(70, 500, 100, 18);
    this.addPlatform(W - 70, 400, 100, 18);
    this.addPlatform(70, 300, 100, 18);
    // Moving platforms to ride
    this.addMovingPlatform(180, 500, pw + 30, 16, W - 180, 500, speed * 0.3);
    this.addMovingPlatform(W - 180, 400, pw + 30, 16, 180, 400, speed * 0.3);
    this.addMovingPlatform(180, 300, pw + 30, 16, W - 180, 300, speed * 0.3);
    this.createExitZone(70, 260, 120, 30);
  }

  // === 4. CRUMBLE RUSH: Platforms collapse after you step on them. Rush upward! ===
  private t3_crumbleRush(pw: number, W: number): void {
    this.addPlatform(W / 2, 690, W, 30);
    this.spawnX = W / 2; this.spawnY = this.yOffset + 660;
    // Mix of solid and crumbling — player must move fast
    this.addPlatform(120, 600, pw + 20, 18);                    // solid start
    this.addCrumblingPlatform(320, 525, pw + 15, 16);           // crumbles!
    this.addPlatform(140, 450, pw + 15, 18);                    // safe landing
    this.addCrumblingPlatform(350, 375, pw + 15, 16);           // crumbles!
    this.addCrumblingPlatform(160, 300, pw + 15, 16);           // crumbles!
    this.addPlatform(350, 230, pw + 25, 18);                    // safe at top
    this.createExitZone(350, 190, 140, 30);
  }

  // === 5. BOUNCE PADS: Use springy pads to reach high platforms. ===
  private t4_bouncePads(pw: number, W: number): void {
    this.addPlatform(W / 2, 690, W, 30);
    this.spawnX = W / 2; this.spawnY = this.yOffset + 660;
    // Bounce pad on ground level launches player to high platform
    this.addBouncePad(160, 675, 60);
    this.addPlatform(160, 490, pw + 20, 18);     // land here after bounce
    // Second bounce pad
    this.addBouncePad(360, 476, 60);
    this.addPlatform(360, 290, pw + 20, 18);     // land here
    // Regular jump to exit
    this.addPlatform(200, 210, pw + 25, 18);
    this.createExitZone(200, 170, 140, 30);
  }

  // === 6. TOGGLE PLATFORMS: Platforms blink on/off. Time your jumps! ===
  private t5_togglePlatforms(pw: number, W: number): void {
    this.addPlatform(W / 2, 690, W, 30);
    this.spawnX = W / 2; this.spawnY = this.yOffset + 660;
    this.addPlatform(120, 600, pw + 20, 18); // solid start
    // Alternating toggle platforms — one is on while the other is off
    this.addTogglePlatform(340, 520, pw + 15, 16, 1500, 1000, true);
    this.addTogglePlatform(140, 440, pw + 15, 16, 1500, 1000, false); // starts off
    this.addTogglePlatform(340, 360, pw + 15, 16, 1500, 1000, true);
    this.addTogglePlatform(140, 280, pw + 15, 16, 1500, 1000, false);
    this.addPlatform(W / 2, 210, pw + 25, 18); // solid end
    this.createExitZone(W / 2, 170, 140, 30);
  }

  // === 7. HAZARD GAUNTLET: Wide platforms, fast hazards crossing between each. ===
  private t6_gauntlet(pw: number, speed: number, W: number): void {
    this.addPlatform(W / 2, 690, W, 30);
    this.spawnX = 60; this.spawnY = this.yOffset + 660;
    const tiers = [580, 470, 360, 260];
    for (let i = 0; i < tiers.length; i++) {
      const x = i % 2 === 0 ? 140 : W - 140;
      this.addPlatform(x, tiers[i], pw + 50, 18);
      if (i < tiers.length - 1) {
        const hy = (tiers[i] + tiers[i + 1]) / 2;
        const dir = i % 2 === 0;
        this.addMovingHazard(dir ? 30 : W - 30, hy, 22, 22, dir ? W - 30 : 30, hy, speed * 0.6);
      }
    }
    this.createExitZone(W / 2, 220, 140, 30);
  }

  // === 8. ELEVATOR DODGE: Vertical moving platforms + side hazards to avoid. ===
  private t7_elevatorDodge(pw: number, speed: number, W: number): void {
    this.addPlatform(W / 2, 690, W, 30);
    this.spawnX = 80; this.spawnY = this.yOffset + 660;
    // Safe ledges
    this.addPlatform(80, 560, 100, 18);
    this.addPlatform(W - 80, 400, 100, 18);
    this.addPlatform(80, 260, 100, 18);
    // Elevators (vertical movers)
    this.addMovingPlatform(W / 2, 560, pw + 20, 16, W / 2, 400, speed * 0.2);
    this.addMovingPlatform(W / 2, 400, pw + 20, 16, W / 2, 260, speed * 0.2);
    // Side hazards
    this.addMovingHazard(W - 30, 480, 18, 18, W - 30, 340, speed * 0.4);
    this.addMovingHazard(30, 350, 18, 18, 30, 230, speed * 0.35);
    this.createExitZone(80, 220, 120, 30);
  }

  // === 9. CRUMBLE + CROSSFIRE: Crumbling platforms + hazards from both sides. ===
  private t8_crumbleCrossfire(pw: number, speed: number, W: number): void {
    this.addPlatform(W / 2, 690, W, 30);
    this.spawnX = W / 2; this.spawnY = this.yOffset + 660;
    // Crumbling platforms up the center
    this.addPlatform(240, 595, pw + 20, 18);                  // solid start
    this.addCrumblingPlatform(240, 510, pw + 10, 16);
    this.addPlatform(240, 425, pw + 15, 18);                  // safe rest
    this.addCrumblingPlatform(240, 340, pw + 10, 16);
    this.addPlatform(240, 260, pw + 20, 18);                  // safe end
    // Hazards from alternating sides
    this.addMovingHazard(30, 555, 20, 20, W - 30, 555, speed * 0.5);
    this.addMovingHazard(W - 30, 385, 20, 20, 30, 385, speed * 0.5);
    this.createExitZone(240, 220, 140, 30);
  }

  // === 10. BOSS: Three sections — bounce pad → moving platforms → crumble gauntlet ===
  private t9_bossCombo(pw: number, speed: number, W: number): void {
    this.addPlatform(W / 2, 690, W, 30);
    this.spawnX = 80; this.spawnY = this.yOffset + 660;

    // Section 1: Bounce pad launch
    this.addBouncePad(120, 675, 70);
    this.addPlatform(120, 510, pw + 15, 18);

    // Section 2: Moving platform crossing
    this.addMovingPlatform(200, 510, pw + 10, 14, W - 100, 510, speed * 0.3);
    this.addPlatform(W - 80, 510, 80, 18);

    // Section 3: Crumble + hazard sprint to top
    this.addCrumblingPlatform(W - 120, 430, pw, 16);
    this.addPlatform(W / 2, 350, pw + 10, 18);
    this.addCrumblingPlatform(120, 275, pw, 16);
    this.addPlatform(W / 2, 200, pw + 25, 18);

    // Hazard in section 3
    this.addMovingHazard(30, 310, 20, 20, W - 30, 310, speed * 0.55);
    this.createExitZone(W / 2, 160, 140, 30);
  }

  update(_time: number, delta: number, player: Player): void {
    this.updateSpecialPlatforms(delta, player);
  }
}
