import Phaser from 'phaser';
import { FloorBase, FloorConfig, FloorType } from './FloorBase';
import { Player } from '../entities/Player';

interface PuzzleSwitch {
  rect: Phaser.GameObjects.Rectangle;
  activated: boolean;
  id: number;
  indicator: Phaser.GameObjects.Rectangle;
}

interface PuzzleGate {
  rect: Phaser.GameObjects.Rectangle;
  requiredSwitches: number[];
  open: boolean;
  isBridge?: boolean; // if true, gate APPEARS when activated instead of disappearing
}

export class PuzzleFloor extends FloorBase {
  readonly floorType: FloorType = 'puzzle';
  private switches: PuzzleSwitch[] = [];
  private gates: PuzzleGate[] = [];
  pushBlock: Phaser.GameObjects.Rectangle | null = null;
  private pushBlockSpawnX = 0;
  private pushBlockSpawnY = 0;
  private pressurePlates: Array<{ rect: Phaser.GameObjects.Rectangle; id: number; active: boolean }> = [];

  constructor(config: FloorConfig) {
    super(config);
  }

  build(): void {
    switch (this.templateId) {
      case 0: this.buildTemplate0(); break;
      case 1: this.buildTemplate1(); break;
      case 2: this.buildTemplate2(); break;
      default: this.buildTemplate0();
    }
  }

  // Template 0: Switch sequence — activate switches to remove the gate blocking the exit
  //
  // Layout: continuous climbable staircase with a GATE across the top blocking the exit.
  // Player climbs up, hits switches along the way, gate disappears, exit is right there.
  // No gap is ever > 90px. The gate is at the TOP so removing it doesn't create a gap.
  private buildTemplate0(): void {
    const W = this.width;
    this.addPlatform(W / 2, 690, W, 30);           // ground
    this.spawnX = W / 2;
    this.spawnY = this.yOffset + 660;

    // Climbable staircase (each step ≤ 90px)
    this.addPlatform(120, 595, 140, 18);            // tier 1 left — switch 0 here
    this.addPlatform(360, 595, 140, 18);            // tier 1 right
    this.addPlatform(240, 510, 150, 18);            // tier 2 center — switch 1 here
    this.addPlatform(120, 425, 130, 18);            // tier 3 left
    this.addPlatform(360, 425, 130, 18);            // tier 3 right
    this.addPlatform(240, 340, 140, 18);            // tier 4 center
    this.addPlatform(W / 2, 260, 160, 18);          // tier 5 — directly below gate

    // Gate blocks the exit (spans full width at the top)
    const gateRect = this.scene.add.rectangle(W / 2, this.yOffset + 200, W - 40, 18, 0xe67e22);
    this.scene.physics.add.existing(gateRect, true);
    this.platforms.add(gateRect);
    this.objects.push(gateRect);
    this.gates.push({ rect: gateRect, requiredSwitches: [0, 1], open: false });

    // Switches — placed on platforms the player naturally visits while climbing
    this.addSwitch(120, 583, 0);
    this.addSwitch(240, 498, 1);

    // Red herring at higher difficulty
    if (this.difficulty.getLevel() > 0.5) {
      this.addPlatform(380, 510, 90, 18);
      this.addSwitch(380, 498, 2);
    }

    this.addText(W / 2, 300, 'Activate the switches!', { fontSize: '12px', color: '#aaaaaa' });

    // Exit is directly above the gate — accessible once gate disappears
    this.createExitZone(W / 2, 160, 160, 30);
  }

  // Template 1: Push block onto pressure plate to EXTEND a bridge
  //
  // The bridge starts HIDDEN. When the block lands on the plate, the bridge appears,
  // giving the player a platform to reach the exit.
  private buildTemplate1(): void {
    const W = this.width;
    this.addPlatform(W / 2, 690, W, 30);           // ground
    this.spawnX = 80;
    this.spawnY = this.yOffset + 660;

    // Wide platform for push block puzzle
    this.addPlatform(W / 2, 560, W - 60, 18);

    // Pressure plate
    this.addPressurePlate(350, 550, 0);

    // Push block — heavy, with gravity, high drag
    const blockY = this.yOffset + 538;
    this.pushBlock = this.scene.add.rectangle(150, blockY, 34, 34, 0x8e44ad);
    this.pushBlockSpawnX = 150;
    this.pushBlockSpawnY = blockY;
    this.scene.physics.add.existing(this.pushBlock, false);
    const blockBody = this.pushBlock.body as Phaser.Physics.Arcade.Body;
    blockBody.setCollideWorldBounds(true);
    blockBody.setBounce(0);
    blockBody.setDrag(800);       // heavy drag — doesn't slide
    blockBody.setMass(5);         // heavy
    blockBody.immovable = false;
    blockBody.allowGravity = true; // falls naturally
    blockBody.setMaxVelocity(80, 400); // slow horizontal push speed
    this.objects.push(this.pushBlock);

    // Climbing platforms above (each ≤ 90px apart)
    this.addPlatform(120, 465, 120, 18);
    this.addPlatform(360, 465, 120, 18);
    this.addPlatform(240, 380, 130, 18);

    // BRIDGE — starts hidden, APPEARS when plate is activated
    // This is the key platform that connects the climb to the exit
    const bridgeRect = this.scene.add.rectangle(W / 2, this.yOffset + 300, 180, 18, 0x2ecc71);
    bridgeRect.setAlpha(0.15); // barely visible hint
    this.scene.physics.add.existing(bridgeRect, true);
    (bridgeRect.body as Phaser.Physics.Arcade.StaticBody).enable = false; // not solid yet
    this.platforms.add(bridgeRect);
    this.objects.push(bridgeRect);
    // Bridge: appears when plate activated (reverse of normal gate)
    this.gates.push({ rect: bridgeRect, requiredSwitches: [0], open: false, isBridge: true });

    // Exit platform above bridge
    this.addPlatform(W / 2, 220, 140, 18);

    this.addText(W / 2, 500, 'Push the block onto the plate!', { fontSize: '11px', color: '#aaaaaa' });
    this.createExitZone(W / 2, 180, 140, 30);
  }

  // Template 2: Multi-switch vertical climb
  // Path: ground → tier1 → mid → tier2 → mid → tier3 → gate opens → exit
  private buildTemplate2(): void {
    const W = this.width;
    this.addPlatform(W / 2, 690, W, 30);
    this.spawnX = W / 2;
    this.spawnY = this.yOffset + 660;

    // Three tiers, each 100px apart (well within 141px jump)
    const tiers = [
      { y: 580, switchX: 130, platX: 130 },
      { y: 460, switchX: 350, platX: 350 },
      { y: 340, switchX: 240, platX: 240 },
    ];

    const neededSwitches = this.difficulty.getLevel() > 0.5 ? [0, 1, 2] : [0, 1];

    for (let i = 0; i < tiers.length; i++) {
      this.addPlatform(tiers[i].platX, tiers[i].y, 130, 18);
      this.addSwitch(tiers[i].switchX, tiers[i].y - 12, i);

      // Midpoint stepping stones between tiers
      if (i < tiers.length - 1) {
        const midX = (tiers[i].platX + tiers[i + 1].platX) / 2;
        const midY = (tiers[i].y + tiers[i + 1].y) / 2;
        this.addPlatform(midX, midY, 100, 16);
      }
    }

    // Gate above top tier (80px up)
    const gateRect = this.scene.add.rectangle(W / 2, this.yOffset + 260, 160, 18, 0xe67e22);
    this.scene.physics.add.existing(gateRect, true);
    this.platforms.add(gateRect);
    this.objects.push(gateRect);
    this.gates.push({ rect: gateRect, requiredSwitches: neededSwitches, open: false });

    // Exit platform above gate (80px up)
    this.addPlatform(W / 2, 190, 140, 18);
    this.createExitZone(W / 2, 150, 140, 30);
  }

  private addSwitch(x: number, y: number, id: number): void {
    const wy = this.yOffset + y;
    const rect = this.scene.add.rectangle(x, wy, 24, 8, 0x888888);
    const indicator = this.scene.add.rectangle(x, wy - 12, 8, 8, 0xff0000);
    this.objects.push(rect, indicator);
    this.switches.push({ rect, activated: false, id, indicator });
  }

  private addPressurePlate(x: number, y: number, id: number): void {
    const wy = this.yOffset + y;
    const rect = this.scene.add.rectangle(x, wy, 40, 6, 0xf39c12);
    this.objects.push(rect);
    this.pressurePlates.push({ rect, id, active: false });
  }

  update(_time: number, _delta: number, player: Player): void {
    // Check switch activation (player overlaps switch)
    for (const sw of this.switches) {
      if (!sw.activated) {
        const dist = Phaser.Math.Distance.Between(player.x, player.y, sw.rect.x, sw.rect.y);
        if (dist < 40) {
          sw.activated = true;
          sw.rect.setFillStyle(0x2ecc71);
          sw.indicator.setFillStyle(0x2ecc71);
        }
      }
    }

    // Check pressure plates
    for (const plate of this.pressurePlates) {
      let pressed = false;
      // Check if push block is on plate
      if (this.pushBlock) {
        const dist = Phaser.Math.Distance.Between(this.pushBlock.x, this.pushBlock.y, plate.rect.x, plate.rect.y);
        if (dist < 30) pressed = true;
      }
      // Check if player is on plate
      const playerDist = Phaser.Math.Distance.Between(player.x, player.y, plate.rect.x, plate.rect.y);
      if (playerDist < 30) pressed = true;

      if (pressed && !plate.active) {
        plate.active = true;
        plate.rect.setFillStyle(0x2ecc71);
        // Treat like a switch for gate logic
        const sw = this.switches.find(s => s.id === plate.id);
        if (!sw) {
          this.switches.push({ rect: plate.rect, activated: true, id: plate.id, indicator: plate.rect });
        }
      }
    }

    // Check gates
    for (const gate of this.gates) {
      if (gate.open) continue;
      const allActivated = gate.requiredSwitches.every(id =>
        this.switches.some(sw => sw.id === id && sw.activated)
      );
      if (allActivated) {
        gate.open = true;
        const body = gate.rect.body as Phaser.Physics.Arcade.StaticBody;

        if (gate.isBridge) {
          // Bridge APPEARS — becomes solid and visible
          body.enable = true;
          body.updateFromGameObject();
          this.scene.tweens.add({
            targets: gate.rect,
            alpha: 1,
            duration: 300,
            ease: 'Back.easeOut',
          });
        } else {
          // Normal gate — disappears to let player through
          body.enable = false;
          this.scene.tweens.add({
            targets: gate.rect,
            alpha: 0,
            scaleY: 0,
            duration: 400,
            ease: 'Back.easeIn',
          });
        }
      }
    }

    // Collide push block with platforms
    if (this.pushBlock) {
      this.scene.physics.collide(this.pushBlock, this.platforms);
    }
  }

  reset(): void {
    // Reset push block position
    if (this.pushBlock) {
      this.pushBlock.setPosition(this.pushBlockSpawnX, this.pushBlockSpawnY);
      const body = this.pushBlock.body as Phaser.Physics.Arcade.Body;
      body.velocity.x = 0;
      body.velocity.y = 0;
    }

    // Reset switches
    for (const sw of this.switches) {
      sw.activated = false;
      sw.rect.setFillStyle(0x888888);
      sw.indicator.setFillStyle(0xff0000);
    }

    // Reset pressure plates
    for (const plate of this.pressurePlates) {
      plate.active = false;
      plate.rect.setFillStyle(0xf39c12);
    }
    // Remove virtual switches added by pressure plates
    this.switches = this.switches.filter(sw =>
      !this.pressurePlates.some(p => p.rect === sw.rect)
    );

    // Reset gates and bridges
    for (const gate of this.gates) {
      gate.open = false;
      gate.rect.setScale(1, 1);
      const body = gate.rect.body as Phaser.Physics.Arcade.StaticBody;
      if (gate.isBridge) {
        // Bridge resets to hidden
        gate.rect.setAlpha(0.15);
        body.enable = false;
      } else {
        // Normal gate resets to solid
        gate.rect.setAlpha(1);
        body.enable = true;
      }
      body.updateFromGameObject();
    }
  }
}
