import { storage } from './storage'

export interface Achievement {
  id: string
  title: string
  desc: string
  unlocked: boolean
}

/** Returns the achievement if it was newly unlocked, or null if already unlocked / not triggered. */
export function triggerUnlockAchievement(id: string): Achievement | null {
  const list = storage.getAchievements() as Achievement[]
  const idx  = list.findIndex(a => a.id === id)
  if (idx === -1 || list[idx].unlocked) return null

  list[idx] = { ...list[idx], unlocked: true }
  storage.setAchievements(list)
  return list[idx]
}

/** Check condition-based achievements after a pinball round; returns newly unlocked ones. */
export function checkPinballAchievements(ctx: {
  bet:          number
  marbles:      number      // balance AFTER settling
  won:          boolean
  multiplier:   number
  cards:        number      // cards earned this round
  totalSpins:   number      // cumulative spin count
  prevMarbles:  number      // balance BEFORE this round
}): Achievement[] {
  const newly: Achievement[] = []
  const unlock = (id: string) => {
    const a = triggerUnlockAchievement(id)
    if (a) newly.push(a)
  }

  if (ctx.totalSpins === 1)                    unlock('first_launch')
  if (ctx.bet >= 100)                          unlock('heavy_stake')
  if (ctx.won && ctx.multiplier >= 6)          unlock('mid_win')
  if (ctx.won && ctx.multiplier === 10)        unlock('jackpot_ten')
  if (ctx.marbles >= 1000)                     unlock('tycoon')
  if (ctx.won && ctx.prevMarbles < 15)         unlock('comeback')
  if (ctx.cards >= 3)                          unlock('card_collector')

  return newly
}

/** Check pet-related achievements; returns newly unlocked ones. */
export function checkPetAchievements(ctx: {
  level?:     number
  hunger?:    number
  hygiene?:   number
  affection?: number
}): Achievement[] {
  const newly: Achievement[] = []
  const unlock = (id: string) => {
    const a = triggerUnlockAchievement(id)
    if (a) newly.push(a)
  }

  if (ctx.level !== undefined && ctx.level >= 3)                          unlock('pet_levelup')
  if (ctx.hunger === 100 && ctx.hygiene === 100 && ctx.affection === 100) unlock('pet_perfect')

  return newly
}
