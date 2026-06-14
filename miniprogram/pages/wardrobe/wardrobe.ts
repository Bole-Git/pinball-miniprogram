import {
  COSMETIC_ITEMS,
  CONSUMABLE_PRICES,
  CosmeticCategory,
} from '../../utils/constants'
import { OwnedPet, calcCharmDelta } from '../../utils/game-logic'
import { storage } from '../../utils/storage'

const CATEGORY_LABELS: Record<CosmeticCategory, string> = {
  headwear:   '👒 头饰',
  clothing:   '👕 服装',
  collar:     '📿 项圈',
  effect:     '✨ 特效',
  background: '🖼 背景',
}

const CATEGORIES: CosmeticCategory[] = ['headwear', 'clothing', 'collar', 'effect', 'background']

const CONSUMABLE_LIST = [
  { key: 'can',      emoji: '🥫', name: '高级罐头', price: CONSUMABLE_PRICES.can      },
  { key: 'soap',     emoji: '🧼', name: '洁净香皂', price: CONSUMABLE_PRICES.soap     },
  { key: 'toy',      emoji: '🧶', name: '毛线玩具', price: CONSUMABLE_PRICES.toy      },
  { key: 'energy',   emoji: '🧪', name: '精力水剂', price: CONSUMABLE_PRICES.energy   },
  { key: 'medicine', emoji: '💊', name: '理疗膏药', price: CONSUMABLE_PRICES.medicine },
]

Page({
  data: {
    scoreCards:      0,
    marbles:         0,
    dresserCategory: 'headwear' as CosmeticCategory,
    categoryTabs:    CATEGORIES.map(c => ({ key: c, label: CATEGORY_LABELS[c] })),
    cosmeticList:    [] as (typeof COSMETIC_ITEMS[number] & { owned: boolean; equipped: boolean })[],
    consumableList:  CONSUMABLE_LIST,
    backpack:        {} as Record<string, number>,
    activePetName:   '',
    activePetCharm:  10,
  },

  onLoad() { this._loadAll() },
  onShow() { this._loadAll() },

  _loadAll() {
    const sc        = storage.getScoreCards()
    const unlocked  = storage.getUnlockedCosmetics() as string[]
    const pets      = storage.getOwnedPets() as OwnedPet[]
    const activeId  = storage.getActivePetId()
    const activePet = pets.find(p => p.id === activeId) || pets[0]
    const cat       = (this.data as any).dresserCategory as CosmeticCategory

    const list = (COSMETIC_ITEMS as readonly typeof COSMETIC_ITEMS[number][])
      .filter(x => x.category === cat)
      .map(x => ({
        ...x,
        owned:    unlocked.includes(x.id),
        equipped: activePet ? (activePet as any)[x.category] === x.id : false,
      }))

    this.setData({
      scoreCards:     sc,
      marbles:        storage.getMarbles(),
      cosmeticList:   list,
      backpack:       storage.getBackpack(),
      activePetName:  activePet?.name ?? '',
      activePetCharm: activePet?.charm ?? 10,
    })
  },

  onSelectCategory(e: any) {
    this.setData({ dresserCategory: e.currentTarget.dataset.cat })
    this._loadAll()
  },

  onBuyCosmetic(e: any) {
    const id    = e.currentTarget.dataset.id as string
    const price = parseInt(e.currentTarget.dataset.price, 10)
    const sc    = storage.getScoreCards()
    if (sc < price) { wx.showToast({ title: `需要 ${price} 点卡 🎟️`, icon: 'none' }); return }
    const unlocked = storage.getUnlockedCosmetics() as string[]
    if (unlocked.includes(id)) { wx.showToast({ title: '已解锁！', icon: 'none' }); return }
    storage.setScoreCards(sc - price)
    storage.setUnlockedCosmetics([...unlocked, id])
    wx.showToast({ title: '解锁成功！🛍️', icon: 'none' })
    this._loadAll()
  },

  onEquipCosmetic(e: any) {
    const id       = e.currentTarget.dataset.id as string
    const category = e.currentTarget.dataset.category as CosmeticCategory
    const pets     = storage.getOwnedPets() as OwnedPet[]
    const activeId = storage.getActivePetId()
    const updated  = pets.map(p => {
      if (p.id !== activeId) return p
      const delta = calcCharmDelta((p as any)[category], id)
      return { ...p, [category]: id, charm: Math.max(10, p.charm + delta) }
    })
    storage.setOwnedPets(updated)
    wx.showToast({ title: '装备成功！', icon: 'none' })
    this._loadAll()
  },

  onUnequipCosmetic(e: any) {
    const category = e.currentTarget.dataset.category as CosmeticCategory
    const pets     = storage.getOwnedPets() as OwnedPet[]
    const activeId = storage.getActivePetId()
    const updated  = pets.map(p => {
      if (p.id !== activeId) return p
      const delta = calcCharmDelta((p as any)[category], 'none')
      return { ...p, [category]: 'none', charm: Math.max(10, p.charm + delta) }
    })
    storage.setOwnedPets(updated)
    wx.showToast({ title: '已脱下', icon: 'none' })
    this._loadAll()
  },

  onBuyConsumable(e: any) {
    const key   = e.currentTarget.dataset.key as string
    const price = (CONSUMABLE_PRICES as Record<string, number>)[key]
    const sc    = storage.getScoreCards()
    if (sc < price) { wx.showToast({ title: `需要 ${price} 点卡 🎟️`, icon: 'none' }); return }
    const bp = storage.getBackpack() as Record<string, number>
    storage.setScoreCards(sc - price)
    storage.setBackpack({ ...bp, [key]: (bp[key] ?? 0) + 1 })
    wx.showToast({ title: '已放入背包！', icon: 'none' })
    this._loadAll()
  },
})
