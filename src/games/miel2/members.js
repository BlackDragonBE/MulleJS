// Director member lookup for the boat game. A picture is found by its name in the movie's own atlas first,
// then in the shared cast (00.CXT) and then in the parts cast (CDDATA.CXT).

/** Atlas entry {key, name, frame} of a member name, or undefined */
export function findMember (game, name, movieFile) {
  const { byFileName, byName } = game.mulle.director
  for (const file of [movieFile, '00.CXT', 'CDDATA.CXT']) {
    if (!file) continue
    const e = byFileName.get(file + '_' + name)
    if (e) return e
  }
  return byName.get(name)
}

/** Size {w, h} of a picture, like `the width of member` */
export function memberSize (game, name, movieFile) {
  const e = findMember(game, name, movieFile)
  return e ? { w: e.frame.width, h: e.frame.height } : { w: 0, h: 0 }
}
