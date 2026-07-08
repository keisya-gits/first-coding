# Requirements Document

## Introduction

This feature implements an interactive website mascot — a character that lives at the bottom of the browser window, autonomously walks, jumps, waves, and displays speech bubbles. The mascot is built with vanilla HTML, CSS, and JavaScript, targeting 60 FPS smooth animation with no external dependencies. It is designed to be beginner-friendly and easily customizable.

## Glossary

- **Mascot**: The interactive character element rendered using a transparent PNG image at the bottom of the browser viewport.
- **Speech Bubble**: A floating overlay element attached to the Mascot that displays a short text message with a fade-in/fade-out transition.
- **Action Cycle**: The recurring timer (5–10 seconds) that triggers the Mascot to randomly select and execute a behavior.
- **Viewport**: The visible area of the browser window.
- **Walk Animation**: The CSS keyframe animation applied to the Mascot during left or right movement, producing a bobbing/bouncing effect.
- **Jump Animation**: The CSS keyframe sequence that squashes, launches, stretches, and lands the Mascot.
- **Animator**: The JavaScript module responsible for applying CSS classes and transitions to produce animations.
- **Behavior Engine**: The JavaScript module responsible for randomly selecting actions and scheduling the next Action Cycle.

---

## Requirements

### Requirement 1 — Visual Presentation

**User Story:** As a visitor, I want the mascot to appear cleanly on a minimal white page, so that it does not visually compete with page content.

#### Acceptance Criteria

1. THE Mascot SHALL be rendered using the image file `images/mascot.png` with a transparent background.
2. THE Mascot SHALL have a rendered height of approximately 180px, with width scaled proportionally.
3. THE Mascot SHALL maintain a z-index high enough to always render above all other page content.
4. THE Mascot SHALL use `position: fixed` so that it remains anchored to the bottom of the Viewport at all times, including during scroll.
5. THE Mascot SHALL NOT intercept pointer events on the underlying page content when the user is not interacting with the Mascot itself.
6. THE page background SHALL be set to `#FFFFFF` with a minimalist layout containing no decorative elements.

---

### Requirement 2 — Autonomous Behavior Cycle

**User Story:** As a visitor, I want the mascot to feel alive by randomly performing different actions, so that the experience stays engaging.

#### Acceptance Criteria

1. WHEN the page finishes loading, THE Behavior Engine SHALL begin the Action Cycle immediately.
2. WHEN an action completes, THE Behavior Engine SHALL schedule the next action after a random delay between 5 seconds and 10 seconds (inclusive).
3. WHEN the Action Cycle fires, THE Behavior Engine SHALL randomly select exactly one of the following six actions: walk left, walk right, stop, jump, wave with "Hi!" bubble, wave with "Bye!" bubble.
4. WHILE an action is in progress, THE Behavior Engine SHALL NOT interrupt it with a new action until the current action completes.

---

### Requirement 3 — Walking Behavior

**User Story:** As a visitor, I want the mascot to walk smoothly left and right, so that its movement feels natural.

#### Acceptance Criteria

1. WHEN the walk-left action is selected, THE Mascot SHALL move horizontally to the left using a smooth CSS transition or `requestAnimationFrame` loop.
2. WHEN the walk-right action is selected, THE Mascot SHALL move horizontally to the right using a smooth CSS transition or `requestAnimationFrame` loop.
3. WHEN walking left, THE Animator SHALL flip the Mascot image horizontally so it faces the direction of travel.
4. WHEN walking right, THE Animator SHALL restore the Mascot image to its default (unflipped) horizontal orientation.
5. WHILE the Mascot is walking, THE Animator SHALL apply a bobbing foot animation using a CSS keyframe that produces a slight vertical oscillation.
6. IF the Mascot's next horizontal position would move any part of the Mascot outside the Viewport boundary, THEN THE Behavior Engine SHALL stop the walk and treat the boundary as a wall.

---

### Requirement 4 — Jump Animation

**User Story:** As a visitor, I want the mascot to jump with a satisfying squash-and-stretch effect, so that the animation feels physically believable.

#### Acceptance Criteria

1. WHEN the jump action is selected, THE Animator SHALL apply a squash transform (scale down vertically, scale up horizontally) before the Mascot leaves the ground.
2. WHEN the Mascot is airborne, THE Animator SHALL apply a stretch transform (scale up vertically, scale down horizontally).
3. WHEN the Mascot lands, THE Animator SHALL apply a landing squash and then restore the Mascot to its normal scale via a smooth easing transition.
4. THE jump animation sequence SHALL complete within 800 milliseconds and return the Mascot to its original vertical position.

---

### Requirement 5 — Wave and Speech Bubble

**User Story:** As a visitor, I want the mascot to wave and say something, so that it feels interactive and welcoming.

#### Acceptance Criteria

1. WHEN the wave-with-"Hi!" action is selected, THE Animator SHALL play a wave CSS keyframe animation on the Mascot and simultaneously display a Speech Bubble containing the text "Hi!".
2. WHEN the wave-with-"Bye!" action is selected, THE Animator SHALL play a wave CSS keyframe animation on the Mascot and simultaneously display a Speech Bubble containing the text "Bye!".
3. WHEN a Speech Bubble is displayed, THE Speech Bubble SHALL fade in using a CSS opacity transition over 300 milliseconds.
4. WHILE a Speech Bubble is visible, THE Speech Bubble SHALL display white background, a black outline border, and rounded corners of at least 8px radius.
5. WHEN a Speech Bubble has been visible for 2 seconds, THE Speech Bubble SHALL fade out using a CSS opacity transition over 300 milliseconds and then be removed from the display.
6. IF a second wave action is triggered before an existing Speech Bubble has finished fading out, THEN THE Speech Bubble SHALL be replaced immediately with the new message.

---

### Requirement 6 — Stop Behavior

**User Story:** As a visitor, I want the mascot to sometimes pause and stand still, so that its activity feels natural rather than constant.

#### Acceptance Criteria

1. WHEN the stop action is selected, THE Mascot SHALL cease all horizontal movement immediately.
2. WHEN the stop action is active, THE Animator SHALL remove any active walk, wave, or jump CSS animation classes from the Mascot, restoring it to its idle pose.

---

### Requirement 7 — Viewport Boundary Enforcement

**User Story:** As a visitor, I want the mascot to always remain fully visible on screen, so that it never disappears off the edge.

#### Acceptance Criteria

1. THE Behavior Engine SHALL calculate the Mascot's allowable horizontal range as `[0, Viewport width − Mascot width]` at all times.
2. WHEN the Viewport is resized, THE Behavior Engine SHALL recalculate the allowable horizontal range and clamp the Mascot's current position within it immediately.
3. THE Mascot's horizontal position SHALL always remain within the calculated allowable range during all actions.

---

### Requirement 8 — Performance and Smoothness

**User Story:** As a visitor, I want all animations to run smoothly, so that the mascot does not feel janky or slow.

#### Acceptance Criteria

1. THE Animator SHALL produce all movement and transformation animations targeting 60 frames per second using CSS transitions, CSS keyframes, or `requestAnimationFrame`.
2. THE Animator SHALL use CSS `transform` and `opacity` properties exclusively for animated visual changes, avoiding layout-triggering properties such as `top`, `left`, `width`, or `height` during animations.
3. THE Mascot's base position updates (repositioning during walks) SHALL use `transform: translateX()` rather than direct `left` property manipulation after initial placement.

---

### Requirement 9 — Code Quality and Maintainability

**User Story:** As a developer, I want the code to be clean and well-commented, so that I can easily understand and customize it.

#### Acceptance Criteria

1. THE JavaScript source SHALL include inline comments explaining the purpose of each major function and animation state.
2. THE image source path for the Mascot SHALL be defined in a single, clearly labeled constant at the top of `mascot.js` so that replacing the image requires changing only one line.
3. THE project SHALL be organized into the directory structure: `index.html`, `css/style.css`, `js/mascot.js`, and `images/mascot.png`.
4. THE codebase SHALL use no external libraries or frameworks — only vanilla HTML, CSS, and JavaScript.
