/** A short buzz on a phone, when the player has not turned it off. Does nothing where the browser cannot. */
export function vibrate (game, ms = 60) {
  if (game?.mulle.settings?.vibration && navigator.vibrate) navigator.vibrate(ms)
}
