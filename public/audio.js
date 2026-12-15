// All sounds are synthesised locally. Audio starts only after a user gesture.
const cues = {
  tick: [450],
  go: [900, 1350],
  coin: [988, 1319],
  lap: [587, 740, 880, 1175],
  finish: [523, 659, 784, 1047, 784, 1047, 1319],
  slip: [480, 360, 240, 170, 96],
  bump: [95, 61],
  turbo: [330, 494, 659, 988],
}

export class Audio {
  enabled = true

  unlock() {
    if (!this.enabled || !window.AudioContext) return
    if (!this.ctx) {
      const ctx = (this.ctx = new AudioContext())
      this.master = ctx.createGain()
      this.master.connect(ctx.destination)
      this.motor = ctx.createOscillator()
      this.motor.type = 'triangle'
      this.volume = ctx.createGain()
      this.volume.gain.value = 0
      this.motor.connect(this.volume).connect(this.master)
      this.motor.start()
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {})
  }

  toggle() {
    this.enabled = !this.enabled
    this.unlock()
    if (this.master) this.master.gain.value = Number(this.enabled)
    this.play('coin')
  }

  engine(speed) {
    if (!this.ctx) return
    const now = this.ctx.currentTime
    this.volume.gain.setTargetAtTime(speed > 0 ? 0.038 : 0, now, 0.05)
    this.motor.frequency.setTargetAtTime(40 + speed * 2 + (speed % 15) * 2, now, 0.08)
  }

  play(key) {
    if (!this.ctx || !this.enabled) return
    const ctx = this.ctx
    cues[key].forEach((freq, i) => {
      const tone = ctx.createOscillator()
      const volume = ctx.createGain()
      const at = ctx.currentTime + i * (key === 'finish' ? 0.13 : 0.07)
      tone.type = key === 'bump' ? 'sawtooth' : 'sine'
      tone.frequency.value = freq
      tone.connect(volume).connect(this.master)
      volume.gain.setValueAtTime(0, at)
      volume.gain.linearRampToValueAtTime(0.105, at + 0.01)
      volume.gain.exponentialRampToValueAtTime(0.0001, at + 0.32)
      tone.start(at)
      tone.stop(at + 0.33)
    })
  }
}
