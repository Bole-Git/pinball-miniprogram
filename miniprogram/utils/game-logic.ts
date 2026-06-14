import {
  LIT_SLOTS,
  Multiplier,
  MULTIPLIERS,
  XP_PER_LEVEL_FACTOR,
  PET_TEMPLATES,
  GACHA_WEIGHTS,
  OPPONENTS,
  MAX_BATTLE_ROUNDS,
  COSMETIC_ITEMS,
  SCORE_PER_CARD,
} from './constants'

// ── Types ─────────────────────────────────────────────────────────────────────
export interface OwnedPet {
  id: string
  templateId: string
  name: string
  rarity: 'N' | 'R' | 'SR' | 'SSR'
  level: number
  xp: number
  hunger: number
  hygiene: number
  affection: number
  stamina: number
  health: number
  str: number
  agi: number
  int: number
  vit: number
  luk: number
  charm: number
  headwear: string
  clothing: string
  collar: string
  effect: string
  background: string
}

export interface BattleRound {
  log: string[]
  playerHp: number
  enemyHp: number
}

export interface BattleResult {
  won: boolean
  rounds: BattleRound[]
  xpGained: number
  cardsGained: number
}

// ── Combat power ──────────────────────────────────────────────────────────────
export const calcCombatPower = (pet: OwnedPet): number => {
  const raw = pet.str * 1.2 + pet.agi * 1.1 + pet.int * 1.1 + pet.vit * 1.0 + pet.luk * 0.8
  return Math.round(raw + pet.level * 5 + pet.charm * 0.5)
}

// ── XP / levelling ────────────────────────────────────────────────────────────
export const calcXpNeeded = (level: number): number => level * XP_PER_LEVEL_FACTOR

export const applyXpGain = (
  currentLevel: number,
  currentXp: number,
  xpAmount: number,
): { level: number; xp: number; levelsGained: number } => {
  let level = currentLevel
  let xp = currentXp + xpAmount
  let levelsGained = 0

  while (xp >= calcXpNeeded(level)) {
    xp -= calcXpNeeded(level)
    level++
    levelsGained++
  }

  return { level, xp, levelsGained }
}

// ── Pinball slot resolution ───────────────────────────────────────────────────
export const rollMultiplier = (): Multiplier =>
  MULTIPLIERS[Math.floor(Math.random() * MULTIPLIERS.length)]

export const resolveSlot = (ballX: number, playfieldWidth: number): number =>
  Math.max(0, Math.min(11, Math.floor(ballX / (playfieldWidth / 12))))

export const evaluateLanding = (
  slot: number,
  multiplier: Multiplier,
  bet: number,
): { won: boolean; marbles: number; cards: number } => {
  if (!LIT_SLOTS[multiplier].includes(slot)) return { won: false, marbles: 0, cards: 0 }
  const marbles = bet * multiplier
  return { won: true, marbles, cards: Math.floor(marbles / SCORE_PER_CARD) }
}

// ── Gacha hatching ────────────────────────────────────────────────────────────
export type EggType = 'common' | 'rare' | 'neon'

const rarityFromRoll = (eggType: EggType): 'N' | 'R' | 'SR' | 'SSR' => {
  const w = GACHA_WEIGHTS[eggType]
  const r = Math.random() * 100
  if (r < w.N) return 'N'
  if (r < w.R) return 'R'
  if (r < w.SR) return 'SR'
  return 'SSR'
}

export const hatchEgg = (eggType: EggType, petId: string): OwnedPet => {
  const rarity = rarityFromRoll(eggType)
  const pool = PET_TEMPLATES.filter(t => t.rarity === rarity)
  const src = pool.length > 0 ? pool : [...PET_TEMPLATES]
  const chosen = src[Math.floor(Math.random() * src.length)]

  return {
    id: petId,
    templateId: chosen.id,
    name: chosen.name,
    rarity: chosen.rarity,
    level: 1, xp: 0,
    hunger: 80, hygiene: 80, affection: 80,
    stamina: 100, health: 100,
    str: chosen.baseStr, agi: chosen.baseAgi,
    int: chosen.baseInt, vit: chosen.baseVit, luk: chosen.baseLuk,
    charm: 10,
    headwear: 'none', clothing: 'none', collar: 'none',
    effect: 'none', background: 'default',
  }
}

// ── Battle simulation ─────────────────────────────────────────────────────────
export const simulateBattle = (pet: OwnedPet, opponentId: string): BattleResult => {
  const opp = OPPONENTS.find(o => o.id === opponentId)
  if (!opp) return { won: false, rounds: [], xpGained: 0, cardsGained: 0 }

  let playerHp = pet.vit * 12 + pet.level * 25
  let enemyHp  = opp.baseVit * 11 + opp.level * 20
  const rounds: BattleRound[] = []

  for (let round = 1; round <= MAX_BATTLE_ROUNDS; round++) {
    if (playerHp <= 0 || enemyHp <= 0) break

    const log: string[] = [`⚔️ 第 ${round} 回合:`]
    const playerSpeed = pet.agi + Math.random() * pet.luk * 0.5
    const enemySpeed  = opp.baseAgi + Math.random() * opp.baseLuk * 0.5

    if (playerSpeed >= enemySpeed) {
      const isCrit    = Math.random() * 100 < pet.luk
      const skillMult = Math.random() * 100 < pet.int ? 1.5 : 1.0
      let pDmg = Math.round((pet.str * 1.1 + pet.level * 1.5) * skillMult * (isCrit ? 1.8 : 1.0))
      pDmg = Math.max(3, pDmg - Math.round(opp.baseVit * 0.4))
      enemyHp = Math.max(0, enemyHp - pDmg)
      log.push(`✦ [${pet.name}] ${skillMult > 1 ? '💥 奥术冲击' : '🐾 撞击'}${isCrit ? ' 💀暴击' : ''} → 敌方 -${pDmg}`)

      if (enemyHp > 0) {
        let eDmg = Math.round((opp.baseStr + opp.level * 1.2) * (Math.random() < 0.15 ? 1.5 : 1.0))
        eDmg = Math.max(2, eDmg - Math.round(pet.vit * 0.4))
        playerHp = Math.max(0, playerHp - eDmg)
        log.push(`✦ [${opp.name}] 撕咬 → 己方 -${eDmg}`)
      }
    } else {
      let eDmg = Math.round((opp.baseStr + opp.level * 1.2) * (Math.random() < 0.15 ? 1.5 : 1.0))
      eDmg = Math.max(2, eDmg - Math.round(pet.vit * 0.4))
      playerHp = Math.max(0, playerHp - eDmg)
      log.push(`✦ [${opp.name}] 突袭 → 己方 -${eDmg}`)

      if (playerHp > 0) {
        const isCrit    = Math.random() * 100 < pet.luk
        const skillMult = Math.random() * 100 < pet.int ? 1.5 : 1.0
        let pDmg = Math.round((pet.str * 1.1 + pet.level * 1.5) * skillMult * (isCrit ? 1.8 : 1.0))
        pDmg = Math.max(3, pDmg - Math.round(opp.baseVit * 0.4))
        enemyHp = Math.max(0, enemyHp - pDmg)
        log.push(`✦ [${pet.name}] ${skillMult > 1 ? '🔥 爆裂爪' : '🐾 反击'}${isCrit ? ' 💀致命' : ''} → 敌方 -${pDmg}`)
      }
    }

    rounds.push({ log, playerHp, enemyHp })
  }

  const won = playerHp > 0 && (enemyHp <= 0 || playerHp > enemyHp)
  const cardsGained = won ? (opp.level >= 15 ? 4 : opp.level >= 5 ? 2 : 1) : 0

  return { won, rounds, xpGained: won ? 30 : 10, cardsGained }
}

// ── Cosmetic charm delta ──────────────────────────────────────────────────────
export const calcCharmDelta = (oldId: string, newId: string): number => {
  const oldItem = COSMETIC_ITEMS.find(x => x.id === oldId)
  const newItem = COSMETIC_ITEMS.find(x => x.id === newId)
  return (newItem?.charmBonus ?? 0) - (oldItem?.charmBonus ?? 0)
}
