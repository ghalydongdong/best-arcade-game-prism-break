// The game's rules and state, with no drawing and no browser in it: the paddle, the plasma
// balls, the prism wall, falling power-ups, particles, score, lives, combo and wave. step()
// advances one fixed step and returns what happened as bit flags, so the caller can react
// without the world knowing about screens or sound. Nothing here allocates after createWorld
// returns, except the short trail arrays the balls keep.
import { BALL, BRICK, COMBO, FIELD, HUD_H, LIVES, PADDLE, PARTICLES, POWER } from './config.js';

export const EVENT_BRICK = 1;
export const EVENT_LOST = 2;
export const EVENT_OVER = 4;
export const EVENT_WAVE = 8;
export const EVENT_POWER = 16;
export const EVENT_LIFE = 32;

const MAX_LIVES = 5;

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function createWorld(random) {
  const paddle = { x: 0, width: PADDLE.width, wideTimer: 0 };
  const balls = [];
  for (let i = 0; i < 3; i += 1) balls.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, trail: [] });
  const bricks = [];
  for (let i = 0; i < BRICK.cols * BRICK.rowPoints.length; i += 1) {
    bricks.push({ active: false, x: 0, y: 0, row: 0, hits: 0, maxHits: 1 });
  }
  const powers = [];
  for (let i = 0; i < 12; i += 1) powers.push({ active: false, x: 0, y: 0, kind: 'W' });
  const particles = [];
  for (let i = 0; i < PARTICLES; i += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, color: '#fff', size: 3 });
  }
  const floaters = [];
  for (let i = 0; i < 16; i += 1) floaters.push({ active: false, x: 0, y: 0, text: '', life: 0, color: '#fff' });

  const state = {
    paddle, balls, bricks, powers, particles, floaters,
    score: 0, lives: LIVES, wave: 1, combo: 0, comboTimer: 0,
    elapsed: 0, serving: true, serveTimer: 0, slowTimer: 0, shake: 0,
  };

  function freeBall() {
    for (const ball of balls) if (!ball.active) return ball;
    return null;
  }

  function ballSpeed() {
    const base = Math.min(BALL.maxSpeed, BALL.speed + BALL.speedPerWave * (state.wave - 1));
    return state.slowTimer > 0 ? base * 0.62 : base;
  }

  function serveBall() {
    const ball = freeBall();
    if (ball === null) return;
    ball.active = true;
    ball.trail.length = 0;
    ball.x = paddle.x + paddle.width / 2;
    ball.y = PADDLE.y - BALL.radius - 1;
    ball.vx = 0;
    ball.vy = 0;
    state.serving = true;
    state.serveTimer = BALL.serveSeconds;
  }

  function launchBall() {
    if (!state.serving) return;
    const speed = ballSpeed();
    const angle = (random() * 0.9 - 0.45); // a little off vertical, either way
    for (const ball of balls) {
      if (!ball.active) continue;
      ball.vx = Math.sin(angle) * speed;
      ball.vy = -Math.cos(angle) * speed;
    }
    state.serving = false;
  }

  /** Lay out the prism wall for `wave`: more rows, gaps and armoured prisms as waves rise. */
  function buildWave(wave) {
    const rows = Math.min(3 + wave, BRICK.rowPoints.length);
    let index = 0;
    for (let row = 0; row < BRICK.rowPoints.length; row += 1) {
      for (let col = 0; col < BRICK.cols; col += 1) {
        const brick = bricks[index];
        index += 1;
        const inRows = row < rows;
        // Higher waves punch holes in the wall; the pattern stays symmetric.
        const gap = inRows && wave >= 2 && ((row + col) % (wave + 3) === 0) && col > 0 && col < BRICK.cols - 1;
        brick.active = inRows && !gap;
        brick.x = BRICK.left + col * (BRICK.width + BRICK.gap);
        brick.y = BRICK.top + row * (BRICK.height + BRICK.gap);
        brick.row = row;
        brick.maxHits = wave >= BRICK.armourWave && row === 0 ? 2 : 1;
        brick.hits = 0;
      }
    }
  }

  function burst(x, y, color, count, speed) {
    let made = 0;
    for (const p of particles) {
      if (made >= count) break;
      if (p.active) continue;
      p.active = true;
      p.x = x;
      p.y = y;
      const a = random() * Math.PI * 2;
      const v = speed * (0.3 + random() * 0.7);
      p.vx = Math.cos(a) * v;
      p.vy = Math.sin(a) * v;
      p.maxLife = 0.4 + random() * 0.5;
      p.life = p.maxLife;
      p.color = color;
      p.size = 2 + random() * 4;
      made += 1;
    }
  }

  function floatText(x, y, text, color) {
    for (const f of floaters) {
      if (f.active) continue;
      f.active = true;
      f.x = x;
      f.y = y;
      f.text = text;
      f.life = 0.9;
      f.color = color;
      return;
    }
  }

  function dropPower(x, y) {
    const roll = random();
    if (roll > POWER.chance + POWER.lifeChance) return;
    for (const p of powers) {
      if (p.active) continue;
      p.active = true;
      p.x = x;
      p.y = y;
      p.kind = roll <= POWER.lifeChance ? 'L' : ['W', 'M', 'S'][Math.floor(random() * 3)];
      return;
    }
  }

  function applyPower(kind) {
    if (kind === 'W') {
      paddle.width = PADDLE.wideWidth;
      paddle.wideTimer = POWER.wideSeconds;
    } else if (kind === 'M') {
      const actives = balls.filter((b) => b.active);
      for (const ball of actives) {
        const extra = freeBall();
        if (extra === null) break;
        const speed = Math.hypot(ball.vx, ball.vy) || ballSpeed();
        const baseAngle = Math.atan2(ball.vy, ball.vx);
        const angle = baseAngle + (random() < 0.5 ? 0.5 : -0.5);
        extra.active = true;
        extra.trail.length = 0;
        extra.x = ball.x;
        extra.y = ball.y;
        extra.vx = Math.cos(angle) * speed;
        extra.vy = Math.sin(angle) * speed;
      }
      state.serving = false;
    } else if (kind === 'S') {
      state.slowTimer = POWER.slowSeconds;
    } else if (kind === 'L') {
      state.lives = Math.min(MAX_LIVES, state.lives + 1);
    }
  }

  function reset() {
    paddle.x = (FIELD.width - PADDLE.width) / 2;
    paddle.width = PADDLE.width;
    paddle.wideTimer = 0;
    for (const ball of balls) ball.active = false;
    for (const power of powers) power.active = false;
    for (const p of particles) p.active = false;
    for (const f of floaters) f.active = false;
    state.score = 0;
    state.lives = LIVES;
    state.wave = 1;
    state.combo = 0;
    state.comboTimer = 0;
    state.elapsed = 0;
    state.slowTimer = 0;
    state.shake = 0;
    buildWave(1);
    serveBall();
  }

  function paddleHit(ball) {
    const centre = paddle.x + paddle.width / 2;
    const offset = clamp((ball.x - centre) / (paddle.width / 2), -1, 1);
    const speed = ballSpeed();
    const angle = offset * 1.15; // up to ~66 degrees off vertical
    ball.vx = Math.sin(angle) * speed;
    ball.vy = -Math.cos(angle) * speed;
    ball.y = PADDLE.y - BALL.radius - 0.5;
    state.combo = 0;
    state.comboTimer = 0;
    burst(ball.x, PADDLE.y, '#37f6ff', 6, 160);
  }

  /**
   * One fixed step. `dir` is -1, 0 or 1 from the keys; `pointerX` is the mouse x in canvas CSS
   * pixels (null when the mouse never moved). With `harmless` set (the title screen's
   * backdrop) bricks bounce the ball but never break, and a lost ball is quietly re-served.
   * `launch` fires a served ball.
   */
  function step(dt, dir, pointerX, harmless, launch) {
    let events = 0;
    state.elapsed += dt;
    if (state.slowTimer > 0) state.slowTimer = Math.max(0, state.slowTimer - dt);
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 0;
    }
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 3);
    if (paddle.wideTimer > 0) {
      paddle.wideTimer -= dt;
      if (paddle.wideTimer <= 0) {
        paddle.width = PADDLE.width;
        paddle.x = clamp(paddle.x, 0, FIELD.width - paddle.width);
      }
    }

    // Paddle: the mouse steers straight to the pointer; the keys nudge it.
    if (pointerX !== null && pointerX !== undefined) {
      const target = clamp(pointerX - paddle.width / 2, 0, FIELD.width - paddle.width);
      const maxMove = PADDLE.speed * 1.6 * dt;
      paddle.x += clamp(target - paddle.x, -maxMove, maxMove);
    } else if (dir !== 0) {
      paddle.x = clamp(paddle.x + dir * PADDLE.speed * dt, 0, FIELD.width - paddle.width);
    }

    if (state.serving) {
      for (const ball of balls) {
        if (!ball.active) continue;
        ball.x = paddle.x + paddle.width / 2;
        ball.y = PADDLE.y - BALL.radius - 1;
      }
      state.serveTimer -= dt;
      if (launch || state.serveTimer <= 0) launchBall();
      return events;
    }

    const speed = ballSpeed();
    for (const ball of balls) {
      if (!ball.active) continue;
      const prevX = ball.x;
      const prevY = ball.y;
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      // Keep the speed honest when the wave or the slow timer changes it.
      const current = Math.hypot(ball.vx, ball.vy);
      if (current > 0.01) {
        ball.vx = (ball.vx / current) * speed;
        ball.vy = (ball.vy / current) * speed;
      }
      ball.trail.push(ball.x, ball.y);
      if (ball.trail.length > 20) ball.trail.splice(0, 2);

      // Walls.
      if (ball.x < BALL.radius) { ball.x = BALL.radius; ball.vx = Math.abs(ball.vx); }
      else if (ball.x > FIELD.width - BALL.radius) { ball.x = FIELD.width - BALL.radius; ball.vx = -Math.abs(ball.vx); }
      if (ball.y < HUD_H + BALL.radius) { ball.y = HUD_H + BALL.radius; ball.vy = Math.abs(ball.vy); }

      // Paddle.
      if (ball.vy > 0 && ball.y + BALL.radius >= PADDLE.y && ball.y - BALL.radius <= PADDLE.y + PADDLE.height
        && ball.x >= paddle.x - BALL.radius && ball.x <= paddle.x + paddle.width + BALL.radius) {
        paddleHit(ball);
        continue;
      }

      // Bricks: circle versus box, bounce off the side the ball came from.
      for (const brick of bricks) {
        if (!brick.active) continue;
        if (ball.x + BALL.radius < brick.x || ball.x - BALL.radius > brick.x + BRICK.width
          || ball.y + BALL.radius < brick.y || ball.y - BALL.radius > brick.y + BRICK.height) continue;
        const fromTop = prevY + BALL.radius <= brick.y;
        const fromBottom = prevY - BALL.radius >= brick.y + BRICK.height;
        const fromLeft = prevX + BALL.radius <= brick.x;
        const fromRight = prevX - BALL.radius >= brick.x + BRICK.width;
        if (fromTop) { ball.y = brick.y - BALL.radius; ball.vy = -Math.abs(ball.vy); }
        else if (fromBottom) { ball.y = brick.y + BRICK.height + BALL.radius; ball.vy = Math.abs(ball.vy); }
        else if (fromLeft) { ball.x = brick.x - BALL.radius; ball.vx = -Math.abs(ball.vx); }
        else if (fromRight) { ball.x = brick.x + BRICK.width + BALL.radius; ball.vx = Math.abs(ball.vx); }
        else ball.vy = -ball.vy;
        if (harmless) break;
        brick.hits += 1;
        if (brick.hits < brick.maxHits) {
          burst(ball.x, ball.y, '#e8ecff', 5, 140);
          break;
        }
        brick.active = false;
        state.combo = Math.min(COMBO.max, state.combo + 1);
        state.comboTimer = COMBO.windowSeconds;
        const points = BRICK.rowPoints[brick.row] * state.combo;
        state.score += points;
        events |= EVENT_BRICK;
        burst(brick.x + BRICK.width / 2, brick.y + BRICK.height / 2, ['#ff4d6d', '#ff8a3d', '#ffd23e', '#4ade80', '#37b6ff', '#a78bfa'][brick.row], 14, 260);
        floatText(brick.x + BRICK.width / 2, brick.y, `+${points}`, '#ffd23e');
        dropPower(brick.x + BRICK.width / 2, brick.y + BRICK.height);
        break;
      }

      // Lost below the floor.
      if (ball.y - BALL.radius > FIELD.height) {
        ball.active = false;
        ball.trail.length = 0;
      }
    }

    // Power-ups fall and are caught by the paddle.
    for (const power of powers) {
      if (!power.active) continue;
      power.y += POWER.fallSpeed * dt;
      if (power.y > FIELD.height) { power.active = false; continue; }
      if (power.y + POWER.size >= PADDLE.y && power.y <= PADDLE.y + PADDLE.height
        && power.x >= paddle.x && power.x <= paddle.x + paddle.width) {
        power.active = false;
        if (harmless) continue;
        const wasLife = power.kind === 'L';
        applyPower(power.kind);
        state.score += 25;
        events |= wasLife ? EVENT_LIFE : EVENT_POWER;
        floatText(power.x, PADDLE.y - 14, power.kind === 'W' ? 'WIDE!' : power.kind === 'M' ? 'MULTIBALL!' : power.kind === 'S' ? 'SLOW!' : '+1 LIFE!', '#37f6ff');
      }
    }

    // Particles and floating scores fade.
    for (const p of particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 300 * dt;
    }
    for (const f of floaters) {
      if (!f.active) continue;
      f.life -= dt;
      if (f.life <= 0) f.active = false;
      else f.y -= 34 * dt;
    }

    if (harmless) {
      if (!balls.some((b) => b.active)) serveBall();
      return events;
    }

    // A lost ball costs a life only when no ball is left.
    if (!balls.some((b) => b.active)) {
      state.lives -= 1;
      state.combo = 0;
      state.comboTimer = 0;
      state.shake = 0.35;
      events |= EVENT_LOST;
      if (state.lives <= 0) {
        events |= EVENT_OVER;
        return events;
      }
      serveBall();
    }

    // Wave cleared: the next wall rises, faster and meaner.
    if (!bricks.some((b) => b.active)) {
      state.wave += 1;
      buildWave(state.wave);
      for (const ball of balls) ball.active = false;
      serveBall();
      events |= EVENT_WAVE;
    }
    return events;
  }

  /** Split every live ball in two (the multiball power-up, also used by the intense shot). */
  function multiball() {
    applyPower('M');
  }

  reset();
  return { state, reset, step, serveBall, launchBall, multiball };
}
