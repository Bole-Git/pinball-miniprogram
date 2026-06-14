import {
  STARTING_MARBLES,
  DEFAULT_BACKPACK,
  DEFAULT_ACHIEVEMENTS,
} from './constants'

// ── Key registry ──────────────────────────────────────────────────────────────
const K = {
  marbles:           'marbles',
  scoreCards:        'scoreCards',
  sessionScore:      'sessionScore',
  stats:             'stats',
  achievements:      'achievements',
  ownedPets:         'ownedPets',
  activePetId:       'activePetId',
  incubatorEggs:     'incubatorEggs',
  unlockedCosmetics: 'unlockedCosmetics',
  backpack:          'backpack',
  petLogs:           'petLogs',
} as const

type StorageKey = typeof K[keyof typeof K]

// ── Low-level helpers ─────────────────────────────────────────────────────────
const get = <T>(key: StorageKey, fallback: T): T => {
  try {
    const raw = wx.getStorageSync(key)
    if (raw === '' || raw === undefined || raw === null) return fallback
    if (typeof fallback === 'string' || typeof fallback === 'number' || typeof fallback === 'boolean') {
      return raw as T
    }
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

const set = <T>(key: StorageKey, value: T): void => {
  const data =
    typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
      ? value
      : JSON.stringify(value)
  wx.setStorageSync(key, data)
}

// ── Default factories ─────────────────────────────────────────────────────────
const defaultStats = () => ({
  totalBets: 0, totalWon: 0, totalLost: 0,
  maxMultiplierHit: 0, maxCoinsWon: 0,
  totalSpins: 0, bumperHits: 0,
})

const defaultPet = () => ({
  id: 'boki_legacy',
  templateId: 'gulu',
  name: '波奇酱',
  rarity: 'R' as const,
  level: 1, xp: 0,
  hunger: 60, hygiene: 60, affection: 60,
  stamina: 100, health: 100,
  str: 10, agi: 15, int: 8, vit: 8, luk: 7, charm: 10,
  headwear: 'none', clothing: 'none', collar: 'none',
  effect: 'none', background: 'default',
})

// ── Public API ────────────────────────────────────────────────────────────────
export const storage = {
  /** Seed missing keys on first launch */
  init() {
    if (get(K.ownedPets, null) === null)          set(K.ownedPets, [defaultPet()])
    if (get(K.marbles, null) === null)             set(K.marbles, STARTING_MARBLES)
    if (get(K.achievements, null) === null)        set(K.achievements, [...DEFAULT_ACHIEVEMENTS])
    if (get(K.backpack, null) === null)            set(K.backpack, { ...DEFAULT_BACKPACK })
    if (get(K.unlockedCosmetics, null) === null)   set(K.unlockedCosmetics, ['none', 'default'])
    if (get(K.petLogs, null) === null) {
      set(K.petLogs, ['🎉 电子宠物入住成功！快去打弹珠赚取 🎟️ 点卡喂养它吧！'])
    }
  },

  getMarbles:      () => get(K.marbles, STARTING_MARBLES),
  setMarbles:      (v: number) => set(K.marbles, v),

  getScoreCards:   () => get(K.scoreCards, 0),
  setScoreCards:   (v: number) => set(K.scoreCards, v),

  getSessionScore: () => get(K.sessionScore, 0),
  setSessionScore: (v: number) => set(K.sessionScore, v),

  getStats:        () => get(K.stats, defaultStats()),
  setStats:        (v: ReturnType<typeof defaultStats>) => set(K.stats, v),

  getAchievements: () => get(K.achievements, [...DEFAULT_ACHIEVEMENTS]),
  setAchievements: (v: unknown[]) => set(K.achievements, v),

  getOwnedPets:    () => get(K.ownedPets, [defaultPet()]),
  setOwnedPets:    (v: unknown[]) => set(K.ownedPets, v),

  getActivePetId:  () => get(K.activePetId, 'boki_legacy'),
  setActivePetId:  (v: string) => set(K.activePetId, v),

  getIncubatorEggs:    () => get(K.incubatorEggs, [] as unknown[]),
  setIncubatorEggs:    (v: unknown[]) => set(K.incubatorEggs, v),

  getUnlockedCosmetics: () => get(K.unlockedCosmetics, ['none', 'default']),
  setUnlockedCosmetics: (v: string[]) => set(K.unlockedCosmetics, v),

  getBackpack:  () => get(K.backpack, { ...DEFAULT_BACKPACK }),
  setBackpack:  (v: Record<string, number>) => set(K.backpack, v),

  getPetLogs:   () => get(K.petLogs, [] as string[]),
  setPetLogs:   (v: string[]) => set(K.petLogs, v),

  resetAll() {
    wx.clearStorageSync()
    this.init()
  },
}
