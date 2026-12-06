// Event enumeration for clean event dispatch
export const enum GameEvent {
  CUTSCENE_START = 4,
  CUTSCENE_END,

  // Game action events
  WAKE_UP,
  TELEPORT,
  RESTORE,
  ENABLE_SCRATCH,
  ENTER_VILLAGE,
  SLEEP,

  // Combat & scoring events
  ATTACK_PLAYER,
  SPIRIT_EXORCISED,
  PENTAGRAM_CAST,
  FIELD_CLEARED,
  ALTAR_STRIKE,
  STATUE_RESTORED,
  NEXT_STATUE_DIALOG,
  NOT_ENOUGH_MAGIC,

  // Entity events
  SCARED,
  PARTICLE,
  SPAWN_FIRST_SPIRIT,

  // Game state events
  GAME_OVER,
  END_SEQUECE_START,
  GAME_END,
  FADE_OUT,
  PAUSE,
  UNPAUSE,
}
