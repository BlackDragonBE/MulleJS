import { describe, it, expect } from 'vitest'
import MullePartData from '../../src/struct/partdata'

const game = { mulle: { getPart: () => undefined } }

describe('part data of both games', () => {
  it('reads the lower case keys of the car game', () => {
    const p = new MullePartData(game, '3', {
      partId: 3, master: 2, MorphsTo: 0, description: '', junkView: '', UseView: '20b003v2', UseView2: '',
      offset: [220, -15], Properties: { Weight: 2, Speed: 3 }, Requires: ['#a16'], Covers: ['#a16'], new: 0
    })
    expect(p.partId).toBe(3)
    expect(p.master).toBe(2)
    expect(p.offset).toEqual({ x: 220, y: -15 })
    expect(p.UseView).toBe('20b003v2')
    expect(p.getProperty('speed')).toBe(3)
    expect(p.new).toEqual([])
  })

  it('reads the capitalised keys of the boat game, with attach points', () => {
    const p = new MullePartData(game, '716', {
      PartID: 716, Master: 0, MorphsTo: 0, ShelfView: '20b716v0', JunkView: '20b716v1', UseView: '20b716v2',
      Offset: [10, 20], SndDescription: '20d716v0', SndAttachOnBoat: '00e004v0', SndDropOn: { Shelf: '', Quay: '', Yard: '' },
      Properties: {}, ClickArea: 0, Requires: 0, Covers: 0, New: [['#k4', [29, -1], [5, 6]]]
    })
    expect(p.master).toBe(false)
    expect(p.junkView).toBe('20b716v1')
    expect(p.shelfView).toBe('20b716v0')
    expect(p.description).toBe('20d716v0')
    expect(p.offset).toEqual({ x: 10, y: 20 })
    expect(p.new).toEqual([{ id: '#k4', fg: 29, bg: -1, offset: { x: 5, y: 6 } }])
  })
})
