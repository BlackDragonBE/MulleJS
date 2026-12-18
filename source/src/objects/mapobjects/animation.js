'use strict'

// Director advances once per driving tick, including repeated frames and Dummy holds.
class ObjectAnimation {
  constructor (sprite) {
    this.sprite = sprite
    const frames = sprite.def.FrameList
    this.lists = frames[sprite.opt.Direction || 1] || frames
  }

  show (member) {
    if (member === this.member) return
    this.member = member
    this.sprite.visible = member !== 'Dummy'
    if (this.sprite.visible) this.sprite.setDirectorMember('CDDATA.CXT', member)
  }

  play (name, next) {
    const frames = Array.isArray(name) ? name : this.lists[name]
    if (!frames || !frames.length) return
    this.frames = frames
    this.index = 0
    this.next = next
    this.show(frames[0])
  }

  step () {
    if (!this.frames || (this.frames.length === 1 && !this.next)) return
    if (++this.index === this.frames.length) {
      if (this.next) return this.play(this.next)
      this.index = 0
    }
    this.show(this.frames[this.index])
  }
}

export default ObjectAnimation
