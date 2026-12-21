// RadioHandler.parameterList (00.CXT): level, prerequisite, mission, report.
import { random } from './junkview'

const REPORTS = [
  [1, 0, 20, '50d001v0'], [1, 0, 21, '50d002v0'],
  [2, 0, 18, '50d004v0'], [2, 0, 25, '50d006v0'], [2, 0, 22, '50d003v0'],
  [3, 7, 19, '50d005v0'], [3, 0, 2, '50d007v0'], [3, 0, 16, '50d009v0'],
  [4, 0, 3, '50d008v0'], [4, 8, 4, '50d013v0'], [5, 0, 99, '50d014v0']
]

// The radio gives the mission only when the scene accepts the report.
export function nextRadioMission (user, level) {
  const available = REPORTS.filter(([minimum, prerequisite, mission]) =>
    level >= minimum && (!prerequisite || user.isMissionCompleted(prerequisite)) &&
    !user.isMissionGiven(mission) && !user.isMissionCompleted(mission))
  if (!available.length) return
  const [, , mission, sound] = available[random(available.length) - 1]
  return { mission, sound }
}

function randomPart (user) {
  const parts = user.game.cache.json.get('DatacstDB').ExternalPartsDB.Random
  const available = parts.filter(id => !user.gotPart(id))
  if (available.length) return available[random(available.length) - 1]
}

function give (user, visit, dummy, part) {
  if (!part) return
  visit.dummy = dummy
  visit.part = part
  user.addNewPart(part)
}

function medal (user, visit, id) {
  if (!user.boat.medals.includes(id)) {
    user.boat.medals.push(id)
    visit.medal = id
  }
}

const canDive = user => user.isInInventory('Helmet') && user.isInInventory('Suit')
const meal = user => user.setInInventory('Belly', { nr: 1000 })

// Dir.startMovie per movie. A few movies play a lead-in before jumping to myMarker.
const destinations = {
  70 (user, boat, visit) {
    if (!canDive(user)) return 'cantDoit'
    user.addCompletedMission(15)
    give(user, visit, 9, randomPart(user))
    return 'JustDoit'
  },

  71 (user, boat, visit) {
    if (!(boat.properties.power >= 200)) return 'cantDoit'
    user.addCompletedMission(14)
    give(user, visit, 8, randomPart(user))
    return 'JustDoit'
  },

  76 (user, boat, visit) {
    const fun = boat.properties.funnyfactor
    visit.start = 'Start'
    user.addCompletedMission(6)
    if (fun > 25) {
      medal(user, visit, 4)
      return 'five'
    }
    if (fun > 20) return 'four'
    if (fun > 10) return 'Three'
    return fun > 4 ? 'two' : 'one'
  },

  77 (user, boat, visit) {
    const { doghouse, luxuryfactor } = boat.properties
    const ring = user.isInInventory('Swimring')
    const bag = user.isInInventory('DoctorBag')
    // The ring takes precedence in the score and leaves the bag for another visit.
    if (bag) {
      user.setInInventory('Pills', { nr: 100 })
      user.addCompletedMission(3)
      if (!ring) user.deleteFromInventory('DoctorBag')
    }
    if (ring) {
      give(user, visit, 86, randomPart(user))
      user.deleteFromInventory('Swimring')
      user.addCompletedMission(2)
    }
    meal(user)
    visit.trip = () => user.addCompletedMission(5)
    const suffix = ring ? 'Ring' : bag ? 'BagNoRing' : ''
    let marker
    if (user.isMissionGiven(22) && !user.isInInventory('MapPiece1')) {
      user.setInInventory('MapPiece1')
      user.addCompletedMission(22)
      marker = 'DeliverMap'
    }
    if (user.isMissionGiven(5)) {
      marker = luxuryfactor > 15 ? 'JustDoItPrima' : 'cantDoItPrima'
      if (luxuryfactor > 15 && !user.boat.medals.includes(8)) medal(user, visit, 6)
    } else if (user.isMissionGiven(4)) {
      marker = doghouse ? 'JustDoItDog' : 'CantDoItDog'
      if (doghouse) {
        user.addGivenMission(5)
        user.setInInventory('Blinddog')
      }
    }
    if (user.isMissionCompleted(5)) {
      if (ring) return 'JustDoitRing'
      marker = luxuryfactor > 15 ? 'SCJustDoItPrima' : 'SCcantDoItPrima'
      if (luxuryfactor > 15) medal(user, visit, 6)
    }
    return marker ? marker + suffix : 'JustDoit' + (suffix || random(2))
  },

  78 (user, boat, visit) {
    const item = user.game.mulle.ObjectsDB[18].CheckFor.Inventory[0].slice(1)
    let marker = 'noMission'
    if (user.isMissionGiven(1)) {
      const suffix = random(2)
      marker = 'cantDoit' + suffix
      if (user.isInInventory(item)) {
        user.deleteFromInventory(item)
        user.addCompletedMission(1)
        const count = user.getCompletedMissionInfo(1).count
        if (count <= 5) give(user, visit, 72, count === 2 ? 19 : randomPart(user))
        if (!visit.part) meal(user)
        marker = (visit.part ? 'JustDoIT' : 'JustDoItSnack') + suffix
      }
    }
    if (!user.isMissionCompleted(20)) {
      user.addCompletedMission(20)
      user.addGivenMission(1)
      return 'CantDoit2'
    }
    return marker
  },

  79 (user) {
    const item = user.game.mulle.ObjectsDB[19].checkFor.inventory[0].slice(1)
    if (!user.isInInventory(item)) return 'cantDoIt'
    user.addCompletedMission(17)
    user.deleteFromInventory(item)
    if (user.drivingInfo) user.drivingInfo.fuel = 'Full'
    meal(user)
    return 'JustDoit'
  },

  80 (user) {
    let marker = 'Story'
    if (user.isMissionGiven(7)) {
      marker = 'cantDoit'
      if (user.isInInventory('Diary')) {
        user.deleteFromInventory('Diary')
        user.addCompletedMission(7)
        marker = 'JustDoiTDiary'
      }
    }
    if (user.isMissionGiven(19)) {
      marker = 'Story'
      if (!user.isInInventory('MapPiece2')) {
        user.setInInventory('MapPiece2')
        user.addCompletedMission(19)
        marker = 'JustDoItMap'
      }
    }
    if (!user.isMissionCompleted(18)) {
      user.addCompletedMission(18)
      user.addGivenMission(7)
      return 'noMission'
    }
    return marker
  },

  81 (user, boat, visit) {
    visit.can = random(5)
    const weight = [10, 15, 25, 35, 40][visit.can - 1]
    if (user.isInInventory('RottenFish')) return 'notDelivered'
    if (boat.capacity < weight) return 'cantDoIt' + random(2)
    user.addCompletedMission(9)
    user.setInInventory('RottenFish')
    if (weight >= 35) {
      medal(user, visit, 3)
      return 'JustDoitMedal' + random(2)
    }
    return 'JustDoit' + random(2)
  },

  83 (user, boat, visit) {
    const [first, second] = user.game.mulle.ObjectsDB[23].SetWhenDone.Parts
    if (!user.isMissionCompleted(25)) {
      visit.start = 'start'
      user.addCompletedMission(25)
      user.addGivenMission(13)
      give(user, visit, 68, first)
      if (!boat.properties.bench) return 'noMission'
      user.addCompletedMission(13)
      return 'justDoITluck'
    }
    if (!user.isMissionGiven(13)) return 'Done'
    if (!boat.properties.bench) return 'cantDoit'
    const repeat = user.isMissionCompleted(13)
    user.addCompletedMission(13)
    if (repeat) {
      // Like 87, the repeat visit displays a random part without adding it to the yard.
      visit.part = randomPart(user)
      visit.dummy = 68
      return 'InfiniteJustDoiT'
    }
    give(user, visit, 68, second)
    return 'JustDoit'
  },

  84 (user, boat, visit) {
    const { watertank, combineharvester } = boat.properties
    let marker
    if (!user.isMissionCompleted(11)) {
      if (watertank) user.addCompletedMission(11)
      marker = watertank ? 'JustDoIttank' : 'cantDoIt'
    }
    if (!user.isMissionCompleted(21)) {
      // Dir counts a tank twice when it is already fitted on the first visit.
      if (watertank) user.addCompletedMission(11)
      marker = watertank ? 'noMissionTank' : 'noMission'
      user.addCompletedMission(21)
      give(user, visit, 86, 30)
      user.addGivenMission(11)
    }
    if (combineharvester) {
      if (user.isMissionCompleted(10)) return 'Done' + random(5)
      user.addCompletedMission(10)
      user.setInInventory('Helmet')
      return 'justDoItWeed'
    }
    return marker || 'Done' + random(5)
  },

  85 (user, boat, visit) {
    if (user.isMissionCompleted(7)) {
      if (user.isMissionGiven(8)) {
        user.setInInventory('Suit')
        user.addCompletedMission(8)
        return 'Suit'
      }
    } else if (user.isMissionGiven(7) && !user.isInInventory('Diary')) {
      user.setInInventory('Diary')
      visit.start = 'startDiary'
      return 'Diary'
    }
    visit.start = 'start'
    return 'leave'
  },

  86 (user, boat, visit) {
    medal(user, visit, 1)
    if (visit.medal) visit.start = 'medalStart'
    if (!user.isMissionCompleted(8) && !user.isMissionGiven(8)) {
      user.setInInventory('MapPiece3')
      user.addGivenMission(8)
      if (!user.isMissionCompleted(4)) return 'noMission'
    }
    if (!user.isMissionCompleted(8) || user.isMissionCompleted(4) || !user.isMissionGiven(4)) return 'Done'
    if (!user.isInInventory('Blinddog')) return 'CantDoIt'
    user.addCompletedMission(4)
    user.deleteFromInventory('Blinddog')
    user.addGivenMission(10)
    // The gift is shown every time but added to the yard only once
    visit.dummy = 13
    visit.part = 975
    if (!user.gotPart(975)) user.addNewPart(975)
    return 'JustDoit'
  },

  87 (user, boat, visit) {
    user.addCompletedMission(23)
    if (user.getCompletedMissionInfo(23).count === 1) visit.start = 'start'
    if (!canDive(user)) return 'cantDoit'
    user.addCompletedMission(12)
    if (user.gotPart(979)) {
      visit.part = randomPart(user)
      visit.dummy = 25
    } else give(user, visit, 25, 979)
    medal(user, visit, 5)
    return 'JustDoit'
  },

  88 (user, boat, visit) {
    if (user.isMissionCompleted(24)) return 'Done'
    if (!user.isMissionCompleted(11) || !boat.properties.watertank) {
      visit.start = 'start'
      return 'cantDoit'
    }
    user.addCompletedMission(24)
    user.setInInventory('Fishingrod')
    return 'JustDoit'
  }
}

export function visitDestination (scene) {
  const visit = {}
  visit.marker = destinations[scene.movie](scene.game.mulle.user, scene.boat, visit)
  visit.start ??= visit.marker
  return visit
}
