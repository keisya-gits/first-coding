# Implementation Plan: Interactive Website Mascot

## Overview

Build a self-contained interactive mascot using vanilla HTML, CSS, and JavaScript. The implementation proceeds in four stages: project scaffolding, CSS animations, JavaScript logic (Behavior Engine + Animator), and final wiring. Each stage produces working, testable code before moving to the next.

---

## Tasks

- [x] 1. Scaffold the project structure and HTML shell
  - Create `index.html` with the page structure: `#mascot` img element and `#speech-bubble` div
  - Create `css/style.css` (empty file with section comments as placeholders)
  - Create `js/mascot.js` (empty file with section comments as placeholders)
  - Create `images/` directory (add a placeholder `mascot.png` or note to drop image here)
  - Link `css/style.css` and `js/mascot.js` in `index.html`
  - Set `<html lang="en">`, `<meta charset="UTF-8">`, and `<meta name="viewport">`
  - _Requirements: 1.6, 9.3, 9.4_

- [x] 2. Implement base CSS styles and page layout
  - [x] 2.1 Add page reset and body styles
    - CSS reset (`box-sizing`, `margin`, `padding`)
    - `body { background: #FFFFFF; min-height: 100vh; overflow-x: hidden; }`
    - _Requirements: 1.6_

  - [x] 2.2 Add mascot base styles
    - `#mascot { position: fixed; bottom: 0; left: 0; height: 180px; width: auto; z-index: 9999; pointer-events: none; transform-origin: bottom center; will-change: transform; }`
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5_

  - [x] 2.3 Add speech bubble base styles
    - `#speech-bubble { position: fixed; bottom: 195px; ... opacity: 0; transition: opacity 0.3s ease; }`
    - Include white background, black border, border-radius ≥ 8px, fixed z-index above mascot
    - _Requirements: 5.3, 5.4_

- [x] 3. Implement CSS keyframe animations
  - [x] 3.1 Add walk-bob keyframe and `.walking` class
    - `@keyframes walk-bob` — subtle vertical oscillation (~6px) using `translateY`
    - Apply via `.walking` class with `animation: walk-bob 0.3s ease-in-out infinite`
    - Handle horizontal flip via CSS custom property `--face-dir` or companion `.facing-left` / `.facing-right` classes
    - _Requirements: 3.5_

  - [x] 3.2 Add jump-sequence keyframe and `.jumping` class
    - `@keyframes jump-sequence` — squash (0%), stretch (20%), apex translateY (50%), falling (80%), landing squash (90%), settle (100%)
    - Apply via `.jumping` class with `animation: jump-sequence 0.8s cubic-bezier(...) forwards`
    - _Requirements: 4.1, 4.2, 4.3, 4.4_

  - [x] 3.3 Add wave keyframe and `.waving` class
    - `@keyframes wave-hand` — rotate oscillation
    - Apply via `.waving` class with `animation: wave-hand 0.5s ease-in-out 2`
    - _Requirements: 5.1, 5.2_

- [x] 4. Implement the JavaScript constants and state
  - Define all constants at top of `js/mascot.js`:
    - `IMAGE_SRC`, `MASCOT_HEIGHT`, `Z_INDEX`, `MIN_DELAY`, `MAX_DELAY`, `WALK_SPEED`, `JUMP_DURATION`, `BUBBLE_VISIBLE_DURATION`
  - Define the `state` object: `{ x, busy, direction, rafId, bubbleTimer }`
  - Add inline comments explaining each constant and state field
  - _Requirements: 9.1, 9.2_

- [x] 5. Implement utility and position functions
  - [x] 5.1 Implement `randomInt(min, max)`, `getMascotWidth()`, `clamp(value, lo, hi)`, and `maxX()`
    - `randomInt` returns a random integer in [min, max] inclusive
    - `clamp` returns value pinned within [lo, hi]
    - `maxX` returns `window.innerWidth - getMascotWidth()`
    - _Requirements: 2.2, 7.1_

  - [ ]* 5.2 Write property test for `randomInt` (Property 2)
    - **Property 2: Next-action delay is always within the 5–10 second range**
    - For 100+ random calls to `randomInt(MIN_DELAY, MAX_DELAY)`, every result SHALL be in [5000, 10000]
    - **Validates: Requirements 2.2**

  - [ ]* 5.3 Write property test for `clamp` (Property 7)
    - **Property 7: Position clamp is always idempotent**
    - For any x, lo, hi: `clamp(clamp(x, lo, hi), lo, hi) === clamp(x, lo, hi)`
    - **Validates: Requirements 7.2, 7.3**

  - [x] 5.4 Implement `applyPosition()` and `clearClasses()`
    - `applyPosition` sets `mascot.style.transform = \`translateX(\${state.x}px)\``
    - `clearClasses` removes all action classes: `.walking`, `.jumping`, `.waving`, `.facing-left`, `.facing-right`
    - _Requirements: 8.3, 6.2_

  - [ ]* 5.5 Write property test for boundary range calculation (Property 6)
    - **Property 6: Boundary range calculation is always non-negative**
    - For any viewportWidth >= mascotWidth, `maxX()` SHALL be >= 0
    - **Validates: Requirements 7.1**

- [x] 6. Implement the Animator module
  - [x] 6.1 Implement `walkTo(direction, frames)`
    - Uses `requestAnimationFrame` loop; each frame moves `state.x` by `WALK_SPEED * direction`
    - Clamps `state.x` to `[0, maxX()]` on every frame; stops early if boundary hit
    - Applies `.walking` class and direction flip class each frame
    - Returns a Promise that resolves when done
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6_

  - [ ]* 6.2 Write property tests for walk direction (Properties 3 & 4)
    - **Property 3: Walk-left always decreases or preserves x position**
    - **Property 4: Walk-right always increases or preserves x position**
    - Mock `requestAnimationFrame` and run the walk logic against many starting positions
    - **Validates: Requirements 3.1, 3.2**

  - [ ]* 6.3 Write property test for viewport boundary invariant (Property 5)
    - **Property 5: Viewport boundary invariant holds for all actions**
    - For any starting x, mascot width, viewport width: after any action, `0 ≤ x ≤ (viewportWidth − mascotWidth)`
    - **Validates: Requirements 3.6, 7.1, 7.3**

  - [x] 6.4 Implement `playJump()`
    - Calls `clearClasses()`, adds `.jumping` class
    - Returns a Promise that resolves after `JUMP_DURATION` ms via `setTimeout`
    - Removes `.jumping` class on resolve
    - _Requirements: 4.1, 4.2, 4.3, 4.4_

  - [x] 6.5 Implement `showBubble(text)` and `playWave(text)`
    - `showBubble`: clears existing `bubbleTimer`, sets bubble text, positions bubble above mascot, adds `.visible` class, starts 2 s timer, removes `.visible` on timeout
    - `playWave`: calls `clearClasses()`, adds `.waving` class, calls `showBubble(text)`, returns Promise resolving when wave animation + bubble lifecycle complete
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6_

- [x] 7. Checkpoint — Animate manually and verify
  - Ensure all tests pass, ask the user if questions arise.
  - Verify mascot renders at bottom of viewport with correct height and z-index
  - Manually confirm walk-bob, jump, wave, and speech bubble CSS animations look correct in browser

- [x] 8. Implement the Behavior Engine
  - [x] 8.1 Implement `runAction()`
    - If `state.busy` is true, return early (no interrupt)
    - Set `state.busy = true`
    - Use `randomInt(0, 5)` to select one of the six `ACTIONS`
    - Dispatch to the appropriate Animator function
    - Set `state.busy = false` when Animator Promise resolves
    - _Requirements: 2.3, 2.4_

  - [ ]* 8.2 Write property test for action selector (Property 1)
    - **Property 1: Action selector always returns a valid action**
    - For 100+ random selections, every result SHALL be in the ACTIONS array
    - **Validates: Requirements 2.3**

  - [ ]* 8.3 Write property test for busy guard (Property 8)
    - **Property 8: Behavior Engine busy guard prevents re-entry**
    - Set `state.busy = true`, call `runAction()`, verify no new action starts
    - **Validates: Requirements 2.4**

  - [x] 8.4 Implement `scheduleNext()` and `init()`
    - `scheduleNext`: calls `setTimeout` with `randomInt(MIN_DELAY, MAX_DELAY)`, then calls `runAction()` followed by `scheduleNext()` recursively
    - `init`: sets `mascot.src = IMAGE_SRC`, sets `state.x = randomInt(0, maxX())`, calls `applyPosition()`, calls `scheduleNext()`
    - _Requirements: 2.1, 2.2_

- [x] 9. Implement viewport resize handler
  - Add `window.addEventListener('resize', ...)` that clamps `state.x` to new `maxX()` and calls `applyPosition()`
  - _Requirements: 7.2, 7.3_

- [x] 10. Wire everything together and final polish
  - [x] 10.1 Wire `DOMContentLoaded` to `init()`
    - `document.addEventListener('DOMContentLoaded', init)`
    - _Requirements: 2.1_

  - [x] 10.2 Add `onerror` handler on `#mascot` img
    - `mascot.onerror = () => console.warn('mascot.png not found — drop your image into images/')`
    - _Requirements: 9.1_

  - [x] 10.3 Review all inline comments for clarity and beginner-friendliness
    - Every major function block should have a plain-English comment explaining what it does
    - Verify `IMAGE_SRC` constant is at the very top with a comment: `// ← replace to swap your mascot image`
    - _Requirements: 9.1, 9.2_

- [ ] 11. Final checkpoint — Full feature validation
  - Ensure all tests pass, ask the user if questions arise.
  - Verify mascot stays within viewport when browser window is resized to narrow widths
  - Verify speech bubble appears above mascot with correct styling for both "Hi!" and "Bye!"
  - Verify jump animation completes and mascot returns to ground within 800 ms

---

## Notes

- Tasks marked with `*` are optional property-based tests — skip for a faster MVP, but they catch hard-to-spot edge cases
- The `clamp` utility is the core correctness guarantee — all boundary enforcement flows through it
- `requestAnimationFrame` is used only for walking; CSS keyframes handle jump and wave
- Replacing the mascot image only requires changing `IMAGE_SRC` on line 1 of `mascot.js`
- Property tests can be run using any lightweight JS test runner (e.g., Vitest or plain Node.js scripts)
