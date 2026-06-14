type AudioKey = 'peg' | 'bumper' | 'win' | 'bigwin' | 'lose' | 'click'

const AUDIO_FILES: Record<AudioKey, string> = {
  peg:    '/assets/audio/peg.mp3',
  bumper: '/assets/audio/bumper.mp3',
  win:    '/assets/audio/win.mp3',
  bigwin: '/assets/audio/bigwin.mp3',
  lose:   '/assets/audio/lose.mp3',
  click:  '/assets/audio/click.mp3',
}

// One InnerAudioContext per sound; created once in preload() and reused.
const _ctx: Partial<Record<AudioKey, WechatMiniprogram.InnerAudioContext>> = {}
let _soundEnabled = true

export const audio = {
  /** Call once in App.onLaunch() to pre-create all contexts. */
  preload() {
    (Object.keys(AUDIO_FILES) as AudioKey[]).forEach(key => {
      const ctx = wx.createInnerAudioContext()
      ctx.src = AUDIO_FILES[key]
      ctx.volume = 1
      _ctx[key] = ctx
    })
  },

  _play(key: AudioKey) {
    if (!_soundEnabled) return
    const ctx = _ctx[key]
    if (!ctx) return
    // Seek to 0 so rapid re-triggers restart cleanly
    ctx.seek(0)
    ctx.play()
  },

  playPeg()               { this._play('peg') },
  playBumper()            { this._play('bumper') },
  playWin(isBig: boolean) { this._play(isBig ? 'bigwin' : 'win') },
  playLose()              { this._play('lose') },
  playClick()             { this._play('click') },

  toggleSound() {
    _soundEnabled = !_soundEnabled
    return _soundEnabled
  },

  isSoundEnabled() {
    return _soundEnabled
  },
}
