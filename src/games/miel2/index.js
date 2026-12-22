// The scenes and the game-wide state of the boat game. game.js calls install() for this game.
import PartsViewState from './partsview'
import StartScene from './start'
import LoginScene from './login'
import YardScene from './yard'
import ShelfScene from './shelf'
import QuayScene from './quay'
import ShipyardScene from './shipyard'
import BlueprintScene from './blueprint'
import WorldScene from './world'
import AlbumScene from './album'
import DiplomaScene from './diploma'
import IntroScene from './intro'
import FarewellScene from './farewell'
import LogoScene from './lbstart'
import ShowBoatScene from './showboat'
import { destinationState, DEST_MOVIES } from './destinations'
import { installUsers } from './user'
import config from 'games/index'

export const states = {
  partsview: PartsViewState, // development tool: ?dev=Name&scene=partsview
  start: StartScene, // 10
  login: LoginScene, // 11
  shelf: ShelfScene, // 02
  yard: YardScene, // 03
  quay: QuayScene, // 04
  shipyard: ShipyardScene, // 01
  blueprint: BlueprintScene, // 15
  world: WorldScene, // 05
  album: AlbumScene, // 06
  diploma: DiplomaScene, // 08
  intro: IntroScene, // 12
  farewell: FarewellScene, // 13
  lbstart: LogoScene, // LBstart
  showboat: ShowBoatScene // showboat
}

// Step 8: the destination movies 70, 71 and 76-88. Each is one scene that plays the
// marker frame the mission logic picked and returns to the world.
for (const movie of DEST_MOVIES) states['dest' + movie] = destinationState(movie)

/** MulleGlobals of the boat game that live as long as the page */
export function install (game) {
  const { mulle } = game
  mulle.scenes = {}
  mulle.firstTimeList = { ShipYard: 1, SecondShipYard: 1, Yard: 1, Quay: 1, Shelf: 1, BluePrint: 1 }
  mulle.enterShelf = 'Shelf1'
  mulle.gotNewHull = 0
  mulle.gotNewParts = 0
  mulle.weather = null
  mulle.radio = null
  installUsers(game, config.saveKey, () => game.cache.json.get('MiscDB'))
}
