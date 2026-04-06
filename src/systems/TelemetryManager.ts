export interface GameEvent {
  sessionId: string;
  playerId: string;
  timestamp: number;
  eventType: string;
  floorNumber: number;
  floorType: string;
  attemptNumber: number;
  difficultyLevel: number;
  data: Record<string, unknown>;
}

export type PlayerPath = Array<{ x: number; y: number; t: number }>;

export class TelemetryManager {
  private events: GameEvent[] = [];
  sessionId: string;
  playerId: string;
  private devMode = true;

  constructor() {
    this.sessionId = this.generateId();
    this.playerId = this.getOrCreatePlayerId();
  }

  private generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substring(2, 8);
  }

  private getOrCreatePlayerId(): string {
    let id = localStorage.getItem('tower_climber_player_id');
    if (!id) {
      id = 'player_' + this.generateId();
      localStorage.setItem('tower_climber_player_id', id);
    }
    return id;
  }

  log(
    eventType: string,
    floorNumber: number,
    floorType: string,
    attemptNumber: number,
    difficultyLevel: number,
    data: Record<string, unknown> = {}
  ): void {
    const event: GameEvent = {
      sessionId: this.sessionId,
      playerId: this.playerId,
      timestamp: Date.now(),
      eventType,
      floorNumber,
      floorType,
      attemptNumber,
      difficultyLevel,
      data,
    };
    this.events.push(event);
    if (this.devMode) {
      console.log(`[Telemetry] ${eventType}`, data);
    }
    this.sendEvent(event);
  }

  // Placeholder for production API
  private sendEvent(_event: GameEvent): void {
    // In production, POST to API endpoint
  }

  getEvents(): GameEvent[] {
    return this.events;
  }

  getEventsForFloor(floorNumber: number): GameEvent[] {
    return this.events.filter(e => e.floorNumber === floorNumber);
  }

  getSessionStats() {
    const floorCompletes = this.events.filter(e => e.eventType === 'floor_complete');
    const floorSkips = this.events.filter(e => e.eventType === 'floor_skip');
    const floorFails = this.events.filter(e => e.eventType === 'floor_fail');
    const sessionStart = this.events.find(e => e.eventType === 'session_start');
    const totalTime = sessionStart ? Date.now() - sessionStart.timestamp : 0;

    return {
      floorsCompleted: floorCompletes.length,
      floorsSkipped: floorSkips.length,
      totalAttempts: floorFails.length + floorCompletes.length,
      totalTime,
    };
  }

  computePersistenceMetrics() {
    const floorCompletes = this.events.filter(e => e.eventType === 'floor_complete');
    const floorSkips = this.events.filter(e => e.eventType === 'floor_skip');
    const floorFails = this.events.filter(e => e.eventType === 'floor_fail');
    const choiceEvents = this.events.filter(e => e.eventType === 'choice_made');
    const idleEvents = this.events.filter(e => e.eventType === 'player_idle');

    // Retry count: average attempts per floor (excluding first-try completions)
    const floorAttemptMap = new Map<number, number>();
    for (const e of [...floorFails, ...floorCompletes]) {
      const current = floorAttemptMap.get(e.floorNumber) || 0;
      floorAttemptMap.set(e.floorNumber, Math.max(current, e.attemptNumber));
    }
    const multiAttemptFloors = Array.from(floorAttemptMap.values()).filter(a => a > 1);
    const retryCount = multiAttemptFloors.length > 0
      ? multiAttemptFloors.reduce((s, a) => s + a, 0) / multiAttemptFloors.length
      : 0;

    // Active vs idle ratio
    const totalIdleTime = idleEvents.reduce((s, e) => s + ((e.data.idleDuration as number) || 0), 0);
    const sessionStart = this.events.find(e => e.eventType === 'session_start');
    const totalTime = sessionStart ? Date.now() - sessionStart.timestamp : 1;
    const activeTime = Math.max(0, totalTime - totalIdleTime);
    const activeIdleRatio = activeTime / totalTime;

    // Strategy evolution index (simplified: compare consecutive attempt paths)
    const strategyScores: number[] = [];
    const floorNumbers = new Set(floorFails.map(e => e.floorNumber));
    for (const fn of floorNumbers) {
      const paths = floorFails
        .filter(e => e.floorNumber === fn && e.data.playerPath)
        .sort((a, b) => a.attemptNumber - b.attemptNumber)
        .map(e => e.data.playerPath as PlayerPath);

      for (let i = 1; i < paths.length; i++) {
        const prev = paths[i - 1];
        const curr = paths[i];
        if (prev.length > 0 && curr.length > 0) {
          const minLen = Math.min(prev.length, curr.length);
          let totalDist = 0;
          for (let j = 0; j < minLen; j++) {
            const dx = prev[j].x - curr[j].x;
            const dy = prev[j].y - curr[j].y;
            totalDist += Math.sqrt(dx * dx + dy * dy);
          }
          const avgDist = totalDist / minLen;
          strategyScores.push(Math.min(1, avgDist / 200));
        }
      }
    }
    const strategyEvolution = strategyScores.length > 0
      ? strategyScores.reduce((s, v) => s + v, 0) / strategyScores.length
      : 0;

    // Recovery speed
    const recoveries: number[] = [];
    const sortedEvents = [...this.events].sort((a, b) => a.timestamp - b.timestamp);
    for (let i = 0; i < sortedEvents.length - 1; i++) {
      if (sortedEvents[i].eventType === 'floor_fail') {
        for (let j = i + 1; j < sortedEvents.length; j++) {
          if (sortedEvents[j].eventType === 'player_action' &&
              sortedEvents[j].floorNumber === sortedEvents[i].floorNumber) {
            recoveries.push(sortedEvents[j].timestamp - sortedEvents[i].timestamp);
            break;
          }
        }
      }
    }
    const recoverySpeed = recoveries.length > 0
      ? recoveries.reduce((s, v) => s + v, 0) / recoveries.length
      : 0;

    // Voluntary difficulty
    const hardChoices = choiceEvents.filter(e => e.data.chosenPath === 'hard').length;
    const voluntaryDifficulty = choiceEvents.length > 0 ? hardChoices / choiceEvents.length : 0;

    // Completion persistence
    const completed = floorCompletes.length;
    const skipped = floorSkips.length;
    const completionPersistence = (completed + skipped) > 0 ? completed / (completed + skipped) : 1;

    return {
      retryCount: Math.round(retryCount * 10) / 10,
      activeIdleRatio: Math.round(activeIdleRatio * 100) / 100,
      strategyEvolution: Math.round(strategyEvolution * 100) / 100,
      recoverySpeed: Math.round(recoverySpeed),
      voluntaryDifficulty: Math.round(voluntaryDifficulty * 100) / 100,
      completionPersistence: Math.round(completionPersistence * 100) / 100,
    };
  }

  exportJSON(): void {
    const blob = new Blob([JSON.stringify(this.events, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tower-climber-${this.sessionId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  reset(): void {
    this.events = [];
    this.sessionId = this.generateId();
  }
}
