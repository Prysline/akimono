/** Bounds of one saved street, all in bytes. They only stop damaged or hostile
 * files: reaching one refuses every later command, so a street of fifty busy
 * shops must stay far below them. The original rotates its logs every 36 hours
 * but never limits their size, and a save keeps five generations of them. */
export const MAX_SOURCE_FILE_BYTES=1000000;
export const MAX_SOURCE_DISK_BYTES=8000000;
export const MAX_WORLD_BYTES=10000000;
/** A history segment holds one whole world and up to 128 commands. */
export const MAX_HISTORY_BYTES=16000000;
/** The world and its history, quoted once more inside the save record. */
export const MAX_SAVE_BYTES=48000000;
