export class DifficultyManager {
  private level = 0.15; // 0.0 (easiest) to 1.0 (hardest) — start very easy for kids
  private floorResults: boolean[] = [];
  private readonly windowSize = 5;

  getLevel(): number {
    return this.level;
  }

  recordFloorResult(completed: boolean, attempts: number): void {
    this.floorResults.push(completed);
    if (this.floorResults.length > this.windowSize) {
      this.floorResults.shift();
    }
    this.adjust(attempts);
  }

  private adjust(currentFloorAttempts: number): void {
    const oldLevel = this.level;
    const successRate = this.getSuccessRate();

    if (currentFloorAttempts > 10) {
      // Struggling hard — ease off noticeably
      this.level = Math.max(0.05, this.level - 0.12);
    } else if (currentFloorAttempts > 5) {
      // Moderate struggle — ease off a bit
      this.level = Math.max(0.05, this.level - 0.06);
    } else if (successRate > 0.8) {
      // Cruising — ramp up gently
      this.level = Math.min(1.0, this.level + 0.05);
    } else if (successRate < 0.4) {
      this.level = Math.max(0.05, this.level - 0.04);
    }

    if (oldLevel !== this.level) {
      console.log(`[Difficulty] ${oldLevel.toFixed(2)} → ${this.level.toFixed(2)} (success rate: ${(successRate * 100).toFixed(0)}%)`);
    }
  }

  getSuccessRate(): number {
    if (this.floorResults.length === 0) return 0.5;
    const successes = this.floorResults.filter(r => r).length;
    return successes / this.floorResults.length;
  }

  // Parameterized getters — tuned for 8+ year olds
  getObstacleSpeed(): number {
    return 40 + this.level * 120; // 40-160 px/s (was 60-240)
  }

  getPlatformWidth(): number {
    return 120 - this.level * 45; // 120-75 px (was 100-50, never tiny)
  }

  getGapDistance(): number {
    return 50 + this.level * 50; // 50-100 px (was 60-140)
  }

  getTimingWindow(): number {
    return 1.5 - this.level * 0.6; // 1.5-0.9 seconds (was 1.2-0.5)
  }

  getObstacleCount(): number {
    return Math.floor(1 + this.level * 3); // 1-4 (was 1-5)
  }

  reset(): void {
    this.level = 0.15;
    this.floorResults = [];
  }
}
