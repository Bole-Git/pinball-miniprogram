import {
  EGG_COST,
  EGG_HATCH_TIME,
  MAX_INCUBATOR_SLOTS,
  PET_TEMPLATES,
} from '../../utils/constants'
import { OwnedPet, hatchEgg, EggType } from '../../utils/game-logic'
import { storage } from '../../utils/storage'

interface EggSlot {
  id: string
  eggType: EggType
  timeLeft: number
  totalTime: number
  status: 'hatching' | 'ready'
  progress: number
}

const enrichEgg = (e: Omit<EggSlot, 'progress'>): EggSlot => ({
  ...e,
  progress: e.totalTime > 0 ? Math.round((1 - e.timeLeft / e.totalTime) * 100) : 100,
})

const EGG_INFO: Record<EggType, { emoji: string; label: string }> = {
  common: { emoji: '🥚', label: '普通萌宠蛋' },
  rare:   { emoji: '🌈', label: '炫彩稀有蛋' },
  neon:   { emoji: '✨', label: '霓虹闪耀蛋' },
}

Page({
  _tickTimer: null as ReturnType<typeof setInterval> | null,

  data: {
    scoreCards:  0,
    marbles:     0,
    eggs:        [] as EggSlot[],
    hatchResult: null as (OwnedPet & { emoji: string; rarityLabel: string }) | null,
    eggInfo:     EGG_INFO,
    eggCosts:    [
      { type: 'common', label: '普通蛋', emoji: '🥚', cost: EGG_COST.common, time: EGG_HATCH_TIME.common },
      { type: 'rare',   label: '炫彩蛋', emoji: '🌈', cost: EGG_COST.rare,   time: EGG_HATCH_TIME.rare   },
      { type: 'neon',   label: '霓虹蛋', emoji: '✨', cost: EGG_COST.neon,   time: EGG_HATCH_TIME.neon   },
    ],
    showOdds: false,
  },

  onLoad() {
    this._applyOfflineDelta()
    this._loadAll()
  },

  onShow() {
    this._applyOfflineDelta()
    this._loadAll()
    if (!this._tickTimer) this._startTick()
  },

  onHide() {
    wx.setStorageSync('gacha_last_ts', Date.now())
    this._stopTick()
  },

  onUnload() {
    wx.setStorageSync('gacha_last_ts', Date.now())
    this._stopTick()
  },

  _loadAll() {
    const raw = storage.getIncubatorEggs() as Omit<EggSlot, 'progress'>[]
    this.setData({
      eggs:       raw.map(enrichEgg),
      scoreCards: storage.getScoreCards(),
      marbles:    storage.getMarbles(),
    })
  },

  _applyOfflineDelta() {
    const lastTs = wx.getStorageSync('gacha_last_ts') as number | ''
    if (!lastTs) return
    const elapsed = Math.floor((Date.now() - (lastTs as number)) / 1000)
    if (elapsed <= 0) return
    const eggs = storage.getIncubatorEggs() as Omit<EggSlot, 'progress'>[]
    const updated = eggs.map(e => {
      if (e.status !== 'hatching') return e
      const timeLeft = Math.max(0, e.timeLeft - elapsed)
      return { ...e, timeLeft, status: timeLeft <= 0 ? ('ready' as const) : ('hatching' as const) }
    })
    storage.setIncubatorEggs(updated)
  },

  _startTick() {
    this._tickTimer = setInterval(() => {
      const eggs = storage.getIncubatorEggs() as Omit<EggSlot, 'progress'>[]
      const updated = eggs.map(e => {
        if (e.status !== 'hatching') return e
        const timeLeft = Math.max(0, e.timeLeft - 1)
        return { ...e, timeLeft, status: timeLeft <= 0 ? ('ready' as const) : ('hatching' as const) }
      })
      storage.setIncubatorEggs(updated)
      this.setData({ eggs: updated.map(enrichEgg) })
    }, 1000)
  },

  _stopTick() {
    if (this._tickTimer) { clearInterval(this._tickTimer); this._tickTimer = null }
  },

  onBuyEgg(e: any) {
    const type = e.currentTarget.dataset.type as EggType
    const sc   = storage.getScoreCards()
    const cost = EGG_COST[type]
    const eggs = storage.getIncubatorEggs() as Omit<EggSlot, 'progress'>[]

    if (sc < cost)  { wx.showToast({ title: `需要 ${cost} 点卡 🎟️`, icon: 'none' }); return }
    if (eggs.length >= MAX_INCUBATOR_SLOTS) { wx.showToast({ title: '孵化槽已满！', icon: 'none' }); return }

    const newEgg: Omit<EggSlot, 'progress'> = {
      id:        'egg_' + Date.now(),
      eggType:   type,
      timeLeft:  EGG_HATCH_TIME[type],
      totalTime: EGG_HATCH_TIME[type],
      status:    'hatching',
    }
    storage.setScoreCards(sc - cost)
    storage.setIncubatorEggs([...eggs, newEgg])
    this._loadAll()
    wx.showToast({ title: `${EGG_INFO[type].label} 放入孵化室！`, icon: 'none' })
  },

  onClaimEgg(e: any) {
    const eggId = e.currentTarget.dataset.id as string
    const eggs  = storage.getIncubatorEggs() as Omit<EggSlot, 'progress'>[]
    const slot  = eggs.find(x => x.id === eggId)
    if (!slot || slot.status !== 'ready') return

    const petId  = 'pet_' + Date.now()
    const newPet = hatchEgg(slot.eggType, petId)
    storage.setOwnedPets([...(storage.getOwnedPets() as OwnedPet[]), newPet])
    storage.setIncubatorEggs(eggs.filter(x => x.id !== eggId))

    const tmpl = PET_TEMPLATES.find(t => t.id === newPet.templateId)
    const rarityMap: Record<string, string> = { N: '普通', R: '稀有', SR: '超稀有', SSR: '传说' }
    this.setData({
      hatchResult: { ...newPet, emoji: tmpl?.emoji ?? '🐾', rarityLabel: rarityMap[newPet.rarity] ?? newPet.rarity },
    })
    this._loadAll()
  },

  onCloseResult() { this.setData({ hatchResult: null }) },
  onToggleOdds()  { this.setData({ showOdds: !(this.data as any).showOdds }) },
})
