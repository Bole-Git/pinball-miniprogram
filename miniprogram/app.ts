import { storage } from './utils/storage'
import { OwnedPet } from './utils/game-logic'
import { audio } from './utils/audio'

const DECAY_INTERVAL_S = 45

App({
  onLaunch() {
    storage.init()
    audio.preload()
  },

  onShow() {
    const lastTs = wx.getStorageSync('app_last_ts') as number | ''
    if (lastTs) {
      const elapsedS = Math.floor((Date.now() - (lastTs as number)) / 1000)
      const decay    = Math.floor(elapsedS / DECAY_INTERVAL_S)
      if (decay > 0) {
        const pets    = storage.getOwnedPets() as OwnedPet[]
        const updated = pets.map(p => ({
          ...p,
          hunger:    Math.max(0, p.hunger    - decay),
          hygiene:   Math.max(0, p.hygiene   - decay),
          affection: Math.max(0, p.affection - decay),
        }))
        storage.setOwnedPets(updated)
      }
    }
    wx.setStorageSync('app_last_ts', Date.now())
  },

  onHide() {
    wx.setStorageSync('app_last_ts', Date.now())
  },
})
