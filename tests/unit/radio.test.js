import { describe, it, expect } from 'vitest'
import { attachRadio } from '../../src/games/miel2/radio'
import Weather from '../../src/games/miel2/weather'
import sharedAudio from '../../site2/assets/shared-audio.json'

const SOUNDS = new Set(Object.values(sharedAudio.spritemap).map(s => s.data?.dirName?.toLowerCase()))

/** A scene without a radio set, as the sea: Mulle says every line */
function setup ({ level = 1 } = {}) {
  const given = []
  const user = {
    nrOfBuiltBoats: [0, 6, 9, 12, 15][level - 1],
    gotPart: () => true,
    isInInventory: () => true,
    isMissionCompleted: () => false,
    isMissionGiven: id => given.includes(id),
    addGivenMission: id => given.push(id)
  }
  const spoken = []
  const scene = {
    game: { mulle: { user, saveData () {} } },
    talking: false,
    talkSound: null,
    makeMulleTalk (sound) {
      spoken.push(sound)
      this.talking = true
      this.talkSound = { sound }
      return true
    }
  }
  return { scene, given, spoken, radio: attachRadio(scene) }
}

/** Tick the radio; every line ends before the next tick */
function run ({ scene, radio }, ticks) {
  for (let i = 0; i < ticks; i++) {
    radio.loop()
    scene.talking = false
  }
}

describe('radio', () => {
  it('gives a mission after its timer, not before', () => {
    const t = setup()
    run(t, 720)
    expect([t.spoken, t.given]).toEqual([[], []])
    for (let i = 0; i < 2162 && !t.given.length; i++) run(t, 1)
    run(t, 2)
    expect(t.given).toHaveLength(1)
    expect([20, 21]).toContain(t.given[0])
    expect(t.spoken[1]).toBe(t.given[0] === 20 ? '50d001v0' : '50d002v0')
  })

  it('does not give the mission while the scene is busy', () => {
    const t = setup()
    t.scene.talking = true
    for (let i = 0; i < 3000; i++) t.radio.loop()
    expect([t.spoken, t.given]).toEqual([[], []])
  })

  it('reads a forecast at once when the weather is about to change', () => {
    const t = setup()
    t.radio.report({ type: 3, speed: 2, direction: 16, timeLeft: 0 })
    run(t, 8)
    expect(t.spoken).toEqual([])
    t.radio.report({ type: 3, speed: 2, direction: 16, timeLeft: 500 })
    run(t, 8)
    expect(t.spoken.slice(1, 5)).toEqual(['00d056v0', '00d039v0', '00d050v0', '00d055v0'])
    expect(t.spoken).toHaveLength(6)
    expect(t.given).toEqual([])
  })

  it('keeps a forecast made away from the radio for the next call', () => {
    const t = setup()
    const weather = t.scene.game.mulle.weather = new Weather(() => 4)
    while (!weather.forecast) weather.loop()
    const radio = attachRadio(t.scene)
    run({ scene: t.scene, radio }, 2890)
    expect(t.spoken[1]).toBe('00d056v0')
  })

  it('only uses sounds that exist', () => {
    const used = new Set()
    for (let level = 1; level <= 5; level++) {
      const t = setup({ level })
      for (const [i, direction] of [2, 4, 6, 8, 10, 12, 14, 16].entries()) {
        t.radio.report({ type: 1 + i % 4, speed: i % 4, direction, timeLeft: 1 })
        run(t, 8)
      }
      run(t, 2890 * 12)
      t.spoken.forEach(s => used.add(s))
    }
    expect([...used].filter(s => !SOUNDS.has(s))).toEqual([])
  })
})
