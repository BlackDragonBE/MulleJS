import { describe, it, expect } from 'vitest'
import { readSaves, writeSaves, validProfile } from 'util/savestore'

const storage = (init = {}) => {
  const map = new Map(Object.entries(init))
  return { map, getItem: k => map.has(k) ? map.get(k) : null, setItem: (k, v) => map.set(k, String(v)) }
}
const car = name => ({ UserId: name, Car: {}, Junk: {} })
const revive = (name, data) => data
const read = s => readSaves('k', revive, s, 'miel1')

describe('readSaves', () => {
  it('keeps a spare copy of a good save', () => {
    const raw = JSON.stringify({ a: car('a') })
    const s = storage({ k: raw })
    const { users, problem } = read(s)
    expect(problem).toBe(null)
    expect(Object.keys(users)).toEqual(['a'])
    expect(s.map.get('k_Backup')).toBe(raw)
  })

  it('restores a cut off save from the spare copy and keeps the damaged text', () => {
    const s = storage({ k: '{"a":{"UserId":"a"', k_Backup: JSON.stringify({ a: car('a') }) })
    const { users, problem } = read(s)
    expect(problem).toBe('restored')
    expect(Object.keys(users)).toEqual(['a'])
    expect(s.map.get('k_Damaged')).toBe('{"a":{"UserId":"a"')
  })

  it('reports damage without a spare copy', () => {
    const { users, problem } = read(storage({ k: '{"a":{"UserId":"a"' }))
    expect(problem).toBe('damaged')
    expect(Object.keys(users)).toEqual([])
  })

  it('keeps the good profiles beside a bad one', () => {
    const { users, problem } = read(storage({ k: JSON.stringify({ a: car('a'), b: { UserId: 'b' }, c: car('c') }) }))
    expect(problem).toBe('damaged')
    expect(Object.keys(users)).toEqual(['a', 'c'])
  })

  it('does not bring a save back that is gone', () => {
    const { users, problem } = read(storage({ k_Backup: JSON.stringify({ a: car('a') }) }))
    expect(problem).toBe(null)
    expect(Object.keys(users)).toEqual([])
  })
})

it('writeSaves returns false when the storage refuses', () => {
  expect(writeSaves('k', {}, { setItem () { throw new Error('full') } })).toBe(false)
  expect(writeSaves('k', {}, storage())).toBe(true)
})

it('validProfile checks the layout of each game', () => {
  expect(validProfile(car('a'), 'miel1')).toBe(true)
  expect(validProfile({ Car: {} }, 'miel1')).toBe(false)
  expect(validProfile({ boat: { parts: [] }, junk: {} }, 'miel2')).toBe(true)
  expect(validProfile({ boat: {}, junk: {} }, 'miel2')).toBe(false)
})
