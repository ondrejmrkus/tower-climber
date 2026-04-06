import Phaser from 'phaser';
import { FloorBase, FloorConfig, FLOOR_H, FLOOR_W, FloorType, ZonePalette } from './FloorBase';
import { TimingFloor } from './TimingFloor';
import { PuzzleFloor } from './PuzzleFloor';
import { MemoryFloor } from './MemoryFloor';
import { ChoiceFloor } from './ChoiceFloor';
import { DifficultyManager } from '../systems/DifficultyManager';

export interface FloorSpec {
  type: FloorType;
  templateId?: number;
}

// 20 unique floors — every floor has a distinct template, no repeats
const SESSION_SEQUENCE: FloorSpec[] = [
  { type: 'timing', templateId: 0 },  // 1:  Tutorial staircase (no hazards)
  { type: 'timing', templateId: 1 },  // 2:  Zigzag with center hazard
  { type: 'timing', templateId: 2 },  // 3:  Moving platform ride
  { type: 'choice', templateId: 0 },  // 4:  Choice: staircase split
  { type: 'timing', templateId: 3 },  // 5:  Spiral climb
  { type: 'puzzle', templateId: 0 },  // 6:  Switch puzzle (gate at top)
  { type: 'timing', templateId: 4 },  // 7:  Pendulum dodge
  { type: 'choice', templateId: 1 },  // 8:  Choice: ladder split
  { type: 'puzzle', templateId: 1 },  // 9:  Push block → bridge
  { type: 'timing', templateId: 5 },  // 10: Narrow bridges
  { type: 'memory', templateId: 0 },  // 11: Memory 3-column grid
  { type: 'timing', templateId: 6 },  // 12: Falling gauntlet
  { type: 'choice', templateId: 2 },  // 13: Choice: moving platform split
  { type: 'puzzle', templateId: 2 },  // 14: Multi-switch vertical
  { type: 'memory', templateId: 1 },  // 15: Memory 4-column grid
  { type: 'timing', templateId: 7 },  // 16: Elevator ride
  { type: 'memory', templateId: 2 },  // 17: Memory winding path
  { type: 'timing', templateId: 8 },  // 18: Crossfire
  { type: 'choice', templateId: 3 },  // 19: Choice: dense final split
  { type: 'timing', templateId: 9 },  // 20: Boss multi-section
];

const TEMPLATE_COUNTS: Record<FloorType, number> = {
  timing: 10,
  puzzle: 3,
  memory: 3,
  choice: 4,
};

export class FloorManager {
  private scene: Phaser.Scene;
  private difficulty: DifficultyManager;
  private sequence: FloorSpec[];
  totalFloors: number;

  constructor(scene: Phaser.Scene, difficulty: DifficultyManager) {
    this.scene = scene;
    this.difficulty = difficulty;
    this.sequence = SESSION_SEQUENCE;
    this.totalFloors = this.sequence.length;
  }

  createFloor(floorNumber: number, palette: ZonePalette): FloorBase {
    const idx = Math.min(floorNumber - 1, this.sequence.length - 1);
    const spec = this.sequence[idx];
    const templateId = spec.templateId ?? Phaser.Math.Between(0, TEMPLATE_COUNTS[spec.type] - 1);

    const config: FloorConfig = {
      scene: this.scene,
      floorNumber,
      yOffset: 0,
      width: FLOOR_W,
      height: FLOOR_H,
      difficulty: this.difficulty,
      templateId,
      palette,
    };

    switch (spec.type) {
      case 'timing':
        return new TimingFloor(config);
      case 'puzzle':
        return new PuzzleFloor(config);
      case 'memory':
        return new MemoryFloor(config);
      case 'choice':
        return new ChoiceFloor(config);
    }
  }

  getFloorType(floorNumber: number): FloorType {
    const idx = Math.min(floorNumber - 1, this.sequence.length - 1);
    return this.sequence[idx].type;
  }
}
