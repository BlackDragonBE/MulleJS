import { afterEach, describe, expect, it, vi } from 'vitest'
import SpriteAnim from '../../src/games/miel2/spriteanim'

// Frame n of an action is member (base + n - 1); the fake sprite shows the base member 10, so shown() maps back to n.
const BASE = 10

const CHART = {
  actions: {
    wait: [1, '#Blink'],
    blink: [2, 3, 3, 2],
    hold: [['#RndHold', 7, 2, 4]],
    frame: [['#RndFrame', [8, 9, 9]]],
    snd: [5, ['#sound', ['one', 'two']], 6],
    talk: [7, 8, 9]
  },
  paths: {}
}

function setup (row = {}) {
  const log = { frames: [], played: [], stopped: 0, went: [] }
  const sprite = {
    x: 0,
    y: 0,
    frame: { dirFile: 'd', dirNum: BASE },
    setTexture (key, name) { log.frames.push(name - BASE + 1); return this },
    setVisible () { return this },
    setPosition (x, y) { this.x = x; this.y = y }
  }
  const byFileNum = new Map()
  for (let n = 0; n < 40; n++) byFileNum.set('d_' + n, { key: 'k', name: n })
  const scene = {
    movieFile: 'x.DXR',
    frame: 1,
    time: { now: 0 },
    score: { anim: { charts: { testanimchart: CHART } } },
    sprites: { 1: sprite },
    game: { mulle: { director: { byFileNum, byFileName: new Map(), byName: new Map() } } },
    go: frame => log.went.push(frame),
    soundDone: false,
    cues: undefined,
    playTimed (name, channel) {
      log.played.push([name, channel])
      return {
        snd: { stop: () => { log.played.push(['stop', name]) } },
        start: 0,
        cues: scene.cues,
        finished: () => scene.soundDone
      }
    }
  }
  const anim = new SpriteAnim(scene, { s: 1, fl: 'Test', mv: '#Wait', ...row })
  anim.onStopped = () => log.stopped++
  anim.begin()
  // Frames shown from now on, one for each exitFrame
  const tick = (n = 1) => {
    log.frames.length = 0
    for (let i = 0; i < n; i++) anim.exitFrame()
    return [...log.frames]
  }
  return { anim, scene, log, tick }
}

// Lingo random(n) is 1..n: Math.random 0 picks the first, 0.99 the last
const random = value => vi.spyOn(Math, 'random').mockReturnValue(value)

afterEach(() => vi.restoreAllMocks())

describe('SpriteAnim wait action', () => {
  it('shows the still frame first and then a random pick of the other lists, alternately', () => {
    random(0)
    const { tick } = setup()
    // begin() showed frame 1; the list after it is the blink, then the still frame again
    expect(tick(10)).toEqual([2, 3, 3, 2, 1, 2, 3, 3, 2, 1])
  })
})

describe('SpriteAnim frame list items', () => {
  it('RndHold holds a frame min + random(max - min) times', () => {
    random(0) // random(2) = 1: 3 frames
    const a = setup()
    a.anim.setAnimAction('hold')
    expect(a.tick(5)).toEqual([7, 7, 7])
    random(0.99) // random(2) = 2: 4 frames
    const b = setup()
    b.anim.setAnimAction('hold')
    expect(b.tick(6)).toEqual([7, 7, 7, 7])
  })

  it('RndFrame shows one random frame of its list', () => {
    random(0)
    const a = setup()
    a.anim.setAnimAction('frame')
    expect(a.tick(3)).toEqual([8])
    random(0.99)
    const b = setup()
    b.anim.setAnimAction('frame')
    expect(b.tick(3)).toEqual([9])
  })

  it('a sound item plays one of its sounds on the effect channel, with the frame that follows it', () => {
    random(0.99)
    const { anim, log, tick } = setup()
    anim.setAnimAction('snd')
    log.played.length = 0
    expect(tick(1)).toEqual([5])
    expect(log.played).toEqual([])
    expect(tick(1)).toEqual([6])
    expect(log.played).toEqual([['two', 'OPEFFECT']])
  })

  it('no sounds play when autoSound is off', () => {
    random(0)
    const { anim, log, tick } = setup({ as: 0 })
    anim.setAnimAction('snd')
    log.played.length = 0
    tick(3)
    expect(log.played).toEqual([])
  })
})

describe('SpriteAnim stop and speech', () => {
  it('after setNormal the end of an action sends Stopped once, and the last frame stays', () => {
    random(0)
    const { anim, log, tick } = setup()
    anim.setNormal()
    anim.setAnimAction('blink')
    expect(tick(2)).toEqual([2, 3])
    expect(log.stopped).toBe(0)
    expect(tick(2)).toEqual([3, 2])
    expect(log.stopped).toBe(1)
    expect(tick(3)).toEqual([])
    expect(log.stopped).toBe(1)
  })

  it('speech repeats the talk action until the sound ends, then sends Stopped', () => {
    random(0)
    const { anim, scene, log, tick } = setup()
    anim.setNormal()
    anim.makeSpeech('hello')
    anim.setAnimAction('talk')
    expect(log.played).toContainEqual(['hello', 'EFFECT'])
    expect(tick(6)).toEqual([7, 8, 9, 7, 8, 9])
    expect(log.stopped).toBe(0)
    scene.soundDone = true
    tick(1)
    expect(log.stopped).toBe(1)
  })

  it('a sound that does not exist counts as finished: Stopped comes at once', () => {
    random(0)
    const { anim, scene, log, tick } = setup()
    scene.playTimed = () => ({ snd: null, finished: () => true })
    anim.setNormal()
    anim.makeSpeech('missing')
    anim.setAnimAction('talk')
    tick(1)
    expect(log.stopped).toBe(1)
  })

  it('still stops the sound of the sprite', () => {
    random(0)
    const { anim, log } = setup()
    anim.makeSpeech('hello')
    anim.setAnimAction('still')
    expect(log.played).toContainEqual(['stop', 'hello'])
  })
})

describe('SpriteAnim cue points', () => {
  const speak = () => {
    random(0)
    const s = setup()
    s.scene.cues = [[100, 't'], [300, 's'], [500, 't']]
    s.anim.makeSpeech('hello')
    return s
  }

  it('a t cue starts the talk action and an s cue goes back to wait', () => {
    const { scene, tick } = speak()
    // Before the first cue the sprite stays in the wait action: the still frame, then the blink
    expect(tick(2)).toEqual([2, 3])
    scene.time.now = 150
    expect(tick(3)).toEqual([7, 8, 9])
    scene.time.now = 350
    expect(tick(2)).toEqual([1, 2])
  })

  it('passes every cue of a long frame in order, so that the last one counts', () => {
    const { scene, tick } = speak()
    scene.time.now = 600 // t, s and t have all passed
    expect(tick(3)).toEqual([7, 8, 9])
  })

  it('ignores cues once the sound has finished', () => {
    const { scene, tick } = speak()
    scene.soundDone = true
    scene.time.now = 150
    expect(tick(2)).not.toContain(7)
  })

  it('does nothing without syncTalk', () => {
    random(0)
    const { anim, scene, tick } = setup()
    scene.cues = [[100, 't']]
    anim.makeSpeech('hello')
    anim.syncTalk = 0
    scene.time.now = 150
    expect(tick(3)).not.toContain(7)
  })
})
