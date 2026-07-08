// ─────────────────────────────────────────────
// CONSTANTS  — change IMAGE_SRC to swap mascot
// ─────────────────────────────────────────────

const IMAGE_SRC               = 'images/mascot.png'; // ← replace to swap your mascot image
const MASCOT_HEIGHT           = 180;                  // rendered height of the mascot in px
const Z_INDEX                 = 9999;                 // keeps mascot above all page content
const MIN_DELAY               = 5000;                 // minimum ms between actions (5 s)
const MAX_DELAY               = 10000;                // maximum ms between actions (10 s)
const WALK_SPEED              = 2;                    // px moved per requestAnimationFrame tick
const JUMP_DURATION           = 800;                  // ms the jump CSS animation takes to complete
const BUBBLE_VISIBLE_DURATION = 2000;                 // ms the speech bubble stays fully visible

// ─────────────────────────────────────────────
// STATE
// ─────────────────────────────────────────────

const state = {
  x:           0,     // current horizontal position of the mascot, in px from the left edge
  busy:        false, // true while an action is running — prevents interrupting mid-animation
  direction:   1,     // facing direction: 1 = right (default), -1 = left
  rafId:       null,  // handle returned by requestAnimationFrame; used to cancel the walk loop
  bubbleTimer: null,  // handle returned by setTimeout for the speech bubble hide timer
};

// ─────────────────────────────────────────────
// UTILS
// ─────────────────────────────────────────────

/**
 * Returns a random integer between min and max (inclusive).
 * Used to pick action delays and starting positions.
 * Example: randomInt(5000, 10000) → somewhere between 5000 and 10000.
 */
function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Returns the mascot element's rendered width in pixels.
 * getBoundingClientRect() gives the actual on-screen size after CSS is applied,
 * which is more reliable than reading the CSS width directly.
 */
function getMascotWidth() {
  return document.getElementById('mascot').getBoundingClientRect().width;
}

/**
 * Clamps a value so it stays within [lo, hi].
 * If value is below lo, returns lo.
 * If value is above hi, returns hi.
 * Otherwise returns value unchanged.
 * This is the core boundary-enforcement utility used throughout the Behavior Engine.
 */
function clamp(value, lo, hi) {
  return Math.min(Math.max(value, lo), hi);
}

/**
 * Returns the maximum allowed horizontal position for the mascot (in px).
 * Calculated as viewport width minus mascot width, so the mascot's right edge
 * never exceeds the right edge of the viewport.
 */
function maxX() {
  return window.innerWidth - getMascotWidth();
}

// ─────────────────────────────────────────────
// ANIMATOR
// ─────────────────────────────────────────────

/**
 * Reads state.x and applies it to the mascot element using CSS transform.
 * translateX() moves the mascot horizontally without triggering a layout
 * recalculation, keeping animations smooth on the compositor thread.
 * Call this any time state.x changes and you want the screen to update.
 */
function applyPosition() {
  document.getElementById('mascot').style.transform = `translateX(${state.x}px)`;
}

/**
 * Strips all animation and direction classes from the mascot element.
 * Call this before starting a new action so leftover classes from the
 * previous action don't interfere with the next animation.
 */
function clearClasses() {
  const mascot = document.getElementById('mascot');
  mascot.classList.remove('walking', 'jumping', 'waving', 'facing-left', 'facing-right');
}

/**
 * Walks the mascot in a given direction for up to `frames` animation frames.
 *
 * How the rAF loop works (beginner explanation):
 *   requestAnimationFrame(callback) tells the browser: "before you paint the
 *   next screen frame, run this callback." By scheduling itself again at the
 *   end of each callback we create a loop that runs ~60 times per second —
 *   perfectly in sync with the display. When we want to stop, we simply don't
 *   schedule another frame (or call cancelAnimationFrame to cancel a pending one).
 *
 * @param {number} direction  1 = walk right, -1 = walk left
 * @param {number} frames     Maximum number of rAF frames to walk for
 * @returns {Promise<void>}   Resolves when walking stops (wall hit or frames exhausted)
 */
function walkTo(direction, frames) {
  return new Promise((resolve) => {
    const mascot = document.getElementById('mascot');

    // Apply the walking bob animation so the mascot bounces while moving.
    mascot.classList.add('walking');

    // Flip the sprite to face the direction of travel.
    // facing-left mirrors the image; facing-right is the default (unflipped) orientation.
    if (direction === -1) {
      mascot.classList.remove('facing-right');
      mascot.classList.add('facing-left');
    } else {
      mascot.classList.remove('facing-left');
      mascot.classList.add('facing-right');
    }

    // `remainingFrames` counts down from `frames` to 0.
    // Each rAF callback decrements it by one.
    let remainingFrames = frames;

    // This inner function is the rAF callback — it runs once per browser frame.
    // It references itself so it can re-schedule for the next frame when needed.
    function step() {
      // --- Compute new position ---
      // Advance state.x by WALK_SPEED pixels in the chosen direction.
      const newX = state.x + WALK_SPEED * direction;

      // Clamp to [0, maxX()] so the mascot can never leave the viewport.
      // If the mascot has reached a wall, clamp() will pin it at the boundary.
      const clampedX = clamp(newX, 0, maxX());

      // Write back to shared state and push the change to the DOM immediately.
      state.x = clampedX;
      applyPosition();

      // --- Check stop conditions ---

      // Condition 1 — wall collision:
      //   If clamping changed the value, the mascot is pressed against a boundary
      //   and cannot move further in this direction. Stop early.
      const hitBoundary = clampedX !== newX;

      // Condition 2 — frame budget exhausted:
      //   Decrement the counter; if it hits zero the walk duration is complete.
      remainingFrames -= 1;
      const framesExhausted = remainingFrames <= 0;

      if (hitBoundary || framesExhausted) {
        // Cancel the pending rAF handle (safety — prevents a stale frame firing
        // if this loop is ever stopped from outside while a frame is queued).
        cancelAnimationFrame(state.rafId);
        state.rafId = null;

        // Strip animation classes so the mascot returns to its idle pose.
        clearClasses();

        // Resolve the Promise so the Behavior Engine knows walking is done.
        resolve();
      } else {
        // Neither stop condition met — schedule the next frame.
        // requestAnimationFrame returns a numeric handle; storing it on state
        // allows external code to cancel the loop if ever necessary.
        state.rafId = requestAnimationFrame(step);
      }
    }

    // Kick off the loop by scheduling the very first frame.
    state.rafId = requestAnimationFrame(step);
  });
}

/**
 * Plays the jump animation by toggling the `.jumping` CSS class.
 * The CSS keyframe (jump-sequence) does all the visual heavy lifting —
 * squash on takeoff, stretch at apex, landing squash, and settle back to normal.
 * This function just adds the class to trigger it, then removes it once done.
 *
 * Returns a Promise that resolves after JUMP_DURATION ms so the caller
 * can await it and know when the jump is fully complete.
 */
function playJump() {
  return new Promise(resolve => {
    clearClasses();
    const mascot = document.getElementById('mascot');
    // Adding `.jumping` kicks off the CSS keyframe animation defined in style.css.
    // We don't drive the animation from JS — CSS handles every frame.
    mascot.classList.add('jumping');
    setTimeout(() => {
      // Animation is done; clean up the class so the mascot returns to idle state.
      mascot.classList.remove('jumping');
      resolve();
    }, JUMP_DURATION);
  });
}

/**
 * Shows the speech bubble with the given text, fades it in, waits, then fades it out.
 *
 * How the opacity trick works:
 *   The bubble starts at opacity: 0 in CSS (invisible but still in the DOM).
 *   Adding the ".visible" class sets opacity: 1.
 *   Because the CSS rule "transition: opacity 0.3s ease" is always present on
 *   #speech-bubble, the browser automatically animates between the two opacity
 *   values — no JS animation needed. Removing ".visible" reverses the fade the
 *   same way.
 *
 * Why clearTimeout first?
 *   If the mascot waves again before the previous bubble has finished, there is
 *   already a pending timer stored in state.bubbleTimer that would try to hide
 *   the bubble. We cancel that old timer first so it cannot cut the new bubble
 *   short or fight with it. (Requirement 5.6 — re-trigger case.)
 */
function showBubble(text) {
  const bubble = document.getElementById('speech-bubble');

  // Cancel any existing hide-timer before starting a fresh bubble lifecycle.
  clearTimeout(state.bubbleTimer);

  // Put the new message text into the bubble element.
  bubble.textContent = text;

  // Align the bubble's left edge with the mascot's current horizontal position.
  bubble.style.left = state.x + 'px';

  // Adding ".visible" triggers the CSS opacity transition from 0 → 1 (fade in).
  // The 300 ms duration lives entirely in CSS — we just flip the class.
  bubble.classList.add('visible');

  // After BUBBLE_VISIBLE_DURATION ms, remove ".visible" so the CSS transition
  // runs in reverse: opacity 1 → 0 (fade out). Store the timer handle in state
  // so we can cancel it if a new wave fires before this one finishes.
  state.bubbleTimer = setTimeout(() => {
    bubble.classList.remove('visible');
  }, BUBBLE_VISIBLE_DURATION);
}

/**
 * Plays the wave animation and simultaneously shows a speech bubble.
 * Returns a Promise that resolves once the full wave + bubble lifecycle is done.
 *
 * Timeline:
 *      0 ms — wave starts (.waving class added; CSS runs wave-hand 0.5s × 2 = 1000 ms)
 *      0 ms — bubble appears (showBubble called at the same moment)
 *   1000 ms — wave animation finishes; bubble still fully visible
 *   3000 ms — bubble's BUBBLE_VISIBLE_DURATION (2000 ms) expires; fade-out begins
 *   3300 ms — 300 ms CSS fade-out completes; everything is done → Promise resolves
 *
 * The Behavior Engine awaits this Promise so it knows the action is complete
 * before scheduling the next one.
 */
function playWave(text) {
  // Clear leftover classes from any previous action, then kick off the wave.
  // ".waving" maps to the wave-hand CSS keyframe: 0.5 s × 2 iterations = 1000 ms.
  clearClasses();
  document.getElementById('mascot').classList.add('waving');

  // Show the speech bubble at the same moment the wave starts (Req 5.1, 5.2).
  showBubble(text);

  // Return a Promise so callers can await the complete wave + bubble lifecycle.
  return new Promise((resolve) => {
    // 1000 ms  — wave animation duration (0.5 s × 2 iterations)
    // 2000 ms  — BUBBLE_VISIBLE_DURATION (bubble stays fully opaque)
    //  300 ms  — CSS opacity fade-out transition
    // ─────────────────────────────────────────
    // 3300 ms total before everything is visually done
    setTimeout(resolve, 1000 + BUBBLE_VISIBLE_DURATION + 300);
  });
}

// ─────────────────────────────────────────────
// BEHAVIOR ENGINE
// ─────────────────────────────────────────────

/**
 * The six actions the mascot can perform.
 * randomInt(0, 5) picks a valid index into this array every action cycle.
 * Adding or removing actions here automatically affects the selector in runAction().
 */
const ACTIONS = ['walk-left', 'walk-right', 'stop', 'jump', 'wave-hi', 'wave-bye'];

/**
 * Picks a random action and executes it.
 *
 * Busy guard pattern (Req 2.4):
 *   state.busy acts as a mutex — a single boolean flag that prevents two actions
 *   from running at the same time. Before doing anything, we check the flag; if
 *   it is already true an action is still in progress and we return immediately
 *   without starting a new one. We set it to true at the start and back to false
 *   only after the awaited Animator Promise resolves, so the flag stays raised for
 *   the entire duration of the animation.
 *
 * Action dispatch (Req 2.3):
 *   randomInt(0, 5) selects a zero-based index into ACTIONS, guaranteeing every
 *   call picks exactly one of the six defined actions with equal probability.
 *   Each case delegates to the matching Animator function and awaits its Promise
 *   so state.busy stays true until the animation is fully complete.
 */
async function runAction() {
  // Busy guard — if an action is already running, do nothing and return early.
  // This prevents a new action from interrupting one that is still in progress.
  if (state.busy) return;

  // Lock the engine: no other action can start until we set this back to false.
  state.busy = true;

  // Pick a random index in [0, 5] and look up the corresponding action name.
  const action = ACTIONS[randomInt(0, 5)];

  // Dispatch to the appropriate Animator function based on the selected action.
  // Each branch awaits the Animator's Promise so we don't release the busy lock
  // until the animation (and any associated effects like the speech bubble) are done.
  if (action === 'walk-left') {
    // Walk left for a random number of frames between 60 and 180 (1–3 s at 60 fps).
    await walkTo(-1, randomInt(60, 180));
  } else if (action === 'walk-right') {
    // Walk right for the same random frame range.
    await walkTo(1, randomInt(60, 180));
  } else if (action === 'stop') {
    // Stop is instant — just strip all animation classes to return to idle pose.
    // No await needed because clearClasses() is synchronous and has no duration.
    clearClasses();
  } else if (action === 'jump') {
    // Play the squash-and-stretch jump sequence; resolves after JUMP_DURATION ms.
    await playJump();
  } else if (action === 'wave-hi') {
    // Wave and show "Hi!" bubble; resolves after wave + bubble fade-out complete.
    await playWave('Hi!');
  } else if (action === 'wave-bye') {
    // Wave and show "Bye!" bubble; resolves after wave + bubble fade-out complete.
    await playWave('Bye!');
  }

  // Unlock the engine — the action has fully completed and the next one may begin.
  state.busy = false;
}

/**
 * Schedules the next action after a random delay, then reschedules itself.
 *
 * How the recursive scheduling pattern works (beginner explanation):
 *   scheduleNext() doesn't call itself immediately — it sets a timer with
 *   setTimeout. When that timer fires (5–10 seconds later), it:
 *     1. Awaits runAction() so the action fully completes before continuing.
 *     2. Calls scheduleNext() again to queue the *next* timer.
 *   This creates a perpetual cycle without ever blocking the browser:
 *   each iteration ends before the next one begins. It is "recursive" in
 *   structure but not in call stack, because setTimeout defers execution
 *   until after the current call stack is empty — so there is no stack overflow.
 */
function scheduleNext() {
  // Pick a random delay between MIN_DELAY (5 s) and MAX_DELAY (10 s).
  const delay = randomInt(MIN_DELAY, MAX_DELAY);

  setTimeout(async () => {
    // Wait for the chosen action to fully complete before scheduling the next cycle.
    // This ensures actions never overlap and state.busy is always released first.
    await runAction();

    // Queue the next cycle — this is what keeps the behaviour loop running forever.
    scheduleNext();
  }, delay);
}

// ─────────────────────────────────────────────
// VIEWPORT RESIZE HANDLER
// ─────────────────────────────────────────────

// Why we clamp on resize:
//   When the user narrows the browser window, the right boundary (maxX()) shrinks.
//   If the mascot was near the right edge, its current state.x may now exceed the
//   new maxX(), which would push it off-screen. Clamping immediately snaps it back
//   to the nearest valid position, so the mascot always stays fully visible.
//
// Why no throttling is needed:
//   The handler only calls clamp() and applyPosition() — both are O(1) operations
//   with no DOM reads beyond a single getBoundingClientRect(). Even at rapid-fire
//   resize rates (dozens of events per second), the cost is negligible.
//
// Why maxX() is called inside the handler (not cached):
//   maxX() reads window.innerWidth at call time, so it always reflects the *current*
//   viewport size after the resize event fires — never a stale value.
window.addEventListener('resize', () => {
  state.x = clamp(state.x, 0, maxX());
  applyPosition();
});

// ─────────────────────────────────────────────
// INIT
// ─────────────────────────────────────────────

/**
 * Sets up the mascot and starts the autonomous behaviour engine.
 *
 * What init() does, step by step:
 *   1. Finds the #mascot <img> element in the DOM.
 *   2. Sets its src to IMAGE_SRC so the browser loads the mascot image.
 *      (Changing IMAGE_SRC at the top of this file is all it takes to swap the character.)
 *   3. Picks a random horizontal starting position so the mascot doesn't always
 *      appear in the same spot on every page load.
 *   4. Calls applyPosition() to push that starting x value into the DOM immediately.
 *   5. Calls scheduleNext() to kick off the action cycle.
 *      From this point the mascot runs itself — no further setup needed.
 */
function init() {
  const mascot = document.getElementById('mascot');

  // Point the image element at the mascot PNG defined in CONSTANTS at the top.
  mascot.src = IMAGE_SRC;

  // If the image file can't be found, print a friendly reminder in the browser console.
  // Open DevTools (F12) → Console tab to see this message.
  mascot.onerror = () => console.warn('mascot.png not found — drop your image into images/');

  // Start at a random position along the bottom of the viewport instead of
  // always appearing at the left edge (x = 0).
  state.x = randomInt(0, maxX());

  // Apply the chosen starting position to the DOM straight away.
  applyPosition();

  // Begin the behaviour loop — the mascot will now act autonomously every 5–10 s.
  scheduleNext();
}

// Run init() as soon as the browser has finished parsing and building the DOM.
// DOMContentLoaded fires before images and stylesheets finish loading, which is
// fine here because we only need the #mascot element to exist in the HTML tree.
document.addEventListener('DOMContentLoaded', init);
