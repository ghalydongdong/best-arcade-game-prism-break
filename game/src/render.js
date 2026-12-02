// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Neon glow, a starfield, prism bricks with a glassy highlight, ball trails and
// particles — canvas shapes and text only, no images. Text that holds a number is rebuilt
// only when the number changes, so a frame allocates nothing.
import { BALL, BRICK, FIELD, FONT, HUD_H, LIVES, PADDLE, PALETTE, POWER } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 640, top: 150, line: 36, bottom: 76 };
const LIFE_W = 26;
const LIFE_GAP = 8;

/** Deterministic starfield, drawn from a fixed table so it never flickers between frames. */
const STARS = [];
{
  let s = 1234567;
  const next = () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
  for (let i = 0; i < 90; i += 1) {
    STARS.push({ x: next() * FIELD.width, y: HUD_H + next() * (FIELD.height - HUD_H), r: 0.6 + next() * 1.6, a: 0.25 + next() * 0.55 });
  }
}

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const waveLabel = cachedLabel('WAVE ');
  const finalLabel = cachedLabel('FINAL SCORE ');
  const bestLabel = cachedLabel('BEST ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${size}|${weight ?? ''}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ?? 400} ${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function drawBackdrop() {
    const grad = context.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, PALETTE.deep);
    grad.addColorStop(1, PALETTE.backdrop);
    context.fillStyle = grad;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const star of STARS) {
      context.globalAlpha = star.a;
      context.fillStyle = '#cdd6ff';
      context.fillRect(star.x, star.y, star.r, star.r);
    }
    context.globalAlpha = 1;
    // Faint playfield grid.
    context.strokeStyle = PALETTE.grid;
    context.lineWidth = 1;
    context.beginPath();
    for (let x = 80; x < FIELD.width; x += 80) {
      context.moveTo(x, HUD_H);
      context.lineTo(x, FIELD.height);
    }
    for (let y = HUD_H + 64; y < FIELD.height; y += 64) {
      context.moveTo(0, y);
      context.lineTo(FIELD.width, y);
    }
    context.stroke();
    // HUD divider glow.
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(0, HUD_H - 2, FIELD.width, 2);
  }

  function drawBricks(state) {
    for (const brick of state.bricks) {
      if (!brick.active) continue;
      const color = PALETTE.rows[brick.row];
      context.save();
      context.shadowColor = color;
      context.shadowBlur = 14;
      context.fillStyle = color;
      context.fillRect(brick.x, brick.y, BRICK.width, BRICK.height);
      context.restore();
      // Glassy top highlight; armoured prisms get a pale core.
      context.fillStyle = 'rgba(255,255,255,0.35)';
      context.fillRect(brick.x + 3, brick.y + 3, BRICK.width - 6, 7);
      if (brick.maxHits > 1) {
        context.fillStyle = brick.hits > 0 ? 'rgba(232,236,255,0.45)' : PALETTE.armour;
        context.fillRect(brick.x + BRICK.width / 2 - 14, brick.y + 9, 28, BRICK.height - 18);
      }
    }
  }

  function drawPowers(state) {
    for (const power of state.powers) {
      if (!power.active) continue;
      const colors = { W: '#37f6ff', M: '#ff4d8d', S: '#4ade80', L: '#ffd23e' };
      const color = colors[power.kind] ?? '#fff';
      context.save();
      context.shadowColor = color;
      context.shadowBlur = 12;
      context.fillStyle = 'rgba(10,8,28,0.9)';
      context.beginPath();
      context.arc(power.x, power.y, POWER.size / 2, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = color;
      context.lineWidth = 2;
      context.stroke();
      context.restore();
      context.textBaseline = 'middle';
      text(power.kind === 'L' ? '+' : power.kind, power.x, power.y + 1, 17, color, 'center', 700);
    }
  }

  function drawBalls(state) {
    for (const ball of state.balls) {
      if (!ball.active) continue;
      // Trail: fading ghosts of where the ball has been.
      for (let i = 0; i < ball.trail.length; i += 2) {
        const age = i / ball.trail.length;
        context.globalAlpha = age * 0.35;
        context.fillStyle = PALETTE.ballCore;
        context.beginPath();
        context.arc(ball.trail[i], ball.trail[i + 1], BALL.radius * (0.4 + age * 0.5), 0, Math.PI * 2);
        context.fill();
      }
      context.globalAlpha = 1;
      context.save();
      context.shadowColor = PALETTE.ballCore;
      context.shadowBlur = 22;
      context.fillStyle = PALETTE.ball;
      context.beginPath();
      context.arc(ball.x, ball.y, BALL.radius, 0, Math.PI * 2);
      context.fill();
      context.restore();
      context.fillStyle = PALETTE.ballCore;
      context.beginPath();
      context.arc(ball.x, ball.y, BALL.radius * 0.55, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawPaddle(state) {
    const paddle = state.paddle;
    context.save();
    context.shadowColor = PALETTE.paddle;
    context.shadowBlur = 18;
    const grad = context.createLinearGradient(paddle.x, 0, paddle.x + paddle.width, 0);
    grad.addColorStop(0, '#1e9fb8');
    grad.addColorStop(0.5, PALETTE.paddle);
    grad.addColorStop(1, '#1e9fb8');
    context.fillStyle = grad;
    context.beginPath();
    context.roundRect(paddle.x, PADDLE.y, paddle.width, PADDLE.height, 9);
    context.fill();
    context.restore();
    context.fillStyle = PALETTE.paddleEdge;
    context.fillRect(paddle.x + 6, PADDLE.y + 3, paddle.width - 12, 3);
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      if (!p.active) continue;
      context.globalAlpha = Math.max(0, p.life / p.maxLife);
      context.fillStyle = p.color;
      context.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    context.globalAlpha = 1;
  }

  function drawFloaters(state) {
    context.textBaseline = 'middle';
    for (const f of state.floaters) {
      if (!f.active) continue;
      context.globalAlpha = Math.min(1, f.life / 0.4);
      text(f.text, f.x, f.y, 20, f.color, 'center', 700);
    }
    context.globalAlpha = 1;
  }

  function drawHud(state) {
    context.textBaseline = 'top';
    text(scoreLabel(state.score), 28, 18, 30, PALETTE.text, 'left', 700);
    if (state.combo > 1) {
      text(`COMBO x${state.combo}`, 28, 50, 17, PALETTE.gold, 'left', 700);
    }
    text(waveLabel(state.wave), FIELD.width / 2, 18, 30, PALETTE.text, 'center', 700);
    // Lives: little hearts in the top-right corner.
    const totalW = LIVES * LIFE_W + (LIVES - 1) * LIFE_GAP;
    const firstX = FIELD.width - 28 - totalW;
    text('LIVES', firstX - 14, 22, 20, PALETTE.muted, 'right', 600);
    for (let life = 0; life < LIVES; life += 1) {
      const cx = firstX + life * (LIFE_W + LIFE_GAP) + LIFE_W / 2;
      const cy = 34;
      context.fillStyle = life < state.lives ? PALETTE.life : '#2a2447';
      context.save();
      context.shadowColor = life < state.lives ? PALETTE.life : 'transparent';
      context.shadowBlur = life < state.lives ? 10 : 0;
      context.beginPath();
      context.moveTo(cx, cy + 8);
      context.bezierCurveTo(cx - 12, cy - 4, cx - 6, cy - 12, cx, cy - 5);
      context.bezierCurveTo(cx + 6, cy - 12, cx + 12, cy - 4, cx, cy + 8);
      context.fill();
      context.restore();
    }
    // Active effect timers as small bars under the lives.
    let barY = 56;
    if (state.paddle.wideTimer > 0) {
      context.fillStyle = '#2a2447';
      context.fillRect(FIELD.width - 178, barY, 150, 6);
      context.fillStyle = PALETTE.paddle;
      context.fillRect(FIELD.width - 178, barY, 150 * (state.paddle.wideTimer / 12), 6);
      barY += 0;
    }
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.save();
    context.shadowColor = PALETTE.panelEdge;
    context.shadowBlur = 30;
    context.fillStyle = 'rgba(20,16,46,0.94)';
    context.beginPath();
    context.roundRect(x, y, PANEL.width, height, 18);
    context.fill();
    context.restore();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.beginPath();
    context.roundRect(x, y, PANEL.width, height, 18);
    context.stroke();
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 82, 52, PALETTE.text, 'center', 800);
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 22, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 42, 24, PALETTE.gold, 'center', 700);
  }

  const TITLE_LINES = [
    'Smash the prism wall. Catch the falling power-ups.',
    'Move with mouse or \u2190 \u2192 / A D.  Launch with Space or click.',
    'W wide paddle \u00b7 M multiball \u00b7 S slow ball \u00b7 + extra life',
    '',
  ];
  const PAUSED_LINES = ['The plasma ball will wait for you.'];
  const OVER_LINES = ['', '', ''];

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 22 : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 22 : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    drawBackdrop();
    drawBricks(state);
    drawPowers(state);
    drawBalls(state);
    drawPaddle(state);
    drawParticles(state);
    drawFloaters(state);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[3] = bestLabel(best);
      drawPanel('PRISM BREAK', TITLE_LINES, 'Press Space or click to start');
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = finalLabel(state.score);
      OVER_LINES[1] = bestLabel(best);
      OVER_LINES[2] = state.wave > 1 ? `Reached wave ${state.wave}` : 'The wall stands. Try again.';
      drawPanel('GAME OVER', OVER_LINES, 'Press Space or click to play again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, view };
}
