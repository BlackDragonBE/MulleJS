import { describe, it, expect } from 'vitest'
import { needsReminder, hasProgress } from 'util/storage'

const DAY = 24 * 60 * 60 * 1000
const now = 1000 * DAY

describe('needsReminder', () => {
  it('waits 14 days after a back-up', () => {
    expect(needsReminder({ lastBackup: now - 13 * DAY, lastReminder: 0 }, now)).toBe(false)
    expect(needsReminder({ lastBackup: now - 15 * DAY, lastReminder: 0 }, now)).toBe(true)
  })

  it('does not repeat within a week', () => {
    expect(needsReminder({ lastBackup: 0, lastReminder: now - 6 * DAY }, now)).toBe(false)
  })
})

it('hasProgress sees what a player of either game can lose', () => {
  expect(hasProgress({ NrOfBuiltCars: 0, CompletedMissions: [] })).toBe(false)
  expect(hasProgress({ NrOfBuiltCars: 1, CompletedMissions: [] })).toBe(true)
  expect(hasProgress({ NrOfBuiltCars: 0, CompletedMissions: [1] })).toBe(true)
  expect(hasProgress({ nrOfBuiltBoats: 0, completedMissions: {} })).toBe(false)
  expect(hasProgress({ nrOfBuiltBoats: 1, completedMissions: {} })).toBe(true)
  expect(hasProgress({ nrOfBuiltBoats: 0, completedMissions: { 1: { count: 1 } } })).toBe(true)
})
