// The screenshot scenes behind ?shot=start|play|intense|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot that
// predicts where the ball will meet the paddle line, so the frame is what a short game really
// looks like and the same seed always gives the same frame. The end scene plays well first,
// then steers 300 px off the ball, as a distracted player would, until the last life is gone.
import { FIELD, PADDLE, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 36;
const INTENSE_SECONDS = 46;
const END_LIMIT_SECONDS = 600;
const END_GOOD_SECONDS = 15;
/** How far the end scene's pilot aims away from the ball, in pixels. */
const END_OFFSET = 300;
const SAMPLE = 1 / 30;

/** -1, 0 or 1: which way the paddle should move to meet the ball at the paddle line. */
function autopilot(state, offset) {
  let ball = null;
  for (const candidate of state.balls) {
    if (!candidate.active) continue;
    if (ball === null || candidate.y > ball.y) ball = candidate;
  }
  if (ball === null) return 0;
  let target = ball.x + (offset ?? 0);
  if (ball.vy > 0) {
    // Only predict the landing spot while the ball is falling toward the paddle; a rising
    // ball's landing spot is unknown until it bounces, so just track where it is now.
    const time = (PADDLE.y - ball.y) / ball.vy;
    target = ball.x + ball.vx * time + (offset ?? 0);
  }
  // Fold the prediction back inside the walls, as a bounce would.
  const span = FIELD.width;
  let folded = ((target % (span * 2)) + span * 2) % (span * 2);
  if (folded > span) folded = span * 2 - folded;
  target = folded;
  const centre = state.paddle.x + state.paddle.width / 2;
  if (target > centre + 10) return 1;
  if (target < centre - 10) return -1;
  return 0;
}

/**
 * Set `world` to the named scene (start, play, intense or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'intense' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, 0, null, true, false);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : name === 'intense' ? INTENSE_SECONDS : PLAY_SECONDS;
  let lastSplit = -10;
  for (let index = 0; index < limit / STEP; index += 1) {
    const elapsed = index * STEP;
    const offset = name === 'end' && elapsed > END_GOOD_SECONDS ? END_OFFSET : 0;
    if (name === 'intense' && elapsed > 40 && !world.state.serving && elapsed - lastSplit > 3) {
      // Split late, then stop soon after, so the frame catches the balls mid-chaos.
      const flying = world.state.balls.filter((b) => b.active).length;
      if (flying < 3) {
        world.multiball();
        lastSplit = elapsed;
      }
    }
    const dir = autopilot(world.state, offset);
    const launch = world.state.serving;
    if (world.step(STEP, dir, null, false, launch) & EVENT_OVER) break;
  }
  const over = world.state.lives === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
