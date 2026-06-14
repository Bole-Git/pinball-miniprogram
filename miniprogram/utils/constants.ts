// ── Physics ──────────────────────────────────────────────────────────────────
export const CANVAS_WIDTH = 380
export const CANVAS_HEIGHT = 540
export const BALL_RADIUS = 7
export const PLAYFIELD_WIDTH = 345
export const GRAVITY = 0.16
export const BOUNCE_RESTITUTION = 0.58
export const BUMPER_PUSH = 1.4
export const INITIAL_BALL_X = 362.5
export const INITIAL_BALL_Y = 485

// ── Economy ───────────────────────────────────────────────────────────────────
export const STARTING_MARBLES = 500
export const MIN_BET = 5
export const LOW_BALANCE_THRESHOLD = 10
export const LOW_BALANCE_GIFT = 150
export const MARBLES_PER_CARD = 35        // exchange: marbles → score card
export const SCORE_PER_CARD = 15          // win points → 1 card

// ── Pet decay ─────────────────────────────────────────────────────────────────
export const STAT_DECAY_INTERVAL_MS = 45_000
export const STAT_DECAY_PER_TICK = 1

// ── Multipliers & slot mapping ────────────────────────────────────────────────
export const MULTIPLIERS = [2, 4, 6, 8, 10] as const
export type Multiplier = typeof MULTIPLIERS[number]

/** 0-indexed slot indices that light up for each multiplier (12 slots total) */
export const LIT_SLOTS: Record<Multiplier, number[]> = {
  2:  [4, 5, 6, 7],
  4:  [3, 5, 8],
  6:  [2, 9],
  8:  [1, 10],
  10: [0, 11],
}

// ── Gacha ─────────────────────────────────────────────────────────────────────
export const EGG_COST: Record<'common' | 'rare' | 'neon', number> = {
  common: 5,
  rare:   8,
  neon:   12,
}

export const EGG_HATCH_TIME: Record<'common' | 'rare' | 'neon', number> = {
  common: 15,
  rare:   30,
  neon:   45,
}

export const MAX_INCUBATOR_SLOTS = 3

/** Cumulative rarity thresholds (0-100) for each egg type */
export const GACHA_WEIGHTS = {
  common: { N: 70, R: 95,  SR: 100, SSR: 100 },
  rare:   { N: 20, R: 60,  SR: 100, SSR: 100 },
  neon:   { N: 0,  R: 40,  SR: 85,  SSR: 100 },
} as const

// ── Combat ────────────────────────────────────────────────────────────────────
export const MAX_BATTLE_ROUNDS = 8
export const BATTLE_ROUND_INTERVAL_MS = 1200
export const COMBAT_STAMINA_COST = 20
export const TRAINING_STAMINA_COST = 15
export const XP_WIN = 30
export const XP_LOSE = 10
export const XP_PER_LEVEL_FACTOR = 20   // xpNeeded = level * factor

// ── Pet templates ─────────────────────────────────────────────────────────────
export const PET_TEMPLATES = [
  { id: 'nomi',       name: '糯米团',   emoji: '🍡', rarity: 'N'   as const, baseStr: 8,  baseAgi: 6,  baseInt: 4,  baseVit: 15, baseLuk: 5  },
  { id: 'bombie',     name: '蹦蹦兽',   emoji: '🐰', rarity: 'N'   as const, baseStr: 7,  baseAgi: 14, baseInt: 5,  baseVit: 6,  baseLuk: 6  },
  { id: 'pupu',       name: '噗噗鸭',   emoji: '🦆', rarity: 'N'   as const, baseStr: 5,  baseAgi: 5,  baseInt: 5,  baseVit: 8,  baseLuk: 15 },
  { id: 'hairball',   name: '毛球怪',   emoji: '👾', rarity: 'R'   as const, baseStr: 9,  baseAgi: 7,  baseInt: 5,  baseVit: 16, baseLuk: 5  },
  { id: 'gulu',       name: '咕噜猫',   emoji: '🐱', rarity: 'R'   as const, baseStr: 10, baseAgi: 15, baseInt: 8,  baseVit: 8,  baseLuk: 7  },
  { id: 'lizard',     name: '小火蜥',   emoji: '🦎', rarity: 'R'   as const, baseStr: 16, baseAgi: 9,  baseInt: 6,  baseVit: 10, baseLuk: 4  },
  { id: 'glassy',     name: '玻璃兔',   emoji: '🐇', rarity: 'R'   as const, baseStr: 5,  baseAgi: 8,  baseInt: 16, baseVit: 7,  baseLuk: 8  },
  { id: 'neonfox',    name: '霓虹狐',   emoji: '🦊', rarity: 'SR'  as const, baseStr: 12, baseAgi: 18, baseInt: 17, baseVit: 10, baseLuk: 11 },
  { id: 'steelbear',  name: '钢牙熊',   emoji: '🐻', rarity: 'SR'  as const, baseStr: 22, baseAgi: 10, baseInt: 8,  baseVit: 18, baseLuk: 8  },
  { id: 'jelly',      name: '星星水母', emoji: '🪼', rarity: 'SR'  as const, baseStr: 10, baseAgi: 11, baseInt: 22, baseVit: 11, baseLuk: 10 },
  { id: 'money',      name: '招财貘',   emoji: '🐘', rarity: 'SR'  as const, baseStr: 11, baseAgi: 10, baseInt: 10, baseVit: 11, baseLuk: 24 },
  { id: 'lunarcat',   name: '月影猫',   emoji: '🐈‍⬛', rarity: 'SSR' as const, baseStr: 18, baseAgi: 26, baseInt: 15, baseVit: 15, baseLuk: 20 },
  { id: 'voltdragon', name: '电光龙',   emoji: '🐉', rarity: 'SSR' as const, baseStr: 28, baseAgi: 24, baseInt: 14, baseVit: 18, baseLuk: 12 },
  { id: 'whale',      name: '宝石鲸',   emoji: '🐳', rarity: 'SSR' as const, baseStr: 16, baseAgi: 14, baseInt: 28, baseVit: 28, baseLuk: 10 },
] as const

export type PetRarity = 'N' | 'R' | 'SR' | 'SSR'
export type PetTemplate = typeof PET_TEMPLATES[number]

// ── NPC opponents ─────────────────────────────────────────────────────────────
export const OPPONENTS = [
  { id: 'op_nomi',   name: '野生糯米团', emoji: '🍡', level: 1,  baseStr: 7,  baseAgi: 5,  baseInt: 4,  baseVit: 11, baseLuk: 4  },
  { id: 'op_gulu',   name: '快活小橘猫', emoji: '🐱', level: 4,  baseStr: 12, baseAgi: 16, baseInt: 8,  baseVit: 12, baseLuk: 8  },
  { id: 'op_lizard', name: '暴躁火蜥蜴', emoji: '🦎', level: 9,  baseStr: 22, baseAgi: 15, baseInt: 10, baseVit: 20, baseLuk: 6  },
  { id: 'op_bear',   name: '钢铁泰坦熊', emoji: '🐻', level: 16, baseStr: 38, baseAgi: 14, baseInt: 12, baseVit: 35, baseLuk: 12 },
  { id: 'op_dragon', name: '虚空九界龙', emoji: '🐉', level: 25, baseStr: 55, baseAgi: 48, baseInt: 42, baseVit: 50, baseLuk: 22 },
] as const

// ── Cosmetics ─────────────────────────────────────────────────────────────────
export const COSMETIC_ITEMS = [
  { id: 'crown',      name: '皇家金冠', emoji: '👑', category: 'headwear'   as const, price: 8,  charmBonus: 15 },
  { id: 'ribbon',     name: '少女红结', emoji: '🎀', category: 'headwear'   as const, price: 3,  charmBonus: 5  },
  { id: 'cap',        name: '街头潮帽', emoji: '🧢', category: 'headwear'   as const, price: 4,  charmBonus: 8  },
  { id: 'halo',       name: '天使光环', emoji: '😇', category: 'headwear'   as const, price: 12, charmBonus: 25 },
  { id: 'cape',       name: '华贵斗篷', emoji: '🧥', category: 'clothing'   as const, price: 8,  charmBonus: 15 },
  { id: 'apron',      name: '工作围裙', emoji: '🎽', category: 'clothing'   as const, price: 4,  charmBonus: 8  },
  { id: 'suit',       name: '暗影服',   emoji: '🥋', category: 'clothing'   as const, price: 10, charmBonus: 20 },
  { id: 'armor',      name: '神话重甲', emoji: '🛡️', category: 'clothing'   as const, price: 16, charmBonus: 35 },
  { id: 'bell',       name: '招财金铃', emoji: '🔔', category: 'collar'     as const, price: 3,  charmBonus: 6  },
  { id: 'gem',        name: '源石项圈', emoji: '💎', category: 'collar'     as const, price: 8,  charmBonus: 18 },
  { id: 'sparkles',   name: '璀璨爱心', emoji: '✨', category: 'effect'     as const, price: 6,  charmBonus: 12 },
  { id: 'bubble',     name: '上升气泡', emoji: '🫧', category: 'effect'     as const, price: 4,  charmBonus: 8  },
  { id: 'flame',      name: '魔骸幽火', emoji: '🔥', category: 'effect'     as const, price: 10, charmBonus: 22 },
  { id: 'cyber_room', name: '赛博空间', emoji: '🚀', category: 'background' as const, price: 8,  charmBonus: 15 },
  { id: 'arcade',     name: '复古电玩', emoji: '🎰', category: 'background' as const, price: 10, charmBonus: 20 },
  { id: 'beach',      name: '阳光沙滩', emoji: '🏖️', category: 'background' as const, price: 12, charmBonus: 25 },
] as const

export type CosmeticCategory = 'headwear' | 'clothing' | 'collar' | 'effect' | 'background'

// ── Consumables ───────────────────────────────────────────────────────────────
export const CONSUMABLE_PRICES: Record<string, number> = {
  can: 1, soap: 1, toy: 1, energy: 2, medicine: 2,
}
export const DEFAULT_BACKPACK = { can: 3, soap: 3, toy: 3, energy: 1, medicine: 1 }

// ── Achievements ──────────────────────────────────────────────────────────────
export const DEFAULT_ACHIEVEMENTS = [
  { id: 'first_launch',   title: '初试身手', desc: '发射首枚物理弹珠',              unlocked: false },
  { id: 'heavy_stake',    title: '豪赌巨头', desc: '单局投入超过100颗弹珠',         unlocked: false },
  { id: 'mid_win',        title: '黄金翻倍', desc: '落入 6倍 或以上奖励槽',         unlocked: false },
  { id: 'jackpot_ten',    title: '命运十倍', desc: '成功命中 10倍 终极奖励槽',      unlocked: false },
  { id: 'tycoon',         title: '千珠大亨', desc: '拥有累积超过 1000 颗弹珠',      unlocked: false },
  { id: 'comeback',       title: '绝地反击', desc: '在剩余弹珠低于 15 颗时赢回奖励',unlocked: false },
  { id: 'card_collector', title: '集卡大师', desc: '单局获得 3 张或以上积分卡',     unlocked: false },
  { id: 'pet_levelup',    title: '初现锋芒', desc: '电子宠物等级达到 3 级',         unlocked: false },
  { id: 'pet_perfect',    title: '皇家护理', desc: '宠物饱食、清洁与亲密度全达100', unlocked: false },
] as const
