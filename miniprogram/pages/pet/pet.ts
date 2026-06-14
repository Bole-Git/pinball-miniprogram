import {
  PET_TEMPLATES,
  OPPONENTS,
  TRAINING_STAMINA_COST,
  COMBAT_STAMINA_COST,
  BATTLE_ROUND_INTERVAL_MS,
} from '../../utils/constants'
import {
  OwnedPet,
  calcCombatPower,
  applyXpGain,
  simulateBattle,
} from '../../utils/game-logic'
import { storage } from '../../utils/storage'

const petEmoji = (pet: OwnedPet): string => {
  const t = PET_TEMPLATES.find(x => x.id === pet.templateId)
  return t ? t.emoji : '🐾'
}

const xpNeeded = (level: number) => level * 20

type EnrichedPet = OwnedPet & { emoji: string; xpNeeded: number; combatPower: number }

const enrich = (p: OwnedPet): EnrichedPet => ({
  ...p,
  emoji:       petEmoji(p),
  xpNeeded:    xpNeeded(p.level),
  combatPower: calcCombatPower(p),
})

Page({
  _battleTimer:    null as ReturnType<typeof setInterval> | null,
  _battleRounds:   [] as { log: string[]; playerHp: number; enemyHp: number }[],
  _battleRoundIdx: 0,
  _battleWon:      false,
  _battleXp:       0,
  _battleCards:    0,
  _battleOppName:  '',

  data: {
    scoreCards:        0,
    marbles:           0,
    ownedPets:         [] as EnrichedPet[],
    activePetId:       '',
    pet:               null as EnrichedPet | null,
    petTab:            'care',
    isRenaming:        false,
    tempName:          '',
    backpack:          {} as Record<string, number>,
    opponents:         OPPONENTS.map(o => ({
      id:    o.id,
      name:  o.name,
      emoji: o.emoji,
      level: o.level,
      power: Math.round(o.baseStr * 1.5 + o.baseVit * 2.0),
    })),
    combatActive:      false,
    combatLogs:        [] as string[],
    combatHpPlayer:    0,
    combatHpMaxPlayer: 0,
    combatHpEnemy:     0,
    combatHpMaxEnemy:  0,
    combatDone:        false,
    petLogs:           [] as string[],
  },

  onLoad()   { this._loadAll() },
  onShow()   { this._loadAll() },
  onHide()   { if (this._battleTimer) { clearInterval(this._battleTimer); this._battleTimer = null } },
  onUnload() { if (this._battleTimer) { clearInterval(this._battleTimer); this._battleTimer = null } },

  _loadAll() {
    const pets     = (storage.getOwnedPets() as OwnedPet[]).map(enrich)
    const activeId = storage.getActivePetId()
    const active   = pets.find(p => p.id === activeId) || pets[0]
    this.setData({
      ownedPets:   pets,
      activePetId: active?.id ?? '',
      pet:         active ?? null,
      backpack:    storage.getBackpack(),
      scoreCards:  storage.getScoreCards(),
      marbles:     storage.getMarbles(),
      petLogs:     storage.getPetLogs() as string[],
    })
  },

  _saveActivePet(fn: (p: OwnedPet) => OwnedPet) {
    const id   = this.data.activePetId
    const pets = (storage.getOwnedPets() as OwnedPet[]).map(p => p.id === id ? fn(p) : p)
    storage.setOwnedPets(pets)
    this._loadAll()
  },

  _addLog(msg: string) {
    const logs = [msg, ...(storage.getPetLogs() as string[]).slice(0, 15)]
    storage.setPetLogs(logs)
    this.setData({ petLogs: logs })
  },

  _applyXp(amount: number) {
    const id  = this.data.activePetId
    const pet = (storage.getOwnedPets() as OwnedPet[]).find(p => p.id === id)
    if (!pet) return
    const { level, xp, levelsGained } = applyXpGain(pet.level, pet.xp, amount)
    this._saveActivePet(p => ({
      ...p, level, xp,
      str: p.str + levelsGained * 2, agi: p.agi + levelsGained * 2,
      int: p.int + levelsGained * 2, vit: p.vit + levelsGained * 2,
      luk: p.luk + levelsGained * 2,
    }))
    if (levelsGained > 0) this._addLog(`✨ ${pet.name} 升到 Lv.${level}！属性全 +${levelsGained * 2}`)
  },

  // ── Pet switch ────────────────────────────────────────────────────────────────
  onSwitchPet(e: any) {
    const id = e.currentTarget.dataset.id as string
    storage.setActivePetId(id)
    const p = (this.data.ownedPets as EnrichedPet[]).find(x => x.id === id)
    this._addLog(`🔄 召唤 ${p?.name} 成为主战宠！`)
    this._loadAll()
  },

  // ── Tabs ─────────────────────────────────────────────────────────────────────
  onTabCare()       { this.setData({ petTab: 'care' }) },
  onTabAttributes() { this.setData({ petTab: 'attributes' }) },
  onTabCombat()     { this.setData({ petTab: 'combat' }) },

  // ── Rename ────────────────────────────────────────────────────────────────────
  onStartRename() { this.setData({ isRenaming: true, tempName: (this.data.pet as any)?.name ?? '' }) },
  onNameInput(e: any) { this.setData({ tempName: e.detail.value }) },
  onConfirmRename() {
    const name = (this.data.tempName as string).trim()
    if (!name) return
    this._saveActivePet(p => ({ ...p, name }))
    this._addLog(`✏️ 宠物更名为「${name}」`)
    this.setData({ isRenaming: false })
  },
  onCancelRename() { this.setData({ isRenaming: false }) },

  // ── Care ──────────────────────────────────────────────────────────────────────
  onFeedPet() {
    const bp  = this.data.backpack as Record<string, number>
    const sc  = this.data.scoreCards as number
    const pet = this.data.pet as EnrichedPet | null
    if (!pet) return
    if (bp.can > 0) {
      storage.setBackpack({ ...bp, can: bp.can - 1 })
      this._saveActivePet(p => ({ ...p, hunger: Math.min(100, p.hunger + 25) }))
      this._applyXp(8)
      this._addLog(`🥫 喂食罐头，${pet.name} 饱食度 +25，XP +8`)
    } else if (sc >= 1) {
      storage.setScoreCards(sc - 1)
      this._saveActivePet(p => ({ ...p, hunger: Math.min(100, p.hunger + 25) }))
      this._applyXp(10)
      this._addLog(`🥫 扣 1 点卡喂食，${pet.name} 饱食度 +25，XP +10`)
    } else { wx.showToast({ title: '罐头和点卡不足！', icon: 'none' }) }
  },

  onWashPet() {
    const bp  = this.data.backpack as Record<string, number>
    const sc  = this.data.scoreCards as number
    const pet = this.data.pet as EnrichedPet | null
    if (!pet) return
    if (bp.soap > 0) {
      storage.setBackpack({ ...bp, soap: bp.soap - 1 })
      this._saveActivePet(p => ({ ...p, hygiene: Math.min(100, p.hygiene + 25) }))
      this._applyXp(8)
      this._addLog(`🧼 洗澡，${pet.name} 清洁度 +25，XP +8`)
    } else if (sc >= 1) {
      storage.setScoreCards(sc - 1)
      this._saveActivePet(p => ({ ...p, hygiene: Math.min(100, p.hygiene + 25) }))
      this._applyXp(10)
      this._addLog(`🧼 扣 1 点卡洗澡，${pet.name} 清洁度 +25，XP +10`)
    } else { wx.showToast({ title: '香皂和点卡不足！', icon: 'none' }) }
  },

  onPlayWithPet() {
    const bp  = this.data.backpack as Record<string, number>
    const sc  = this.data.scoreCards as number
    const pet = this.data.pet as EnrichedPet | null
    if (!pet) return
    if (bp.toy > 0) {
      storage.setBackpack({ ...bp, toy: bp.toy - 1 })
      this._saveActivePet(p => ({ ...p, affection: Math.min(100, p.affection + 25) }))
      this._applyXp(8)
      this._addLog(`🧶 玩耍，${pet.name} 亲密度 +25，XP +8`)
    } else if (sc >= 1) {
      storage.setScoreCards(sc - 1)
      this._saveActivePet(p => ({ ...p, affection: Math.min(100, p.affection + 25) }))
      this._applyXp(10)
      this._addLog(`🧶 扣 1 点卡玩耍，${pet.name} 亲密度 +25，XP +10`)
    } else { wx.showToast({ title: '玩具和点卡不足！', icon: 'none' }) }
  },

  onUseEnergy() {
    const bp  = this.data.backpack as Record<string, number>
    const sc  = this.data.scoreCards as number
    const pet = this.data.pet as EnrichedPet | null
    if (!pet) return
    if (bp.energy > 0) {
      storage.setBackpack({ ...bp, energy: bp.energy - 1 })
      this._saveActivePet(p => ({ ...p, stamina: Math.min(100, p.stamina + 50) }))
      this._addLog(`🧪 精力水，${pet.name} 精力 +50`)
    } else if (sc >= 2) {
      storage.setScoreCards(sc - 2)
      this._saveActivePet(p => ({ ...p, stamina: Math.min(100, p.stamina + 50) }))
      this._addLog(`🧪 扣 2 点卡购精力水，${pet.name} 精力 +50`)
    } else { wx.showToast({ title: '精力水和点卡不足！', icon: 'none' }) }
  },

  onUseMedicine() {
    const bp  = this.data.backpack as Record<string, number>
    const sc  = this.data.scoreCards as number
    const pet = this.data.pet as EnrichedPet | null
    if (!pet) return
    if (bp.medicine > 0) {
      storage.setBackpack({ ...bp, medicine: bp.medicine - 1 })
      this._saveActivePet(p => ({ ...p, health: Math.min(100, p.health + 40) }))
      this._addLog(`💊 理疗药，${pet.name} 健康 +40`)
    } else if (sc >= 2) {
      storage.setScoreCards(sc - 2)
      this._saveActivePet(p => ({ ...p, health: Math.min(100, p.health + 40) }))
      this._addLog(`💊 扣 2 点卡购理疗药，${pet.name} 健康 +40`)
    } else { wx.showToast({ title: '理疗药和点卡不足！', icon: 'none' }) }
  },

  onSleepPet() {
    const pet = this.data.pet as EnrichedPet | null
    if (!pet) return
    this._saveActivePet(p => ({ ...p, stamina: 100 }))
    this._addLog(`💤 ${pet.name} 睡觉，精力回满 100%`)
  },

  // ── Training ─────────────────────────────────────────────────────────────────
  onTrain(e: any) {
    const attr = e.currentTarget.dataset.attr as 'str' | 'agi' | 'int' | 'vit' | 'luk'
    const pet  = this.data.pet as EnrichedPet | null
    const sc   = this.data.scoreCards as number
    if (!pet) return
    if (pet.stamina < TRAINING_STAMINA_COST) {
      wx.showToast({ title: `精力不足 (需 ${TRAINING_STAMINA_COST})`, icon: 'none' }); return
    }
    if (sc < 1) {
      wx.showToast({ title: '需要 1 张点卡 🎟️', icon: 'none' }); return
    }
    storage.setScoreCards(sc - 1)
    this._saveActivePet(p => ({
      ...p,
      stamina: p.stamina - TRAINING_STAMINA_COST,
      [attr]:  (p as any)[attr] + 2,
    }))
    this._applyXp(15)
    const labels: Record<string, string> = {
      str: '💪 力量', agi: '💨 敏捷', int: '🧠 智力', vit: '🧱 体力', luk: '🍀 幸运',
    }
    this._addLog(`${labels[attr]}训练：${pet.name} ${attr.toUpperCase()} +2，精力 -${TRAINING_STAMINA_COST}，XP +15`)
  },

  // ── Auto battle ──────────────────────────────────────────────────────────────
  onStartBattle(e: any) {
    const oppId = e.currentTarget.dataset.id as string
    const pet   = this.data.pet as EnrichedPet | null
    if (!pet || this.data.combatActive) return
    if (pet.stamina < COMBAT_STAMINA_COST) {
      wx.showToast({ title: `精力不足 (需 ${COMBAT_STAMINA_COST})`, icon: 'none' }); return
    }

    const opp = OPPONENTS.find(o => o.id === oppId)!
    const initPlayerHp = pet.vit * 12 + pet.level * 25
    const initEnemyHp  = opp.baseVit * 11 + opp.level * 20

    this._saveActivePet(p => ({ ...p, stamina: p.stamina - COMBAT_STAMINA_COST }))

    const result = simulateBattle(pet, oppId)
    this._battleRounds   = result.rounds
    this._battleRoundIdx = 0
    this._battleWon      = result.won
    this._battleXp       = result.xpGained
    this._battleCards    = result.cardsGained
    this._battleOppName  = opp.name

    this.setData({
      combatActive:      true,
      combatDone:        false,
      combatLogs:        [
        `⚔️ 对决开始！`,
        `🏟️ ${pet.name} [战力:${calcCombatPower(pet)}] vs ${opp.name} [Lv.${opp.level}]`,
      ],
      combatHpPlayer:    initPlayerHp,
      combatHpMaxPlayer: initPlayerHp,
      combatHpEnemy:     initEnemyHp,
      combatHpMaxEnemy:  initEnemyHp,
    })

    if (this._battleTimer) clearInterval(this._battleTimer)
    this._battleTimer = setInterval(() => {
      if (this._battleRoundIdx >= this._battleRounds.length) {
        clearInterval(this._battleTimer!)
        this._battleTimer = null
        this._finishBattle()
        return
      }
      const round = this._battleRounds[this._battleRoundIdx++]
      this.setData({
        combatLogs:    [...(this.data.combatLogs as string[]), ...round.log],
        combatHpPlayer: round.playerHp,
        combatHpEnemy:  round.enemyHp,
      })
    }, BATTLE_ROUND_INTERVAL_MS)
  },

  _finishBattle() {
    const won   = this._battleWon
    const xp    = this._battleXp
    const cards = this._battleCards
    const pet   = this.data.pet as EnrichedPet | null
    const sc    = this.data.scoreCards as number

    const finalLogs = [...(this.data.combatLogs as string[])]
    if (won) {
      finalLogs.push(`🏆 ${pet?.name} 获胜！`, `🎁 点卡 +${cards}，XP +${xp}`)
      storage.setScoreCards(sc + cards)
    } else {
      finalLogs.push(`😭 ${pet?.name} 惜败…`, `🎁 安慰奖 XP +${xp}`)
    }
    this.setData({ combatLogs: finalLogs, combatDone: true })

    this._addLog(
      won
        ? `🎉 胜利！击败 ${this._battleOppName}，点卡 +${cards}，XP +${xp}`
        : `🥊 惜败 ${this._battleOppName}，XP +${xp}`
    )
    this._applyXp(xp)

    setTimeout(() => {
      this.setData({ combatActive: false, combatDone: false })
      this._loadAll()
    }, 2500)
  },
})
