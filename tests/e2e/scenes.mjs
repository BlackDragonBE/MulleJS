// Every scene key of game.mulle.states except boot and load.
export const SCENES = [
  'intro', 'farewell', 'menu', 'junk', 'garage', 'yard', 'world', 'album', 'diploma',
  'mudcar', 'treecar', 'roadthing', 'roaddog', 'solhem', 'saftfabrik', 'sturestortand',
  'viola', 'dorisdigital', 'luddelabb', 'figgeferrum', 'ocean', 'carshow'
]

// Scene key -> reason it has no visual test (cannot reach `ready` on the CE build with ?dev&scene=).
export const EXCLUDED = {}
