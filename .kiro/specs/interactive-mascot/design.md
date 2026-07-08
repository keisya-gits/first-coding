# Design Document — Interactive Website Mascot

## Overview

The interactive mascot is a self-contained vanilla JavaScript/CSS/HTML feature. A transparent PNG character is fixed to the bottom of the browser viewport and autonomously performs one of six behaviors every 5–10 seconds: walk left, walk right, stop, jump, wave + "Hi!", wave + "Bye!". All animations run via CSS keyframes and `requestAnimationFrame`, targeting 60 FPS. The implementation is split into three clearly separated concerns: **HTML structure** (`index.html`), **visual styles and keyframe animations** (`css/style.css`), and **behavior/animation logic** (`js/mascot.js`).

---

## Architecture

```
index.html          — Page shell, imports CSS and JS, hosts #mascot and #speech-bubble elements
css/style.css       — All visual rules, keyframe animations (walk-bob, jump, wave)
js/mascot.js        — Behavior Engine + Animator modules
  ├── Constants     — IMAGE_SRC, HEIGHT, Z_INDEX, timing values
  ├── State         — current x position, current action, busy flag
  ├── Behavior Engine — action selector, cycle scheduler
  └── Animator      — applies CSS classes + transforms, drives rAF walk loop
```

### Module Responsibilities

| Module | Responsibility |
|---|---|
| Behavior Engine | Randomly selects the next action, enforces the 5–10 s delay, guards against mid-action interrupts |
| Animator | Applies/removes CSS classes on the mascot element, drives the `requestAnimationFrame` walk loop, manages speech bubble lifecycle |
| State | Single plain object holding `x`, `action`, `busy`, `direction`, `viewportWidth`, `mascotWidth` |

---

## Component Design

### HTML Structure

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Interactive Mascot</title>
  <link rel="stylesheet" href="css/style.css">
</head>
<body>
  <!-- Mascot character -->
  <img id="mascot" src="images/mascot.png" alt="mascot" />

  <!-- Speech bubble (hidden by default) -->
  <div id="speech-bubble" aria-live="polite"></div>

  <script src="js/mascot.js"></script>
</body>
</html>
```

### CSS Architecture (`css/style.css`)

```css
/* --- Page Reset --- */
*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

body {
  background: #FFFFFF;
  min-height: 100vh;
  overflow-x: hidden;
}

/* --- Mascot Base --- */
#mascot {
  position: fixed;
  bottom: 0;
  left: 0;                        /* JS overrides via transform */
  height: 180px;
  width: auto;
  z-index: 9999;
  pointer-events: none;           /* never blocks page interaction */
  transform-origin: bottom center;
  will-change: transform;
  transition: transform 0.05s linear; /* position updates */
}

/* --- Direction flip --- */
#mascot.facing-left  { transform: scaleX(-1); }
#mascot.facing-right { transform: scaleX(1);  }

/* --- Walk bob --- */
#mascot.walking {
  animation: walk-bob 0.3s ease-in-out infinite;
}

@keyframes walk-bob {
  0%, 100% { transform: translateY(0)   scaleX(var(--face-dir, 1)); }
  50%       { transform: translateY(-6px) scaleX(var(--face-dir, 1)); }
}

/* --- Jump sequence (applied via JS class swap) --- */
@keyframes jump-sequence {
  0%   { transform: scaleX(1.2)  scaleY(0.8); }   /* squash */
  20%  { transform: scaleX(0.85) scaleY(1.2); }   /* stretch up */
  50%  { transform: translateY(-60px) scaleX(0.9) scaleY(1.15); } /* apex */
  80%  { transform: translateY(-10px) scaleX(0.95) scaleY(1.05); } /* falling */
  90%  { transform: scaleX(1.1)  scaleY(0.85); }  /* landing squash */
  100% { transform: scaleX(1)    scaleY(1);    }  /* settle */
}

#mascot.jumping {
  animation: jump-sequence 0.8s cubic-bezier(0.25, 0.46, 0.45, 0.94) forwards;
}

/* --- Wave --- */
@keyframes wave-hand {
  0%, 100% { transform: rotate(0deg);   }
  25%       { transform: rotate(20deg);  }
  75%       { transform: rotate(-10deg); }
}

#mascot.waving {
  animation: wave-hand 0.5s ease-in-out 2;
}

/* --- Speech Bubble --- */
#speech-bubble {
  position: fixed;
  bottom: 195px;  /* sits just above mascot */
  left: 0;
  background: #FFFFFF;
  border: 2px solid #000000;
  border-radius: 12px;
  padding: 6px 12px;
  font-family: sans-serif;
  font-size: 14px;
  white-space: nowrap;
  z-index: 10000;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.3s ease;
}

#speech-bubble.visible { opacity: 1; }
```

### JavaScript Architecture (`js/mascot.js`)

The file is organized into clear sections with comments. Pseudocode is shown here; actual implementation uses this exact structure.

```javascript
// ─────────────────────────────────────────────
// CONSTANTS  — change IMAGE_SRC to swap mascot
// ─────────────────────────────────────────────
const IMAGE_SRC    = 'images/mascot.png';  // ← replace to swap image
const MASCOT_HEIGHT = 180;                 // px
const Z_INDEX       = 9999;
const MIN_DELAY     = 5000;               // ms between actions
const MAX_DELAY     = 10000;              // ms between actions
const WALK_SPEED    = 2;                  // px per rAF frame
const JUMP_DURATION = 800;               // ms
const BUBBLE_VISIBLE_DURATION = 2000;    // ms

// ─────────────────────────────────────────────
// STATE
// ─────────────────────────────────────────────
const state = {
  x:            0,        // current left position (px)
  busy:         false,    // true while an action is running
  direction:    1,        // 1 = right, -1 = left
  rafId:        null,     // current requestAnimationFrame handle
  bubbleTimer:  null,     // speech bubble timeout handle
};

// ─────────────────────────────────────────────
// UTILS
// ─────────────────────────────────────────────

/**
 * Returns a random integer between min and max (inclusive).
 */
function randomInt(min, max) { ... }

/**
 * Returns the mascot element's rendered width in px.
 */
function getMascotWidth() { ... }

/**
 * Clamps value within [lo, hi].
 */
function clamp(value, lo, hi) { ... }

/**
 * Returns the maximum allowed x position (right boundary).
 */
function maxX() {
  return window.innerWidth - getMascotWidth();
}

// ─────────────────────────────────────────────
// ANIMATOR
// ─────────────────────────────────────────────

/**
 * Applies current state.x to the mascot element via CSS transform.
 * Uses translateX so the browser can optimize on the compositor thread.
 */
function applyPosition() { ... }

/**
 * Removes all action CSS classes from mascot.
 */
function clearClasses() { ... }

/**
 * Starts the rAF-driven walk loop in the given direction.
 * Resolves when the mascot hits a wall or walkFrames is exhausted.
 */
function walkTo(direction, frames) { ... }

/**
 * Plays the jump CSS animation and resolves after JUMP_DURATION ms.
 */
function playJump() { ... }

/**
 * Plays wave animation and shows a speech bubble with the given text.
 * Resolves after bubble fade-out completes.
 */
function playWave(text) { ... }

/**
 * Shows the speech bubble with text, fades in, waits, fades out.
 */
function showBubble(text) { ... }

// ─────────────────────────────────────────────
// BEHAVIOR ENGINE
// ─────────────────────────────────────────────

/** The six possible actions. */
const ACTIONS = ['walk-left', 'walk-right', 'stop', 'jump', 'wave-hi', 'wave-bye'];

/**
 * Randomly picks one of the six actions and executes it.
 * Guards against re-entry with state.busy.
 */
async function runAction() { ... }

/**
 * Schedules the next action after a random 5–10 s delay.
 */
function scheduleNext() {
  const delay = randomInt(MIN_DELAY, MAX_DELAY);
  setTimeout(async () => {
    await runAction();
    scheduleNext();
  }, delay);
}

// ─────────────────────────────────────────────
// VIEWPORT RESIZE HANDLER
// ─────────────────────────────────────────────

/**
 * On resize, clamps mascot x to the new valid range.
 */
window.addEventListener('resize', () => {
  state.x = clamp(state.x, 0, maxX());
  applyPosition();
});

// ─────────────────────────────────────────────
// INIT
// ─────────────────────────────────────────────

/**
 * Sets mascot image, starts the behavior engine when DOM is ready.
 */
function init() {
  const mascot = document.getElementById('mascot');
  mascot.src = IMAGE_SRC;
  state.x = randomInt(0, maxX());
  applyPosition();
  scheduleNext();
}

document.addEventListener('DOMContentLoaded', init);
```

---

## Data Models

### State Object

```javascript
{
  x:            number,   // horizontal position, px from left edge of viewport
  busy:         boolean,  // true while an action animation is in progress
  direction:    number,   // 1 (right) | -1 (left), used for CSS flip
  rafId:        number|null,  // handle for active requestAnimationFrame loop
  bubbleTimer:  number|null,  // handle for speech bubble visibility timeout
}
```

### Action Enum

```
'walk-left' | 'walk-right' | 'stop' | 'jump' | 'wave-hi' | 'wave-bye'
```

---

## Interfaces

### Behavior Engine → Animator Interface

| Function | Signature | Description |
|---|---|---|
| `walkTo` | `(direction: -1\|1, frames: number) → Promise<void>` | Walks the mascot in direction for up to `frames` rAF frames |
| `playJump` | `() → Promise<void>` | Runs jump animation, resolves after 800 ms |
| `playWave` | `(text: string) → Promise<void>` | Runs wave + shows bubble, resolves after bubble fades |
| `clearClasses` | `() → void` | Idles the mascot (removes all animation classes) |

---

## Error Handling

| Scenario | Handling |
|---|---|
| `images/mascot.png` not found | The `<img>` element renders broken; no JS crash. Console warns on `onerror`. |
| `window.innerWidth` is 0 | `maxX()` returns 0; `clamp` pins mascot at x=0. |
| Multiple rapid resize events | Throttle is not needed — `clamp + applyPosition` is O(1) and safe. |
| Action called while busy | `state.busy` guard silently skips the new action. |
| Speech bubble timer still running when new wave fires | `clearTimeout(state.bubbleTimer)` called before starting new bubble. |

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Action selector always returns a valid action

For any call to the action selection function, the returned value SHALL be one of the six defined actions (`walk-left`, `walk-right`, `stop`, `jump`, `wave-hi`, `wave-bye`) and SHALL never be `undefined`, `null`, or any other value.

**Validates: Requirements 2.3**

### Property 2: Next-action delay is always within the 5–10 second range

For any call to the delay generator, the returned value SHALL be an integer in the range [5000, 10000] (milliseconds, inclusive).

**Validates: Requirements 2.2**

### Property 3: Walk-left always decreases or preserves x position

For any starting x position within the valid range, after a walk-left action completes, the mascot's x position SHALL be less than or equal to the starting x position.

**Validates: Requirements 3.1**

### Property 4: Walk-right always increases or preserves x position

For any starting x position within the valid range, after a walk-right action completes, the mascot's x position SHALL be greater than or equal to the starting x position.

**Validates: Requirements 3.2**

### Property 5: Viewport boundary invariant holds for all actions

For any mascot width, any viewport width, and any action executed, the mascot's x position SHALL always satisfy `0 ≤ x ≤ (viewportWidth − mascotWidth)`.

**Validates: Requirements 3.6, 7.1, 7.3**

### Property 6: Boundary range calculation is always non-negative

For any viewport width greater than or equal to the mascot width, the computed `maxX()` value SHALL be greater than or equal to zero.

**Validates: Requirements 7.1**

### Property 7: Position clamp is always idempotent

For any x value and any valid range [lo, hi], applying `clamp(clamp(x, lo, hi), lo, hi)` SHALL produce the same result as `clamp(x, lo, hi)`.

**Validates: Requirements 7.2, 7.3**

### Property 8: Behavior Engine busy guard prevents re-entry

For any sequence of action invocations where `state.busy` is `true`, no new action SHALL begin until the current action sets `state.busy` to `false`.

**Validates: Requirements 2.4**
