// The ship's log: every discovery the surveyor records, newest first.
// The log is a first-class part of the game: the HUD shows it, the screenshots
// show it, and the win screen reads it back as the mission's story.
export const LOG_CAP = 40;

export function createLog() {
  return { entries: [] };
}

/** Add one line to the log. kind: 'scan' | 'mine' | 'dock' | 'hazard' | 'info' | 'win'. */
export function logAdd(log, missionTime, kind, text) {
  log.entries.unshift({ t: missionTime, kind, text });
  if (log.entries.length > LOG_CAP) log.entries.length = LOG_CAP;
}

export function logLatest(log, count) {
  return log.entries.slice(0, count);
}

/** "04:12" style clock for a log line. */
export function formatClock(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const m = String(Math.floor(total / 60)).padStart(2, '0');
  const s = String(total % 60).padStart(2, '0');
  return `${m}:${s}`;
}
