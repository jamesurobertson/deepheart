/** The game's version, the same as the desktop release's tag (bump both together). */
export const GAME_VERSION = '0.13.13';

/** The earliest version a save can have been started on and still carry on: the game has changed too much since older ones. */
const OLDEST_SAVE = '0.10.0';

/** A save started before OLDEST_SAVE (or before saves were stamped): it starts over. */
export function tooOldSave(saved: string | undefined) {
  if (!saved) return true;
  const [major, minor] = saved.split('.').map(Number);
  const [oldestMajor, oldestMinor] = OLDEST_SAVE.split('.').map(Number);
  return major < oldestMajor || (major === oldestMajor && minor < oldestMinor);
}
