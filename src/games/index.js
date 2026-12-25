// Game profiles. One bundle runs every game of the series. The page picks the game with
// `window.MULLE_GAME` (site/index.html: miel1, the default; site2/index.html: miel2).
// Asset and data paths in the code are relative, so each game page loads its own `assets/` and `data/` folder.

const GAMES = {
  miel1: {
    id: 'miel1',
    // the other game of the series, for the link to it
    otherTitle: 'Recht door Zee!',
    // localStorage keys. These are the keys of the first game, so existing saves keep working.
    saveKey: 'mulle_SaveData',
    racingKey: 'mulle_CustomRacingDB',
    // data/<name>.hash.json files, in the order of the DB names used by the game
    data: { MapsDB: 'maps', MissionsDB: 'missions', ObjectsDB: 'objects', PartsDB: 'parts', WorldsDB: 'worlds' },
    // packs that stay loaded for the whole session (assets/<name>-pack.json)
    packs: ['cutscenes', 'characters', 'shared', 'ui', 'click'],
    // needed from the garage on; loads behind the start screen and the menu
    latePacks: ['carparts'],
    // audio sprites that are indexed at start (by Director sound name)
    audio: ['shared', 'click'],
    startScene: 'intro',
    // ?dev=Name logs in and goes to this scene
    devScene: 'garage',
    devTools: true
  },
  miel2: {
    id: 'miel2',
    otherTitle: "Bouwt Auto's!",
    saveKey: 'miel2_SaveData',
    racingKey: null,
    // The boat game has no missions table: missions are written in the Lingo of the destination movies.
    data: { MapsDB: 'maps', ObjectsDB: 'objects', PartsDB: 'parts', WorldsDB: 'worlds' },
    // other data files: key in the JSON cache -> data/<file>
    json: { MiscDB: 'misc.json', DatacstDB: 'datacst.json' },
    packs: ['shared', 'parts', 'partspack'],
    latePacks: [],
    audio: ['shared', 'parts'],
    startScene: 'lbstart', // the publisher logo, then start
    devScene: 'quay',
    devTools: false
  }
}

const id = (typeof window !== 'undefined' && window.MULLE_GAME) || 'miel1'

if (!GAMES[id]) throw new Error('Unknown game: ' + id)

export default GAMES[id]
