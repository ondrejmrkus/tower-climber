# Tower Climber — Prototype Development Brief

## What this document is

A technical brief for building a playable browser prototype of "Tower Climber," a mini-game that measures persistence in children aged 8–14. This is intended to be handed to an AI coding agent (Claude Code) or used as a self-reference for development.

---

## Game overview

**Name:** Tower Climber (working title)
**Purpose:** Measure persistence — how a child responds to failure, whether they adapt their strategy, and how long they sustain effort under difficulty.
**Genre:** 2D vertical platformer with discrete floors
**Tech:** Browser-based, TypeScript, Phaser 3
**Target session:** 10–15 minutes per play session (~15–20 floors)
**Art style:** Minimalist geometric (simple shapes, clean colors, no sprite art needed)
**Controls:** Touch-first (mobile/tablet), with keyboard support for desktop

---

## Core game loop

1. Player starts at the bottom of a tower
2. Each floor is a short challenge (10–30 seconds to complete if successful)
3. Player attempts the floor — likely fails on harder floors
4. On failure: instant restart of that floor (no loading, no menu, <0.5s)
5. Player retries, ideally adjusting their approach
6. On success: move up to the next floor, brief celebration moment
7. Repeat until session ends (top of tower or time limit)

**The critical design principle:** Failure must feel like a natural part of the game, not a punishment. Restarts must be instant. The player should always feel like they're "one more try" away from succeeding.

---

## Floor types

Implement these floor types for the prototype. Each floor is a single screen (no scrolling within a floor).

### 1. Timing floors
Obstacles move in patterns (horizontal platforms, swinging hazards, rising/falling blocks). Player must time their jumps to get through. Difficulty scales by: speed of obstacles, number of obstacles, tighter timing windows.

### 2. Puzzle floors
The path up is blocked. Player must activate switches, move blocks, or step on pressure plates in the right order to open the way. Difficulty scales by: number of steps required, red herrings (switches that don't help).

### 3. Memory floors
Platforms flash briefly showing the safe path, then go dark/identical. Player must remember and follow the safe path. Difficulty scales by: number of platforms, display time, path complexity.

### 4. Choice floors
Two paths are visible: one clearly easier (wider platforms, slower obstacles), one clearly harder (narrow, fast, more obstacles). Both lead up. The harder path could have a small visual reward (a star, a gem — something collectible but not required). These floors are critical for measuring voluntary difficulty selection.

---

## Controls

### Touch (primary)
- **Tap left side of screen:** Move left
- **Tap right side of screen:** Move right
- **Tap upper portion / swipe up:** Jump
- **Two-finger tap or tap while in air:** Not needed for prototype (no double jump)

Keep touch zones large and forgiving. No virtual joystick — too fiddly for kids.

### Keyboard (secondary)
- **Arrow keys or A/D:** Move left/right
- **Space or Up arrow or W:** Jump
- **R:** Restart floor manually (optional — for when player is stuck but hasn't "died")

### General input rules
- Movement is responsive with slight acceleration (not ice-physics, not instant-stop)
- Jump height is fixed (no variable jump height in prototype — simplifies both controls and level design)
- Coyote time: 100ms grace period where player can still jump after walking off a platform edge
- Input buffering: If player presses jump just before landing, the jump executes on landing

---

## Player character

A simple geometric shape — a small square or circle with minimal "face" (two dots for eyes is enough). Should feel friendly and lightweight. Subtle squash-and-stretch on jump and landing for game feel.

**States:**
- Idle (slight bobbing animation)
- Running (tilt in movement direction)
- Jumping (stretch vertically)
- Landing (squash briefly)
- Death (quick "pop" or "dissolve" particle effect — not violent, not sad, just a brief poof)
- Respawn (fade in at floor start position)

---

## Visual design

### General
- Clean, flat colors on solid backgrounds
- Each "zone" of 5 floors has a distinct color palette (e.g. floors 1–5 are blue/white, 6–10 are green/yellow, 11–15 are orange/red, 16–20 are purple/pink)
- Platforms are simple rectangles with slightly rounded corners
- Hazards are visually distinct (red-tinted, slightly pulsing)
- Safe elements use the zone's accent color

### UI overlay (minimal)
- Current floor number (top-left): "Floor 12"
- Small attempt counter for current floor (top-right): subtle, not prominent — we track it for telemetry but don't want to make kids self-conscious about failing
- Skip button: Appears after a configurable number of failed attempts (default: 8). Gentle phrasing: "Skip for now?" — not "Give up?"
- No timer visible to the player (we track time internally but showing it adds pressure)

### Camera
- Camera is fixed per floor (no scrolling)
- Smooth transition animation between floors (camera slides up when player reaches the top of a floor)

---

## Adaptive difficulty system

The game adjusts difficulty based on player performance. This keeps every player in the persistence-relevant zone (failing often enough to measure persistence, succeeding enough to not rage-quit).

### Parameters that adjust
- **Obstacle speed:** How fast moving elements travel
- **Timing windows:** How precise jumps need to be
- **Platform size:** Wider = easier, narrower = harder
- **Gap distances:** How far the player needs to jump
- **Number of obstacles per floor:** More = harder

### Adjustment logic
Track rolling success rate over the last 5 floors:

```
if (successRate > 80%):     increase difficulty
if (successRate 40-80%):    maintain difficulty
if (successRate < 40%):     decrease difficulty slightly
if (attempts on current floor > 12): decrease difficulty for next floor
```

Difficulty adjustments should be subtle — the player should not notice the game getting easier. Never make a floor trivially easy; always maintain some challenge.

### Floor generation
For the prototype, floors can be hand-designed templates with parameterized difficulty (e.g. a timing floor template where obstacle speed and platform width are variables). This is simpler than full procedural generation and gives more control over the experience.

Create at least 3–4 templates per floor type (12–16 templates total). Each play session picks and parameterizes templates to create a sequence of ~20 floors.

---

## Telemetry system

This is the most important part of the prototype. Every player action must be logged.

### Event schema

All events follow this structure:

```typescript
interface GameEvent {
  sessionId: string;        // Unique per play session
  playerId: string;         // Anonymized player ID
  timestamp: number;        // Unix ms
  eventType: string;        // See event types below
  floorNumber: number;      // Current floor (1-based)
  floorType: string;        // "timing" | "puzzle" | "memory" | "choice"
  attemptNumber: number;    // Attempt # on this floor (1-based)
  difficultyLevel: number;  // Current difficulty parameter (0.0 - 1.0)
  data: Record<string, any>; // Event-specific payload
}
```

### Event types to capture

| Event | Trigger | Data payload |
|-------|---------|-------------|
| `session_start` | Game begins | `{ totalFloorsAvailable }` |
| `session_end` | Game ends (completed tower, quit, or time limit) | `{ floorsCompleted, floorsSkipped, totalAttempts, totalTime }` |
| `floor_start` | Player begins a floor | `{ floorTemplate }` |
| `floor_complete` | Player reaches the top of a floor | `{ timeSpent, attemptNumber }` |
| `floor_fail` | Player dies on a floor | `{ timeSpent, causeOfDeath, playerPath }` |
| `floor_skip` | Player uses the skip button | `{ attemptNumber, activeTimeSpent, idleTimeSpent }` |
| `floor_retry` | Player starts a new attempt on the same floor | `{ timeSinceLastFail, previousAttemptDuration }` |
| `player_action` | Any input from the player | `{ action: "jump" \| "move_left" \| "move_right", position: {x, y} }` |
| `player_idle` | No input for 3+ seconds | `{ idleDuration, floorNumber, attemptNumber }` |
| `difficulty_adjusted` | Adaptive system changes difficulty | `{ oldLevel, newLevel, reason }` |
| `choice_made` | Player picks a path on a choice floor | `{ chosenPath: "easy" \| "hard" }` |
| `skip_offered` | Skip button appears | `{ attemptNumber }` |
| `skip_declined` | Player continues instead of skipping | `{ attemptNumber }` |

### Player path tracking

For `floor_fail` events, capture the player's path as a simplified array of positions sampled every 200ms. This allows us to compare paths across attempts and compute the **strategy evolution index** — did the player try a different route or repeat the same one?

```typescript
type PlayerPath = Array<{ x: number; y: number; t: number }>;
```

### Storage

For the prototype, store events in-memory and provide:
1. A JSON export button (download telemetry as .json file)
2. Console logging of events in dev mode
3. A simple telemetry dashboard overlay (toggle with a keyboard shortcut, e.g. F9) showing:
   - Attempts on current floor
   - Rolling success rate
   - Current difficulty level
   - Session duration

In production, events will be sent to an API endpoint. The prototype should have a placeholder `sendEvent()` function that can later be swapped for a real HTTP call.

---

## Persistence metrics (computed from telemetry)

These are computed post-session from the raw events. The prototype should include a summary screen at the end of each session that computes and displays these (useful for playtesting and validation):

| Metric | Computation |
|--------|-------------|
| **Retry count** | Average attempts per floor (excluding floors completed on first try) |
| **Active vs. idle ratio** | Total active time / (active time + idle time). Idle = periods of 3+ seconds with no input |
| **Strategy evolution index** | For each floor with 2+ attempts: compute path similarity between consecutive attempts (e.g. average Euclidean distance between sampled positions). Low similarity = high strategy evolution. Normalize to 0–1 scale. |
| **Recovery speed** | Average time between `floor_fail` and the first `player_action` of the next attempt |
| **Voluntary difficulty** | Percentage of choice floors where the player picked the hard path |
| **Completion persistence** | Floors completed / (floors completed + floors skipped) |
| **Endurance curve** | Plot retry willingness over time — does it increase, decrease, or stay flat through the session? |

---

## Session flow

```
1. Title screen
   - "Tower Climber" title
   - Large "Play" button
   - No login (prototype uses a generated anonymous ID)

2. Brief intro (skippable)
   - 2-3 screens with minimal text:
     "Climb the tower!"
     "Each floor is a challenge."
     "Don't worry about falling — just try again!"
   - Touch/tap to advance, skip button visible

3. Gameplay (10-15 minutes)
   - 15-20 floors
   - Mix of floor types (suggested order for a session):
     Floors 1-3: Easy timing floors (tutorial/warmup)
     Floor 4: First choice floor
     Floors 5-7: Mix of timing and puzzle, difficulty ramping
     Floor 8: Choice floor
     Floors 9-12: Mix of all types, adaptive difficulty active
     Floor 13: Choice floor
     Floors 14-18: Harder mix, memory floors introduced
     Floor 19: Final choice floor
     Floor 20: "Boss floor" — a longer, multi-part challenge

4. End screen
   - "You made it to floor [X]!"
   - Stars/gems collected (from hard paths on choice floors)
   - "You tried [X] times and never gave up!" (positive framing)
   - [Dev mode] Telemetry summary with computed metrics
   - "Play again" button
```

---

## Technical requirements

### Framework
- **Phaser 3** (v3.80+) via CDN or npm
- **TypeScript** (strict mode)
- **Vite** for bundling and dev server

### Project structure
```
tower-climber/
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── src/
│   ├── main.ts              # Entry point, Phaser config
│   ├── scenes/
│   │   ├── BootScene.ts      # Asset loading
│   │   ├── TitleScene.ts     # Title screen
│   │   ├── IntroScene.ts     # Brief intro screens
│   │   ├── GameScene.ts      # Main gameplay
│   │   └── EndScene.ts       # Session summary
│   ├── floors/
│   │   ├── FloorManager.ts   # Floor generation and sequencing
│   │   ├── FloorBase.ts      # Base class for floor types
│   │   ├── TimingFloor.ts    # Timing floor templates
│   │   ├── PuzzleFloor.ts    # Puzzle floor templates
│   │   ├── MemoryFloor.ts    # Memory floor templates
│   │   └── ChoiceFloor.ts    # Choice floor templates
│   ├── entities/
│   │   ├── Player.ts         # Player character
│   │   └── Obstacle.ts       # Hazards and moving elements
│   ├── systems/
│   │   ├── DifficultyManager.ts  # Adaptive difficulty
│   │   ├── TelemetryManager.ts   # Event logging
│   │   └── InputManager.ts       # Touch + keyboard input
│   └── ui/
│       ├── HUD.ts            # In-game overlay
│       ├── SkipButton.ts     # Skip floor prompt
│       └── DevOverlay.ts     # Telemetry debug view
└── public/
    └── (no assets needed — everything is generated geometrically)
```

### Browser targets
- Modern browsers (Chrome, Safari, Firefox — latest 2 versions)
- iOS Safari (iPad is a primary target for school use)
- Screen sizes: 320px minimum width, responsive up to desktop

### Performance
- Target 60fps on iPad Air (2022+)
- No heavy physics — simple AABB collision detection is sufficient
- Minimize garbage collection (reuse objects where possible)

---

## What to build first (priority order)

1. **Player movement + single timing floor.** Get the character moving, jumping, dying, and restarting on one floor. This validates the core feel.
2. **Floor transition.** Player completes a floor and moves to the next. Camera slides up.
3. **3–4 timing floor templates** with parameterized difficulty. Enough variety for a short playtest.
4. **Telemetry logging.** Capture all events, console output + JSON export.
5. **Touch controls.** Make it work on mobile/tablet.
6. **Puzzle floors** (2–3 templates).
7. **Memory floors** (2–3 templates).
8. **Choice floors** with two paths.
9. **Adaptive difficulty system.**
10. **Skip button** with configurable threshold.
11. **Title screen, intro, and end screen.**
12. **Dev overlay** with telemetry dashboard.
13. **End-of-session metrics computation and display.**

---

## Out of scope for prototype

- Sound and music (add later)
- Persistent save/progress across sessions
- User accounts or authentication
- xAPI formatting (prototype uses raw JSON — xAPI mapping comes later)
- Backend/API integration
- Localization (prototype is in English, Czech localization comes later)
- Leaderboards or social features
- Narrative/story elements beyond the basic "climb the tower" framing
