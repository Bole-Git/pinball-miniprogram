import { CANVAS_WIDTH, CANVAS_HEIGHT, BALL_RADIUS, PLAYFIELD_WIDTH, INITIAL_BALL_X } from './constants'
import { PhysicsState } from './physics'

export interface RenderOpts {
  multiplierMode: number
  activeLitSlots: number[]
  plungerPull: number
  hasStarted: boolean
  isPlaying: boolean
  isCharging: boolean
}

// ctx.roundRect is absent in WX Canvas 2D — replicate with arcTo
function rrect(ctx: any, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y,     x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x,     y + h, r)
  ctx.arcTo(x,     y + h, x,     y,     r)
  ctx.arcTo(x,     y,     x + w, y,     r)
  ctx.closePath()
}

export function renderFrame(ctx: any, state: PhysicsState, opts: RenderOpts) {
  ctx.save()

  // Screen shake
  if (state.screenShake > 0) {
    ctx.translate(
      (Math.random() - 0.5) * state.screenShake,
      (Math.random() - 0.5) * state.screenShake,
    )
    state.screenShake *= 0.88
    if (state.screenShake < 0.2) state.screenShake = 0
  }

  // ── Background ────────────────────────────────────────────────────────────
  ctx.fillStyle = '#faf3e8'
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT)

  // Warm sunray diagonal
  const rayGrad = ctx.createLinearGradient(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT * 0.8)
  rayGrad.addColorStop(0,   'rgba(255,235,185,0.45)')
  rayGrad.addColorStop(0.5, 'rgba(255,235,185,0.2)')
  rayGrad.addColorStop(1,   'rgba(255,235,185,0.05)')
  ctx.fillStyle = rayGrad
  ctx.beginPath()
  ctx.moveTo(35, 0); ctx.lineTo(260, 0)
  ctx.lineTo(CANVAS_WIDTH + 80, CANVAS_HEIGHT * 0.95)
  ctx.lineTo(-40, CANVAS_HEIGHT * 0.8)
  ctx.closePath(); ctx.fill()

  // Wood plank stripes
  ctx.strokeStyle = 'rgba(138,110,85,0.08)'; ctx.lineWidth = 1.2
  for (let x = 0; x < CANVAS_WIDTH; x += 28) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, CANVAS_HEIGHT); ctx.stroke()
  }

  // ── Playfield divider (launcher lane separator) ───────────────────────────
  ctx.strokeStyle = '#8a6e55'; ctx.lineWidth = 5
  ctx.beginPath(); ctx.moveTo(PLAYFIELD_WIDTH, 90); ctx.lineTo(PLAYFIELD_WIDTH, CANVAS_HEIGHT); ctx.stroke()
  ctx.strokeStyle = '#eddcc9'; ctx.lineWidth = 1.5
  ctx.beginPath(); ctx.moveTo(PLAYFIELD_WIDTH, 90); ctx.lineTo(PLAYFIELD_WIDTH, CANVAS_HEIGHT); ctx.stroke()

  // ── Slot trough ───────────────────────────────────────────────────────────
  const slotW = PLAYFIELD_WIDTH / 12
  for (let i = 0; i < 12; i++) {
    const lx    = i * slotW
    const isLit = opts.activeLitSlots.includes(i)

    if (isLit) {
      let gc = '#e3b185'
      if (opts.multiplierMode === 10)     gc = '#da7757'
      else if (opts.multiplierMode === 8) gc = '#f5c35b'
      else if (opts.multiplierMode === 6) gc = '#94ba7e'
      const sg = ctx.createLinearGradient(lx, 420, lx + slotW, CANVAS_HEIGHT)
      sg.addColorStop(0, gc + '50'); sg.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = sg; ctx.fillRect(lx + 1, 440, slotW - 2, 100)
      ctx.strokeStyle = gc; ctx.lineWidth = 2.5
      ctx.strokeRect(lx + 1.5, 445, slotW - 3, 85)
    } else {
      ctx.fillStyle = 'rgba(237,220,201,0.45)'
      ctx.fillRect(lx + 1, 440, slotW - 2, 100)
    }

    ctx.font = 'bold 9px monospace'; ctx.textAlign = 'center'
    if (isLit) {
      let tc = '#da7757'
      if (opts.multiplierMode === 10)     tc = '#bf4324'
      else if (opts.multiplierMode === 8) tc = '#b8811d'
      else if (opts.multiplierMode === 6) tc = '#54763c'
      ctx.fillStyle = tc; ctx.fillText(`${opts.multiplierMode}x`, lx + slotW / 2, 464)
    } else {
      ctx.fillStyle = '#a18c7c'; ctx.fillText('0x', lx + slotW / 2, 464)
    }
    ctx.font = '7.5px monospace'
    ctx.fillStyle = isLit ? '#bf4324' : '#8a6e55'
    ctx.fillText(`${i + 1}`, lx + slotW / 2, 515)
  }

  // Slot divider lines
  ctx.strokeStyle = '#8a6e55'; ctx.lineWidth = 1.8
  for (let i = 1; i <= 11; i++) {
    ctx.beginPath(); ctx.moveTo(i * slotW, 440); ctx.lineTo(i * slotW, CANVAS_HEIGHT); ctx.stroke()
  }

  // ── Arc barrier ───────────────────────────────────────────────────────────
  ctx.strokeStyle = '#8a6e55'; ctx.lineWidth = 5.5
  ctx.beginPath(); ctx.arc(172.5, 120, 172.5, Math.PI, 0, false); ctx.stroke()

  // Canvas outer border
  ctx.strokeStyle = '#54402e'; ctx.lineWidth = 4
  ctx.strokeRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT)

  // ── Pegs ─────────────────────────────────────────────────────────────────
  const now = Date.now()
  for (const peg of state.pegs) {
    const elapsed = now - peg.lastHit
    const lit = elapsed < 150
    if (lit) {
      ctx.fillStyle = 'rgba(245,158,11,0.6)'
      ctx.beginPath(); ctx.arc(peg.x, peg.y, peg.radius + 6 * (1 - elapsed / 150), 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = '#ffffff'
    } else { ctx.fillStyle = '#ffcc66' }
    ctx.beginPath(); ctx.arc(peg.x, peg.y, peg.radius, 0, Math.PI * 2)
    ctx.shadowColor = lit ? '#ffea00' : '#8a6e55'; ctx.shadowBlur = lit ? 12 : 1
    ctx.fill(); ctx.shadowBlur = 0
    ctx.strokeStyle = lit ? '#ffffff' : '#54402e'; ctx.lineWidth = 1.5; ctx.stroke()
  }

  // ── Divider caps ──────────────────────────────────────────────────────────
  for (const cap of state.dividerCaps) {
    const lit = now - cap.lastHit < 150
    ctx.fillStyle = lit ? '#f5c35b' : '#b18265'
    ctx.beginPath(); ctx.arc(cap.x, cap.y, cap.radius, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = '#54402e'; ctx.lineWidth = 1
    ctx.beginPath(); ctx.arc(cap.x, cap.y, cap.radius, 0, Math.PI * 2); ctx.stroke()
  }

  // ── Bumpers (terracotta succulent pots) ───────────────────────────────────
  for (const bumper of state.bumpers) {
    const hitRatio = Math.max(0, 1 - (now - bumper.lastHit) / 200)
    ctx.save()
    // Foliage glow halo
    const rg = ctx.createRadialGradient(
      bumper.x, bumper.y, bumper.radius - 2,
      bumper.x, bumper.y, bumper.radius + 14 * hitRatio + 6,
    )
    rg.addColorStop(0, 'rgba(149,184,124,0.45)'); rg.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(bumper.x, bumper.y, bumper.radius + 16, 0, Math.PI * 2); ctx.fill()
    // Pot body
    ctx.fillStyle = '#e3835e'; ctx.strokeStyle = '#54402e'; ctx.lineWidth = 2.5 + 1.2 * hitRatio
    ctx.beginPath(); ctx.arc(bumper.x, bumper.y, bumper.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
    // Soil
    ctx.fillStyle = '#83654f'; ctx.beginPath(); ctx.arc(bumper.x, bumper.y, bumper.radius - 3, 0, Math.PI * 2); ctx.fill()
    // Succulent leaves
    ctx.fillStyle = hitRatio > 0 ? '#b6dba2' : '#83ab71'; ctx.strokeStyle = '#54402e'; ctx.lineWidth = 1.2
    for (let i = 0; i < 5; i++) {
      const a = (Math.PI / 2.5) * i
      ctx.beginPath()
      ctx.arc(
        bumper.x + Math.cos(a) * bumper.radius * 0.48,
        bumper.y + Math.sin(a) * bumper.radius * 0.48,
        bumper.radius * 0.42, 0, Math.PI * 2,
      )
      ctx.fill(); ctx.stroke()
    }
    // Center bud
    ctx.fillStyle = '#ffbfaf'
    ctx.beginPath(); ctx.arc(bumper.x, bumper.y, bumper.radius * 0.24, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
    // Label badge
    ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillStyle = 'rgba(255,255,255,0.76)'; ctx.fillRect(bumper.x - 13, bumper.y - 5.5, 26, 11)
    ctx.strokeStyle = '#54402e'; ctx.lineWidth = 1; ctx.strokeRect(bumper.x - 13, bumper.y - 5.5, 26, 11)
    ctx.fillStyle = '#54402e'; ctx.fillText(bumper.label, bumper.x, bumper.y + 0.5)
    ctx.restore()
  }

  // ── Spring plunger ────────────────────────────────────────────────────────
  const spX = 362.5, spRestY = 540, topY = 495 + opts.plungerPull
  ctx.strokeStyle = '#a68a72'; ctx.lineWidth = 2.8; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(spX - 6, spRestY)
  const coils = 11, coilDist = (spRestY - topY) / coils
  for (let c = 1; c <= coils; c++) {
    ctx.lineTo(spX + (c % 2 === 0 ? 6 : -6), spRestY - c * coilDist)
  }
  ctx.stroke()
  ctx.fillStyle = '#da7757'
  rrect(ctx, spX - 9, topY - 3, 18, 7, 2); ctx.fill()
  ctx.strokeStyle = '#54402e'; ctx.lineWidth = 1.5; ctx.stroke()

  // Touch zone hint overlay in launcher lane
  if (opts.isCharging) {
    ctx.fillStyle = `rgba(218,119,87,${0.08 + (opts.plungerPull / 50) * 0.22})`
    ctx.fillRect(PLAYFIELD_WIDTH + 1, 380, CANVAS_WIDTH - PLAYFIELD_WIDTH - 1, CANVAS_HEIGHT - 380)
    // Pull strength indicator bar
    const barH = (opts.plungerPull / 50) * 60
    ctx.fillStyle = '#da7757'
    ctx.fillRect(PLAYFIELD_WIDTH + 4, CANVAS_HEIGHT - 68 - barH, 6, barH)
  } else if (!opts.isPlaying) {
    ctx.fillStyle = 'rgba(138,110,85,0.06)'
    ctx.fillRect(PLAYFIELD_WIDTH + 1, 420, CANVAS_WIDTH - PLAYFIELD_WIDTH - 1, CANVAS_HEIGHT - 420)
    ctx.fillStyle = 'rgba(138,110,85,0.25)'; ctx.font = '18px sans-serif'; ctx.textAlign = 'center'
    ctx.fillText('↓', 362.5, 465)
  }

  // ── Ball ──────────────────────────────────────────────────────────────────
  const b = state.ball
  if (b && b.active) {
    ctx.save()
    const bg = ctx.createRadialGradient(b.x, b.y, 1, b.x, b.y, BALL_RADIUS + 6)
    bg.addColorStop(0, '#ffffff'); bg.addColorStop(0.3, 'rgba(230,81,0,0.45)'); bg.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(b.x, b.y, BALL_RADIUS + 6, 0, Math.PI * 2); ctx.fill()
    const sg = ctx.createRadialGradient(b.x - 2, b.y - 2, 1, b.x, b.y, BALL_RADIUS)
    sg.addColorStop(0, '#fffbf0'); sg.addColorStop(0.4, '#f0a38d'); sg.addColorStop(1, '#a6442e')
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(b.x, b.y, BALL_RADIUS, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = '#54402e'; ctx.lineWidth = 1; ctx.stroke()
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(b.x - 1.8, b.y - 1.8, 1.2, 0, Math.PI * 2); ctx.fill()
    ctx.restore()
  } else {
    ctx.save()
    const idleY = 485
    const sg = ctx.createRadialGradient(INITIAL_BALL_X - 1.5, idleY - 1.5, 1, INITIAL_BALL_X, idleY, BALL_RADIUS)
    sg.addColorStop(0, '#fffbf0'); sg.addColorStop(0.5, '#f0a38d'); sg.addColorStop(1, '#a6442e')
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(INITIAL_BALL_X, idleY, BALL_RADIUS, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = '#54402e'; ctx.lineWidth = 1; ctx.stroke()
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(INITIAL_BALL_X - 1.2, idleY - 1.2, 1.2, 0, Math.PI * 2); ctx.fill()
    ctx.restore()
  }

  // ── Particles ─────────────────────────────────────────────────────────────
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i]
    p.x += p.vx; p.y += p.vy; p.alpha -= p.decay
    if (p.alpha <= 0) { state.particles.splice(i, 1); continue }
    ctx.save(); ctx.globalAlpha = p.alpha; ctx.fillStyle = p.color
    if (p.isStar) {
      ctx.beginPath()
      const ro = p.size * 2.2, ri = p.size * 0.9
      for (let j = 0; j < 5; j++) {
        const a = (Math.PI / 2.5) * j - Math.PI / 2
        ctx.lineTo(p.x + Math.cos(a) * ro,               p.y + Math.sin(a) * ro)
        ctx.lineTo(p.x + Math.cos(a + Math.PI / 5) * ri, p.y + Math.sin(a + Math.PI / 5) * ri)
      }
      ctx.closePath(); ctx.fill()
    } else {
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill()
    }
    ctx.restore()
  }

  // ── Floating texts ────────────────────────────────────────────────────────
  for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
    const ft = state.floatingTexts[i]
    ft.y += ft.speedY; ft.alpha -= 0.016
    if (ft.alpha <= 0) { state.floatingTexts.splice(i, 1); continue }
    ctx.save(); ctx.globalAlpha = ft.alpha; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'
    ctx.fillStyle = 'rgba(255,255,255,0.78)'; ctx.fillText(ft.text, ft.x + 1, ft.y + 1)
    ctx.fillStyle = ft.color; ctx.fillText(ft.text, ft.x, ft.y)
    ctx.restore()
  }

  ctx.restore()
}
