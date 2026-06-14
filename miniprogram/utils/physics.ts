import {
  CANVAS_WIDTH, CANVAS_HEIGHT, BALL_RADIUS, PLAYFIELD_WIDTH,
  GRAVITY, BOUNCE_RESTITUTION, BUMPER_PUSH, INITIAL_BALL_X, INITIAL_BALL_Y,
} from './constants'

// ── Types ─────────────────────────────────────────────────────────────────────
export interface Peg { x: number; y: number; radius: number; lastHit: number }
export interface Bumper { x: number; y: number; radius: number; label: string; color: string; lastHit: number }
export interface Particle {
  x: number; y: number; vx: number; vy: number
  color: string; size: number; alpha: number; decay: number; isStar?: boolean
}
export interface FloatingText {
  id: number; x: number; y: number; text: string; color: string; alpha: number; speedY: number
}
export interface Ball {
  x: number; y: number; vx: number; vy: number
  active: boolean; captured: boolean; bounceCount: number
}
export interface PhysicsState {
  ball: Ball | null
  pegs: Peg[]
  bumpers: Bumper[]
  dividerCaps: Peg[]
  particles: Particle[]
  floatingTexts: FloatingText[]
  screenShake: number
}

// ── Board layout ──────────────────────────────────────────────────────────────
function createBoard() {
  const pegs: Peg[] = []
  for (let r = 0; r < 7; r++) {
    const y = 110 + r * 38
    const count  = r % 2 === 0 ? 5 : 6
    const xStart = r % 2 === 0 ? 40 : 25
    for (let i = 0; i < count; i++) {
      const x = xStart + i * 58
      if (x < PLAYFIELD_WIDTH - 10) pegs.push({ x, y, radius: 4, lastHit: 0 })
    }
  }

  const bumpers: Bumper[] = [
    { x: 95,  y: 170, radius: 18, label: 'BUMP',  color: '#ff4d80', lastHit: 0 },
    { x: 235, y: 170, radius: 18, label: 'BUMP',  color: '#ff4d80', lastHit: 0 },
    { x: 165, y: 280, radius: 22, label: 'BONUS', color: '#00d4ff', lastHit: 0 },
  ]

  const dividerCaps: Peg[] = []
  const slotW = PLAYFIELD_WIDTH / 12
  for (let i = 1; i <= 11; i++) {
    dividerCaps.push({ x: i * slotW, y: 440, radius: 3, lastHit: 0 })
  }

  return { pegs, bumpers, dividerCaps }
}

export function createPhysicsState(): PhysicsState {
  return {
    ball: null,
    ...createBoard(),
    particles: [],
    floatingTexts: [],
    screenShake: 0,
  }
}

// ── Spawn helpers ─────────────────────────────────────────────────────────────
const MAX_PARTICLES   = 50
const MAX_FLOAT_TEXTS = 10

export function spawnSparks(
  state: PhysicsState, x: number, y: number,
  color: string, count: number, isSuper = false,
) {
  for (let i = 0; i < count; i++) {
    if (state.particles.length >= MAX_PARTICLES) state.particles.shift()
    const angle = Math.random() * Math.PI * 2
    const speed = isSuper ? 2 + Math.random() * 4 : 1 + Math.random() * 2.5
    state.particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      color,
      size:  isSuper ? 2 + Math.random() * 2.5 : 1 + Math.random() * 1.5,
      alpha: 1.0,
      decay: 0.02 + Math.random() * 0.035,
      isStar: isSuper && Math.random() > 0.4,
    })
  }
}

export function spawnSparkTrail(state: PhysicsState, x: number, y: number) {
  if (state.particles.length >= MAX_PARTICLES) state.particles.shift()
  state.particles.push({
    x, y,
    vx: (Math.random() - 0.5) * 0.3,
    vy: (Math.random() - 0.5) * 0.3,
    color: 'rgba(255,114,182,0.45)',
    size: 1.5, alpha: 0.65, decay: 0.05,
  })
}

export function spawnFloatingText(
  state: PhysicsState, x: number, y: number, text: string, color: string,
) {
  if (state.floatingTexts.length >= MAX_FLOAT_TEXTS) state.floatingTexts.shift()
  state.floatingTexts.push({
    id: Date.now() + Math.random(), x, y, text, color, alpha: 1.0,
    speedY: -0.6 - Math.random() * 0.4,
  })
}

// ── Physics update (pure math, no side-effects outside state) ─────────────────
export function updatePhysics(
  state: PhysicsState,
  onCapture: (x: number) => void,
  onWallReturn: () => void,
  onPegHit?: () => void,
  onBumperHit?: () => void,
) {
  const ball = state.ball
  if (!ball || !ball.active) return

  ball.vy += GRAVITY
  ball.x  += ball.vx
  ball.y  += ball.vy

  if (Math.abs(ball.vx) + Math.abs(ball.vy) > 1.2) spawnSparkTrail(state, ball.x, ball.y)

  const W = PLAYFIELD_WIDTH

  // Right edge of playfield (entrance to launcher lane)
  if (ball.vx > 0 && ball.x < W && ball.x + ball.vx > W - BALL_RADIUS && ball.y >= 90) {
    ball.x  = W - BALL_RADIUS
    ball.vx = -ball.vx * BOUNCE_RESTITUTION
  }

  if (ball.x < BALL_RADIUS) {
    ball.x  = BALL_RADIUS
    ball.vx = -ball.vx * BOUNCE_RESTITUTION
  }

  if (ball.x > CANVAS_WIDTH - BALL_RADIUS) {
    ball.x  = CANVAS_WIDTH - BALL_RADIUS
    ball.vx = -ball.vx * BOUNCE_RESTITUTION
  }

  // Bottom — capture
  if (ball.y >= CANVAS_HEIGHT - BALL_RADIUS - 12) {
    if (!ball.captured) { ball.captured = true; onCapture(ball.x) }
    return
  }

  // Arc top barrier
  if (ball.y < 120) {
    const cx = 172.5, cy = 120, R = 172.5
    const dx = ball.x - cx, dy = ball.y - cy
    const dist = Math.sqrt(dx * dx + dy * dy)
    if (dist > R - BALL_RADIUS && dist > 0) {
      const nx = -dx / dist, ny = -dy / dist
      ball.x = cx - nx * (R - BALL_RADIUS)
      ball.y = cy - ny * (R - BALL_RADIUS)
      const dot = ball.vx * nx + ball.vy * ny
      ball.vx = (ball.vx - 2 * dot * nx) * 0.65
      ball.vy = (ball.vy - 2 * dot * ny) * 0.65
    }
  }

  // Ball lost power in launcher lane
  if (ball.x >= W && ball.y >= INITIAL_BALL_Y && ball.vy > 0) {
    ball.y = INITIAL_BALL_Y; ball.vy = 0; ball.vx = 0; ball.active = false
    onWallReturn(); return
  }

  // ── Peg collisions ────────────────────────────────────────────────────────
  for (const peg of state.pegs) {
    const dx = ball.x - peg.x, dy = ball.y - peg.y
    const dist = Math.sqrt(dx * dx + dy * dy)
    const minD = BALL_RADIUS + peg.radius
    if (dist < minD && dist > 0) {
      peg.lastHit = Date.now(); ball.bounceCount++
      const nx = dx / dist, ny = dy / dist
      ball.x = peg.x + nx * minD; ball.y = peg.y + ny * minD
      const dot = ball.vx * nx + ball.vy * ny
      ball.vx = (ball.vx - 2 * dot * nx) * BOUNCE_RESTITUTION + (Math.random() - 0.5) * 0.35
      ball.vy = (ball.vy - 2 * dot * ny) * BOUNCE_RESTITUTION + (Math.random() - 0.5) * 0.15
      spawnSparks(state, peg.x, peg.y, '#e8bbb4', 4)
      if (onPegHit) onPegHit()
    }
  }

  // ── Divider cap collisions ────────────────────────────────────────────────
  for (const cap of state.dividerCaps) {
    const dx = ball.x - cap.x, dy = ball.y - cap.y
    const dist = Math.sqrt(dx * dx + dy * dy)
    const minD = BALL_RADIUS + cap.radius
    if (dist < minD && dist > 0) {
      cap.lastHit = Date.now()
      const nx = dx / dist, ny = dy / dist
      ball.x = cap.x + nx * minD; ball.y = cap.y + ny * minD
      const dot = ball.vx * nx + ball.vy * ny
      ball.vx = (ball.vx - 2 * dot * nx) * 0.7
      ball.vy = (ball.vy - 2 * dot * ny) * 0.7
      spawnSparks(state, cap.x, cap.y, '#ffd700', 3)
    }
  }

  // ── Vertical slot divider walls ───────────────────────────────────────────
  const slotW = PLAYFIELD_WIDTH / 12
  if (ball.y >= 440) {
    for (let i = 1; i <= 11; i++) {
      const wallX = i * slotW
      if (Math.abs(ball.x - wallX) < BALL_RADIUS) {
        ball.x  = ball.x < wallX ? wallX - BALL_RADIUS : wallX + BALL_RADIUS
        ball.vx = -ball.vx * 0.48
      }
    }
  }

  // ── Bumper collisions ─────────────────────────────────────────────────────
  for (const bumper of state.bumpers) {
    const dx = ball.x - bumper.x, dy = ball.y - bumper.y
    const dist = Math.sqrt(dx * dx + dy * dy)
    const minD = BALL_RADIUS + bumper.radius
    if (dist < minD && dist > 0) {
      bumper.lastHit = Date.now(); state.screenShake = 5
      const nx = dx / dist, ny = dy / dist
      ball.x = bumper.x + nx * minD; ball.y = bumper.y + ny * minD
      const dot = ball.vx * nx + ball.vy * ny
      ball.vx = (ball.vx - 2 * dot * nx) * BUMPER_PUSH
      ball.vy = (ball.vy - 2 * dot * ny) * BUMPER_PUSH
      const spd = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy)
      if (spd > 15) { ball.vx = (ball.vx / spd) * 15; ball.vy = (ball.vy / spd) * 15 }
      spawnSparks(state, bumper.x + nx * bumper.radius, bumper.y + ny * bumper.radius, bumper.color, 10, true)
      spawnFloatingText(state, bumper.x, bumper.y - 12, '💥 BUMP!', bumper.color)
      if (onBumperHit) onBumperHit()
    }
  }
}
