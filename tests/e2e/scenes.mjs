// Every scene key of game.mulle.states except boot and load.
export const SCENES = [
  'intro', 'farewell', 'menu', 'junk', 'garage', 'yard', 'world', 'album', 'diploma',
  'mudcar', 'treecar', 'roadthing', 'roaddog', 'solhem', 'saftfabrik', 'sturestortand',
  'viola', 'dorisdigital', 'luddelabb', 'figgeferrum', 'ocean', 'carshow'
]

// Scene key -> reason it has no visual test. Empty: every scene is covered.
export const EXCLUDED = {}

// Steps of 1/60 s after the scene is created (dbg.enter), default 1. carshow needs 30: the car appears after 4 movie frames
// (20 steps) and Mulle after 7 (35 steps). Keep the number of steps low where a scene talks at once.
export const STEPPED = { carshow: 30 }

// Garage with different cars: name -> car preset name or part id list (see dbg.presets).
export const GARAGE_CARS = {
  stock: [1, 82, 133, 152],
  weak: 'weak',
  strong: 'strong',
  fast: 'fast',
  full: [1, 12, 82, 133, 152, 7, 307, 142, 145, 122, 201]
}
