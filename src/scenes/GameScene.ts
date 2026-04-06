import Phaser from 'phaser';
import { Player } from '../entities/Player';
import { InputManager } from '../systems/InputManager';
import { TelemetryManager } from '../systems/TelemetryManager';
import { DifficultyManager } from '../systems/DifficultyManager';
import { FloorManager } from '../floors/FloorManager';
import { FloorBase, FLOOR_H, FLOOR_W } from '../floors/FloorBase';
import { MemoryFloor } from '../floors/MemoryFloor';
import { ChoiceFloor } from '../floors/ChoiceFloor';
import { PuzzleFloor } from '../floors/PuzzleFloor';
import { HUD } from '../ui/HUD';
import { SkipButton } from '../ui/SkipButton';
import { DevOverlay } from '../ui/DevOverlay';

// Zone color palettes: [background, platform, accent]
const ZONE_PALETTES: Array<{ bg: number; plat: number; accent: number; playerColor: number }> = [
  { bg: 0x1a1a2e, plat: 0x3d5a80, accent: 0x5dade2, playerColor: 0x5dade2 },  // 1-5: Blue
  { bg: 0x1a2e1a, plat: 0x4a7c59, accent: 0x82e0aa, playerColor: 0x82e0aa },  // 6-10: Green
  { bg: 0x2e1a1a, plat: 0x7c4a4a, accent: 0xf0b27a, playerColor: 0xf0b27a },  // 11-15: Orange
  { bg: 0x2e1a2e, plat: 0x6c3483, accent: 0xd2b4de, playerColor: 0xd2b4de },  // 16-20: Purple
];

export class GameScene extends Phaser.Scene {
  private player!: Player;
  private inputMgr!: InputManager;
  private telemetry!: TelemetryManager;
  private difficultyMgr!: DifficultyManager;
  private floorMgr!: FloorManager;
  private currentFloor!: FloorBase;
  private hud!: HUD;
  private skipBtn!: SkipButton;
  private devOverlay!: DevOverlay;

  private floorNumber = 1;
  private attemptNumber = 1;
  private floorStartTime = 0;
  private lastActionTime = 0;
  private idleAccumulator = 0;
  private idleNotified = false;
  private gemsCollected = 0;
  private isTransitioning = false;
  private totalFloors = 20;
  private activeColliders: Phaser.Physics.Arcade.Collider[] = [];
  private bgGraphics: Phaser.GameObjects.Graphics | null = null;

  // Floor completion celebration
  private celebrationActive = false;

  constructor() {
    super({ key: 'GameScene' });
  }

  create(): void {
    this.telemetry = new TelemetryManager();
    this.difficultyMgr = new DifficultyManager();
    this.inputMgr = new InputManager(this);
    this.floorMgr = new FloorManager(this, this.difficultyMgr);
    this.totalFloors = this.floorMgr.totalFloors;

    // World bounds: extend bottom so fall death triggers before world bounds stop the player
    this.physics.world.setBounds(0, 0, FLOOR_W, FLOOR_H + 200);
    this.physics.world.setBoundsCollision(true, true, true, false); // no bottom collision

    // UI
    this.hud = new HUD(this);
    this.skipBtn = new SkipButton(this);
    this.devOverlay = new DevOverlay(this, this.telemetry, this.difficultyMgr);

    this.skipBtn.setCallback(() => this.skipFloor());

    // Telemetry: session start
    this.telemetry.log('session_start', 0, '', 0, this.difficultyMgr.getLevel(), {
      totalFloorsAvailable: this.totalFloors,
    });

    // Dev floor picker bar (bottom of screen)
    this.createDevFloorPicker();

    // Start first floor
    this.floorNumber = 1;
    this.loadFloor();

    this.cameras.main.fadeIn(500);
    this.lastActionTime = this.time.now;

    // Register shutdown cleanup
    this.events.on('shutdown', this.shutdown, this);

    // Export shortcut
    if (this.input.keyboard) {
      this.input.keyboard.on('keydown-F10', () => {
        this.telemetry.exportJSON();
      });
    }
  }

  private loadFloor(): void {
    // Clean up previous
    if (this.currentFloor) {
      this.currentFloor.destroy();
    }
    if (this.player) {
      this.player.destroy();
    }

    this.attemptNumber = 1;
    this.floorStartTime = this.time.now;
    this.isTransitioning = false;
    this.celebrationActive = false;
    this.idleAccumulator = 0;
    this.idleNotified = false;

    // Zone palette
    const zoneIdx = Math.min(Math.floor((this.floorNumber - 1) / 5), ZONE_PALETTES.length - 1);
    const palette = ZONE_PALETTES[zoneIdx];
    this.cameras.main.setBackgroundColor(palette.bg);

    // Subtle background depth — faint grid
    this.drawBackground(palette);

    // Create floor
    this.currentFloor = this.floorMgr.createFloor(this.floorNumber, palette);
    this.currentFloor.build();

    if (this.currentFloor instanceof MemoryFloor) {
      (this.currentFloor as MemoryFloor).startReveal();
    }

    if (this.currentFloor instanceof ChoiceFloor) {
      (this.currentFloor as ChoiceFloor).setChoiceCallback((path) => {
        this.telemetry.log('choice_made', this.floorNumber,
          this.currentFloor.floorType, this.attemptNumber,
          this.difficultyMgr.getLevel(), { chosenPath: path });
      });
    }

    // Create player
    this.player = new Player(this, this.currentFloor.spawnX, this.currentFloor.spawnY, this.inputMgr);
    this.player.setColor(palette.playerColor);
    this.player.respawn(this.currentFloor.spawnX, this.currentFloor.spawnY);

    this.setupColliders();

    // Update HUD
    this.hud.updateFloor(this.floorNumber);
    this.hud.updateAttempts(this.attemptNumber);
    this.skipBtn.hide();

    // Telemetry: floor start
    this.telemetry.log('floor_start', this.floorNumber,
      this.currentFloor.floorType, this.attemptNumber,
      this.difficultyMgr.getLevel(), { floorTemplate: this.currentFloor.floorType });
  }

  private createDevFloorPicker(): void {
    const H = this.scale.height;
    const W = this.scale.width;
    const barH = 22;
    const barY = H - barH / 2;

    // Background bar
    const bg = this.add.rectangle(W / 2, barY, W, barH, 0x000000, 0.6);
    bg.setScrollFactor(0);
    bg.setDepth(300);

    // Floor number buttons
    for (let f = 1; f <= this.totalFloors; f++) {
      const bx = 8 + (f - 1) * (W - 16) / (this.totalFloors - 1);
      const btn = this.add.text(bx, barY, String(f), {
        fontSize: '10px',
        color: '#666666',
        fontFamily: 'monospace',
      });
      btn.setOrigin(0.5, 0.5);
      btn.setScrollFactor(0);
      btn.setDepth(301);
      btn.setInteractive({ useHandCursor: true });
      btn.on('pointerover', () => btn.setColor('#ffffff'));
      btn.on('pointerout', () => btn.setColor('#666666'));
      btn.on('pointerdown', () => {
        this.floorNumber = f;
        this.loadFloor();
      });
    }
  }

  private drawBackground(palette: typeof ZONE_PALETTES[0]): void {
    if (this.bgGraphics) this.bgGraphics.destroy();
    this.bgGraphics = this.add.graphics();
    this.bgGraphics.setDepth(-1);

    // Subtle vertical lines
    this.bgGraphics.lineStyle(1, palette.plat, 0.08);
    for (let x = 40; x < FLOOR_W; x += 40) {
      this.bgGraphics.moveTo(x, 0);
      this.bgGraphics.lineTo(x, FLOOR_H);
    }
    // Subtle horizontal lines
    for (let y = 40; y < FLOOR_H; y += 40) {
      this.bgGraphics.moveTo(0, y);
      this.bgGraphics.lineTo(FLOOR_W, y);
    }
    this.bgGraphics.strokePath();

    // Faint vignette: darker edges
    const vignette = this.add.graphics();
    vignette.setDepth(-1);
    vignette.fillStyle(0x000000, 0.15);
    vignette.fillRect(0, 0, 12, FLOOR_H);
    vignette.fillRect(FLOOR_W - 12, 0, 12, FLOOR_H);
    vignette.fillRect(0, 0, FLOOR_W, 10);
  }

  private setupColliders(): void {
    // Remove old colliders
    for (const c of this.activeColliders) {
      c.destroy();
    }
    this.activeColliders = [];

    this.activeColliders.push(
      this.physics.add.collider(this.player.body, this.currentFloor.platforms),
      this.physics.add.collider(this.player.body, this.currentFloor.movingPlatforms),
      this.physics.add.overlap(this.player.body, this.currentFloor.hazards, () => {
        this.onPlayerDeath('hazard');
      }),
    );

    // Push block collision (puzzle floors)
    if (this.currentFloor instanceof PuzzleFloor && (this.currentFloor as PuzzleFloor).pushBlock) {
      this.activeColliders.push(
        this.physics.add.collider(this.player.body, (this.currentFloor as PuzzleFloor).pushBlock!)
      );
    }

    // Exit zone overlap
    if (this.currentFloor.exitZone) {
      this.activeColliders.push(
        this.physics.add.overlap(this.player.body, this.currentFloor.exitZone, () => {
          this.onFloorComplete();
        })
      );
    }
  }

  private restartFloor(): void {
    const prevAttemptDuration = this.time.now - this.floorStartTime;
    this.attemptNumber++;
    this.floorStartTime = this.time.now;

    // Telemetry: floor retry
    this.telemetry.log('floor_retry', this.floorNumber,
      this.currentFloor.floorType, this.attemptNumber,
      this.difficultyMgr.getLevel(), {
        timeSinceLastFail: 0,
        previousAttemptDuration: prevAttemptDuration,
      });

    // Reset floor state
    this.currentFloor.deathTriggered = false;
    if (this.currentFloor instanceof MemoryFloor) {
      (this.currentFloor as MemoryFloor).reset();
    }
    if (this.currentFloor instanceof PuzzleFloor) {
      (this.currentFloor as PuzzleFloor).reset();
    }

    // Respawn player
    this.player.respawn(this.currentFloor.spawnX, this.currentFloor.spawnY);

    this.setupColliders();

    this.hud.updateAttempts(this.attemptNumber);

    // Check if skip button should appear
    const offered = this.skipBtn.checkShow(this.attemptNumber);
    if (offered) {
      this.telemetry.log('skip_offered', this.floorNumber,
        this.currentFloor.floorType, this.attemptNumber,
        this.difficultyMgr.getLevel(), { attemptNumber: this.attemptNumber });
    }
  }

  private onPlayerDeath(cause: string): void {
    if (this.player.dead || this.player.isInvulnerable || this.isTransitioning) return;

    const timeSpent = this.time.now - this.floorStartTime;

    // Telemetry: floor fail
    this.telemetry.log('floor_fail', this.floorNumber,
      this.currentFloor.floorType, this.attemptNumber,
      this.difficultyMgr.getLevel(), {
        timeSpent,
        causeOfDeath: cause,
        playerPath: this.player.pathSamples,
      });

    this.player.die(() => {
      this.restartFloor();
    });
  }

  private onFloorComplete(): void {
    if (this.isTransitioning || this.player.dead) return;
    this.isTransitioning = true;

    const timeSpent = this.time.now - this.floorStartTime;

    // Gem tracking for choice floors
    if (this.currentFloor instanceof ChoiceFloor) {
      if ((this.currentFloor as ChoiceFloor).collectedGem) {
        this.gemsCollected++;
      }
    }

    // Telemetry: floor complete
    this.telemetry.log('floor_complete', this.floorNumber,
      this.currentFloor.floorType, this.attemptNumber,
      this.difficultyMgr.getLevel(), { timeSpent, attemptNumber: this.attemptNumber });

    // Update difficulty
    this.difficultyMgr.recordFloorResult(true, this.attemptNumber);

    // Freeze player during celebration
    const body = this.player.body.body as Phaser.Physics.Arcade.Body;
    body.velocity.x = 0;
    body.velocity.y = 0;
    body.enable = false;

    // Brief celebration
    this.celebrationActive = true;
    this.showCelebration(() => {
      if (this.floorNumber >= this.totalFloors) {
        this.endSession();
      } else {
        this.floorNumber++;
        this.loadFloor();
      }
    });
  }

  private showCelebration(onComplete: () => void): void {
    const cx = this.player.x;
    const cy = this.player.y;

    // Particle burst
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const dist = 20 + Math.random() * 20;
      const star = this.add.star(cx, cy, 4, 3, 7, 0xf1c40f);
      star.setDepth(50);
      this.tweens.add({
        targets: star,
        x: cx + Math.cos(angle) * dist,
        y: cy + Math.sin(angle) * dist,
        alpha: 0,
        rotation: Math.PI,
        duration: 400,
        ease: 'Power2',
        onComplete: () => star.destroy(),
      });
    }

    // Flash effect
    this.cameras.main.flash(200, 255, 255, 255, false, (_cam: unknown, progress: number) => {
      if (progress >= 1) {
        this.time.delayedCall(200, onComplete);
      }
    });
  }

  private skipFloor(): void {
    if (this.isTransitioning) return;

    // Telemetry: skip declined (if they chose to skip, log it)
    this.telemetry.log('floor_skip', this.floorNumber,
      this.currentFloor.floorType, this.attemptNumber,
      this.difficultyMgr.getLevel(), {
        attemptNumber: this.attemptNumber,
        activeTimeSpent: this.time.now - this.floorStartTime,
        idleTimeSpent: this.idleAccumulator,
      });

    this.difficultyMgr.recordFloorResult(false, this.attemptNumber);

    if (this.floorNumber >= this.totalFloors) {
      this.endSession();
    } else {
      this.floorNumber++;
      this.loadFloor();
    }
  }

  private endSession(): void {
    const stats = this.telemetry.getSessionStats();
    this.telemetry.log('session_end', this.floorNumber,
      this.currentFloor.floorType, this.attemptNumber,
      this.difficultyMgr.getLevel(), stats);

    this.scene.start('EndScene', {
      telemetry: this.telemetry,
      floorsCompleted: stats.floorsCompleted,
      floorsSkipped: stats.floorsSkipped,
      totalAttempts: stats.totalAttempts,
      totalTime: stats.totalTime,
      gemsCollected: this.gemsCollected,
      highestFloor: this.floorNumber,
    });
  }

  update(time: number, delta: number): void {
    if (this.isTransitioning || this.celebrationActive) return;

    // Player update
    this.player.update(time, delta);
    this.currentFloor.update(time, delta, this.player);

    // Check floor-triggered death (memory floors)
    if (this.currentFloor.deathTriggered) {
      this.currentFloor.deathTriggered = false;
      this.onPlayerDeath('memory_platform');
    }

    // Bounce pad: apply super-jump
    if (this.currentFloor.bounceTriggered) {
      this.currentFloor.bounceTriggered = false;
      const b = this.player.body.body as Phaser.Physics.Arcade.Body;
      b.velocity.y = -620; // much higher than normal jump (-460)
    }

    // Check if player fell out of bounds
    if (this.player.y > FLOOR_H - 5 && !this.player.dead) {
      this.onPlayerDeath('fall');
    }

    // Manual restart
    if (this.inputMgr.restartPressed && !this.player.dead) {
      this.onPlayerDeath('manual_restart');
    }

    // Idle tracking (throttle player_action to every 500ms)
    if (this.inputMgr.left || this.inputMgr.right) {
      if (time - this.lastActionTime > 500) {
        this.telemetry.log('player_action', this.floorNumber,
          this.currentFloor.floorType, this.attemptNumber,
          this.difficultyMgr.getLevel(), {
            action: this.inputMgr.left ? 'move_left' : 'move_right',
            position: { x: this.player.x, y: this.player.y },
          });
        this.lastActionTime = time;
      }
      this.idleNotified = false;
    } else {
      const idleTime = time - this.lastActionTime;
      if (idleTime > 3000 && !this.idleNotified) {
        this.idleNotified = true;
        this.telemetry.log('player_idle', this.floorNumber,
          this.currentFloor.floorType, this.attemptNumber,
          this.difficultyMgr.getLevel(), {
            idleDuration: idleTime,
            floorNumber: this.floorNumber,
            attemptNumber: this.attemptNumber,
          });
        this.idleAccumulator += idleTime;
      }
    }

    // Dev overlay
    this.devOverlay.update(this.floorNumber, this.attemptNumber);
  }

  shutdown(): void {
    this.inputMgr.destroy();
    this.hud.destroy();
    this.skipBtn.destroy();
    this.devOverlay.destroy();
    if (this.currentFloor) this.currentFloor.destroy();
    if (this.player) this.player.destroy();
  }
}
