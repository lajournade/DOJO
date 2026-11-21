/** Migration des formats historiques ; aucune dépendance à l'horloge. */
export function migrateJournal(state) {
  if (!Object.hasOwn(state, 'liveSessions')) return false;
  const live = Object.values(state.liveSessions);
  // Un journal déjà présent était terminé, même sans heure de fin connue.
  // Une date seule conserve la précision de l'import sans inventer une heure.
  for (const log of state.logs) {
    if (!log.endedAt) log.endedAt = log.date;
  }
  for (const session of live) {
    state.logs = state.logs.filter((log) => log.id !== session.id || log.userId !== session.userId);
    state.logs.push({ ...session, endedAt: null });
  }
  delete state.liveSessions;
  return true;
}
