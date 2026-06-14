import {
  CANVAS_WIDTH, CANVAS_HEIGHT, PLAYFIELD_WIDTH,
  INITIAL_BALL_X, INITIAL_BALL_Y,
  LIT_SLOTS, MULTIPLIERS,
  MARBLES_PER_CARD, LOW_BALANCE_THRESHOLD, LOW_BALANCE_GIFT,
} from '../../utils/constants'
import {
  PhysicsState,
  createPhysicsState,
  updatePhysics,
  spawnFloatingText,
  spawnSparks,
} from '../../utils/physics'
import { renderFrame, RenderOpts } from '../../utils/renderer'
import { resolveSlot, evaluateLanding } from '../../utils/game-logic'
import { storage } from '../../utils/storage'
import { audio } from '../../utils/audio'
import { checkPinballAchievements } from '../../utils/achievements'

type Multiplier = 2 | 4 | 6 | 8 | 10

Page({
  // ── Private mutable state (never goes through setData) ────────────────────
  _canvas:           null as any,
  _ctx:              null as any,
  _scale:            1,
  _dpr:              1,
  _canvasTop:        0,
  _canvasLeft:       0,

  _physicsState:     null as PhysicsState | null,
  _isPlaying:        false,
  _hasStarted:       false,
  _bet:              5,
  _lockedInitialBet: 5,
  _multiplierMode:   4 as Multiplier,
  _activeLitSlots:   [] as number[],
  _plungerPull:      0,
  _isCharging:       false,
  _touchStartY:      0,

  // Local mirrors of storage values to avoid wx.getStorageSync in hot path
  _marbles:              0,
  _scoreCards:           0,
  _sessionScore:         0,
  _bumperHitsThisLaunch: 0,

  // ── WXML data bindings ────────────────────────────────────────────────────
  data: {
    canvasH:               0,
    marbles:               0,
    scoreCards:            0,
    sessionScore:          0,
    displayBet:            5,
    displayHasStarted:     false,
    displayMultiplierMode: 4,
    isPlayingUI:           false,
    recentResult:          null as { won: boolean; coins: number; multiplier: number } | null,
    hint:                  '请先点击【开始游戏】抽取倍率',
    soundEnabled:          true,
    showHelp:              false,
    showStats:             false,
    achievements:          [] as { id: string; title: string; desc: string; unlocked: boolean }[],
    stats:                 { totalSpins: 0, bumperHits: 0, maxMultiplierHit: 0, maxCoinsWon: 0 },
  },

  // ── Lifecycle ─────────────────────────────────────────────────────────────
  onLoad() {
    storage.init()
    this._marbles      = storage.getMarbles()
    this._scoreCards   = storage.getScoreCards()
    this._sessionScore = storage.getSessionScore()
    this._bet          = 5
    this.setData({
      marbles:      this._marbles,
      scoreCards:   this._scoreCards,
      sessionScore: this._sessionScore,
      displayBet:   this._bet,
      achievements: storage.getAchievements(),
      stats:        storage.getStats(),
      soundEnabled: audio.isSoundEnabled(),
    })
  },

  onReady() {
    const sys         = wx.getSystemInfoSync()
    const windowWidth = sys.windowWidth
    const dpr         = sys.pixelRatio ?? 2
    const scale       = windowWidth / CANVAS_WIDTH

    this._scale = scale
    this._dpr   = dpr

    // Set CSS height of the canvas element via data binding
    this.setData({ canvasH: Math.floor(CANVAS_HEIGHT * scale) })

    wx.createSelectorQuery().in(this)
      .select('#pinball')
      .fields({ node: true, size: true, rect: true })
      .exec((res: any[]) => {
        if (!res[0] || !res[0].node) return

        const canvas = res[0].node
        this._canvasTop  = res[0].top  ?? 0
        this._canvasLeft = res[0].left ?? 0

        // Buffer size = CSS size × DPR for sharp rendering on HiDPI screens
        canvas.width  = Math.floor(CANVAS_WIDTH  * scale * dpr)
        canvas.height = Math.floor(CANVAS_HEIGHT * scale * dpr)

        const ctx = canvas.getContext('2d')
        // Combined transform: all draw calls use original 380×540 coord space
        ctx.scale(scale * dpr, scale * dpr)

        this._canvas       = canvas
        this._ctx          = ctx
        this._physicsState = createPhysicsState()

        this._startGameLoop()
      })
  },

  // ── Game loop (canvas.requestAnimationFrame, not window.rAF) ─────────────
  _startGameLoop() {
    const loop = () => {
      const ps   = this._physicsState!
      const opts: RenderOpts = {
        multiplierMode: this._multiplierMode,
        activeLitSlots: this._activeLitSlots,
        plungerPull:    this._plungerPull,
        hasStarted:     this._hasStarted,
        isPlaying:      this._isPlaying,
        isCharging:     this._isCharging,
      }
      updatePhysics(
        ps,
        this._onCapture.bind(this),
        this._onWallReturn.bind(this),
        () => { audio.playPeg() },
        () => {
          audio.playBumper()
          wx.vibrateShort({ type: 'heavy' })
          this._bumperHitsThisLaunch++
        },
      )
      renderFrame(this._ctx, ps, opts)
      this._canvas.requestAnimationFrame(loop)
    }
    this._canvas.requestAnimationFrame(loop)
  },

  // ── Touch plunger (catchtouchstart/move/end block page scroll) ────────────
  onTouchStart(e: WechatMiniprogram.TouchEvent) {
    if (this._isPlaying || !this._physicsState) return

    const touch = e.touches[0]
    // Map screen CSS coords → original 380×540 canvas coords
    const origX = (touch.clientX - this._canvasLeft) / this._scale
    const origY = (touch.clientY - this._canvasTop)  / this._scale

    // Plunger zone: launcher lane right side (x > 345) below y = 380
    if (origX > PLAYFIELD_WIDTH && origY > 380) {
      if (!this._hasStarted) {
        spawnFloatingText(this._physicsState, 190, 240, '请先点击开始游戏！', '#ff4d80')
        return
      }
      this._isCharging  = true
      this._touchStartY = touch.clientY
      this._plungerPull = 0
    }
  },

  onTouchMove(e: WechatMiniprogram.TouchEvent) {
    if (!this._isCharging) return
    const touch      = e.touches[0]
    // 120 CSS px downward drag = full pull (50 units)
    const dragPx     = touch.clientY - this._touchStartY
    this._plungerPull = Math.max(0, Math.min(50, dragPx * (50 / (120 * this._scale))))
  },

  onTouchEnd() {
    if (!this._isCharging) return
    this._isCharging = false
    this._triggerLaunch()
  },

  // ── Start game: deduct bet, roll multiplier, light slots ──────────────────
  onStartGame() {
    audio.playClick()
    wx.vibrateShort({ type: 'light' })
    if (this._isPlaying || this._hasStarted || !this._physicsState) return

    if (this._bet < 5) {
      spawnFloatingText(this._physicsState, 190, 240, '最少投入 5 颗弹珠！', '#ff4d80')
      return
    }
    if (this._marbles < this._bet) {
      spawnFloatingText(this._physicsState, 190, 240, '余球不足！', '#ff4d80')
      return
    }

    const rolled = MULTIPLIERS[Math.floor(Math.random() * MULTIPLIERS.length)] as Multiplier
    this._multiplierMode   = rolled
    this._activeLitSlots   = [...LIT_SLOTS[rolled]]
    this._lockedInitialBet = this._bet
    this._hasStarted       = true

    spawnFloatingText(this._physicsState, 190, 230, `🎰 抽取倍率: ${rolled}倍!`, '#ff5e80')
    spawnSparks(this._physicsState, 190, 230, '#ffd700', 18, true)

    this.setData({
      displayHasStarted:     true,
      displayMultiplierMode: rolled,
      hint:                  '向下拖拽右侧拉杆发射弹珠！',
    })
  },

  // ── Launch: spawn ball with force = 7.0 + (pull/50) * 13.0 ──────────────
  _triggerLaunch() {
    if (this._isPlaying || !this._physicsState) return
    if (!this._hasStarted) {
      spawnFloatingText(this._physicsState, 190, 240, '请先开始游戏！', '#ff4d80')
      this._plungerPull = 0; return
    }
    if (this._marbles < this._bet) {
      spawnFloatingText(this._physicsState, 190, 240, '余额不足！', '#ff4d80')
      this._plungerPull = 0; return
    }

    this._isPlaying            = true
    this._bumperHitsThisLaunch = 0
    this._marbles             -= this._bet
    storage.setMarbles(this._marbles)
    this.setData({ marbles: this._marbles, isPlayingUI: true, recentResult: null })

    const speed = 7.0 + (this._plungerPull / 50) * 13.0
    this._physicsState.ball = {
      x: INITIAL_BALL_X, y: INITIAL_BALL_Y,
      vx: -0.35 - Math.random() * 0.4,
      vy: -speed,
      active: true, captured: false, bounceCount: 0,
    }

    // Plunger spring recoil
    const recoil = () => {
      this._plungerPull = Math.max(0, this._plungerPull - 10)
      if (this._plungerPull > 0) setTimeout(recoil, 15)
    }
    recoil()
  },

  // ── Ball landed in a slot ─────────────────────────────────────────────────
  _onCapture(ballX: number) {
    if (!this._physicsState) return

    const slot        = resolveSlot(ballX, PLAYFIELD_WIDTH)
    const prevMarbles = this._marbles
    const result      = evaluateLanding(slot, this._multiplierMode as any, this._bet)

    // Update stats
    const stats = storage.getStats()
    stats.totalSpins++
    stats.totalBets  = (stats.totalBets  ?? 0) + this._bet
    stats.bumperHits = (stats.bumperHits ?? 0) + this._bumperHitsThisLaunch
    if (result.won) {
      stats.totalWon = (stats.totalWon ?? 0) + 1
      if (this._multiplierMode > (stats.maxMultiplierHit ?? 0)) stats.maxMultiplierHit = this._multiplierMode
      if (result.marbles > (stats.maxCoinsWon ?? 0)) stats.maxCoinsWon = result.marbles
    } else {
      stats.totalLost = (stats.totalLost ?? 0) + 1
    }
    storage.setStats(stats)

    if (result.won) {
      this._marbles      += result.marbles
      this._scoreCards   += result.cards
      this._sessionScore += result.marbles
      storage.setMarbles(this._marbles)
      storage.setScoreCards(this._scoreCards)
      storage.setSessionScore(this._sessionScore)
      spawnSparks(this._physicsState, ballX, 500, '#ffd700', 20, true)
      spawnFloatingText(this._physicsState, ballX, 480, `✨ 命中! +${result.marbles}`, '#ffd700')
      if (result.cards > 0) {
        setTimeout(() => {
          if (this._physicsState) spawnFloatingText(this._physicsState, ballX, 435, `🎟️ +${result.cards} 点卡!`, '#00fada')
        }, 320)
      }

      const isBig = this._multiplierMode >= 8
      audio.playWin(isBig)
      if (isBig) wx.vibrateLong()
      else        wx.vibrateShort({ type: 'light' })
    } else {
      spawnSparks(this._physicsState, ballX, 500, '#ff3b30', 8)
      spawnFloatingText(this._physicsState, ballX, 480, '未亮灯 0x', '#ff4d80')
      audio.playLose()
    }

    // Check achievements
    const newlyUnlocked = checkPinballAchievements({
      bet:         this._bet,
      marbles:     this._marbles,
      won:         result.won,
      multiplier:  this._multiplierMode,
      cards:       result.cards,
      totalSpins:  stats.totalSpins,
      prevMarbles,
    })
    if (newlyUnlocked.length > 0) {
      const toast = this.selectComponent('#ach-toast') as any
      newlyUnlocked.forEach((a, i) => {
        setTimeout(() => { if (toast) toast.show(a) }, i * 2500)
      })
      this.setData({ achievements: storage.getAchievements() })
    }

    this.setData({
      marbles:      this._marbles,
      scoreCards:   this._scoreCards,
      sessionScore: this._sessionScore,
      stats,
      recentResult: { won: result.won, coins: result.marbles, multiplier: this._multiplierMode },
    })

    setTimeout(() => {
      this._isPlaying      = false
      this._hasStarted     = false
      this._activeLitSlots = []
      this._plungerPull    = 0
      if (this._physicsState) this._physicsState.ball = null
      this.setData({
        isPlayingUI:       false,
        displayHasStarted: false,
        hint:              '请先点击【开始游戏】抽取倍率',
      })
    }, 1200)
  },

  // ── Ball fell back in launch lane (not enough power) ─────────────────────
  _onWallReturn() {
    // Refund bet — the ball never reached the playfield
    this._marbles    += this._bet
    storage.setMarbles(this._marbles)
    this._isPlaying   = false
    this._plungerPull = 0
    if (this._physicsState) {
      this._physicsState.ball = null
      spawnFloatingText(this._physicsState, INITIAL_BALL_X - 60, 420, '力度不足！请重试', '#ff3b30')
    }
    this.setData({ isPlayingUI: false, marbles: this._marbles })
  },

  // ── Bet controls ──────────────────────────────────────────────────────────
  onPlusBet() {
    if (this._isPlaying) return
    audio.playClick()
    this._bet = Math.min(this._bet + 5, this._marbles)
    this.setData({ displayBet: this._bet })
  },

  onMinusBet() {
    if (this._isPlaying) return
    audio.playClick()
    const minBet = this._hasStarted ? this._lockedInitialBet : 5
    if (this._bet <= minBet && this._hasStarted && this._physicsState) {
      spawnFloatingText(this._physicsState, 190, 240, '已开始，不能低于初始下注！', '#ff4d80')
      return
    }
    this._bet = Math.max(minBet, this._bet - 5)
    this.setData({ displayBet: this._bet })
  },

  onAllIn() {
    if (this._isPlaying || this._marbles <= 0) return
    audio.playClick()
    this._bet = this._marbles
    this.setData({ displayBet: this._bet })
  },

  onPlusBetExtra() {
    if (this._isPlaying) return
    audio.playClick()
    wx.vibrateShort({ type: 'light' })
    this._bet = Math.min(this._bet + 10, this._marbles)
    this.setData({ displayBet: this._bet })
  },

  // ── Low-balance replenish ─────────────────────────────────────────────────
  onReplenish() {
    if (this._marbles >= LOW_BALANCE_THRESHOLD || this._isPlaying) return
    this._marbles += LOW_BALANCE_GIFT
    storage.setMarbles(this._marbles)
    if (this._physicsState) spawnFloatingText(this._physicsState, 190, 240, `🎁 补给 +${LOW_BALANCE_GIFT} 颗！`, '#00fada')
    this.setData({ marbles: this._marbles })
  },

  // ── Exchange marbles for score cards (35:1) ───────────────────────────────
  onExchangeMarbles() {
    if (this._isPlaying || this._hasStarted) return
    if (this._marbles < MARBLES_PER_CARD) {
      if (this._physicsState) spawnFloatingText(this._physicsState, 190, 240, `需 ${MARBLES_PER_CARD} 颗弹珠！`, '#ff4d80')
      return
    }
    wx.showModal({
      title: '兑换积分卡',
      content: `消耗 ${MARBLES_PER_CARD} 颗弹珠换取 1 张积分卡？`,
      success: (res) => {
        if (!res.confirm) return
        this._marbles  -= MARBLES_PER_CARD
        this._scoreCards += 1
        storage.setMarbles(this._marbles)
        storage.setScoreCards(this._scoreCards)
        if (this._physicsState) spawnFloatingText(this._physicsState, 190, 240, '🎟️ 兑换成功！', '#00fada')
        this.setData({ marbles: this._marbles, scoreCards: this._scoreCards })
      },
    })
  },

  // ── Modal / toolbar handlers ──────────────────────────────────────────────
  onToggleSound() {
    const enabled = audio.toggleSound()
    if (enabled) audio.playClick()
    this.setData({ soundEnabled: enabled })
  },

  onShowHelp() {
    audio.playClick()
    this.setData({ showHelp: true })
  },

  onCloseHelp() {
    this.setData({ showHelp: false })
  },

  onShowStats() {
    audio.playClick()
    this.setData({
      showStats:    true,
      achievements: storage.getAchievements(),
      stats:        storage.getStats(),
    })
  },

  onCloseStats() {
    this.setData({ showStats: false })
  },
})
