// PRISM BREAK — every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends on
// the screen size. A neon breakout game: smash the prism wall, catch the falling power-ups,
// keep the plasma ball alive.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const HUD_H = 64;

export const PADDLE = {
  width: 132,
  height: 18,
  y: 664,
  speed: 760,
  wideWidth: 200,
  wideSeconds: 12,
};

export const BALL = {
  radius: 9,
  speed: 520,
  speedPerWave: 24,
  maxSpeed: 880,
  serveSeconds: 1.2,
};

export const LIVES = 3;

export const BRICK = {
  cols: 10,
  gap: 8,
  width: 112,
  height: 28,
  top: 108,
  left: (1280 - (10 * 112 + 9 * 8)) / 2,
  /** Points per row, top row first: the higher the row, the richer the prism. */
  rowPoints: [90, 70, 60, 50, 40, 30],
  /** Rows that are armoured (two hits) from wave 2 on. */
  armourWave: 2,
};

export const POWER = {
  size: 26,
  fallSpeed: 210,
  /** Drop chance per smashed brick. */
  chance: 0.16,
  lifeChance: 0.02,
  wideSeconds: 12,
  slowSeconds: 8,
};

/** Combo: each brick smashed without the ball touching the paddle raises the multiplier. */
export const COMBO = { max: 5, windowSeconds: 6 };

export const PARTICLES = 240;

export const PALETTE = {
  backdrop: '#07060f',
  deep: '#0d0a24',
  grid: '#171238',
  paddle: '#37f6ff',
  paddleEdge: '#b8fbff',
  ball: '#ffffff',
  ballCore: '#7df9ff',
  text: '#f2f4ff',
  muted: '#9a94c7',
  gold: '#ffd23e',
  pink: '#ff4d8d',
  life: '#ff5d73',
  panel: '#14102e',
  panelEdge: '#3b2f7a',
  // One colour per brick row, top row first.
  rows: ['#ff4d6d', '#ff8a3d', '#ffd23e', '#4ade80', '#37b6ff', '#a78bfa'],
  armour: '#e8ecff',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'prism-break.best';
