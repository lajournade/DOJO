import { describe, expect, it } from 'vitest';
import { migrateJournal } from '../../shared/journal.mjs';
import { etat, journal, seanceEnCours } from '../support/fabrique';

describe(migrateJournal, () => {
  it('laisse un journal déjà unifié inchangé, y compris une séance ouverte', () => {
    const state = etat({ logs: [seanceEnCours({ plan: [] })] });
    const avant = structuredClone(state);
    expect(migrateJournal(state)).toBe(false);
    expect(state).toStrictEqual(avant);
  });

  it('migre une reprise sans doublon et conserve les journaux homonymes des autres joueurs', () => {
    const live = { ...seanceEnCours({ plan: [] }), resumedAt: '2026-09-18T10:00:00Z' };
    const historique = journal({
      id: live.id,
      date: live.date,
      series: [],
      user: 'u-2',
      endedAt: null,
    });
    const state = {
      ...etat({ logs: [journal({ id: live.id, date: live.date, series: [] }), historique] }),
      liveSessions: { 'u-1': live },
    };
    expect(migrateJournal(state)).toBe(true);
    expect(state).not.toHaveProperty('liveSessions');
    expect(state.logs).toHaveLength(2);
    expect(state.logs.find((log) => log.userId === 'u-1')).toStrictEqual(live);
    expect(state.logs.find((log) => log.userId === 'u-2')).toMatchObject({
      endedAt: historique.date,
    });
    const avant = structuredClone(state);
    expect(migrateJournal(state)).toBe(false);
    expect(state).toStrictEqual(avant);
  });
});

describe('ordre et migration, cas limites', () => {
  it('range une seance importee, sans heure, avant celles du meme jour qui en ont une', async () => {
    const { compareLogs } = await import('../../shared/journal.mjs');
    const importee = { date: '2026-09-01', startedAt: null };
    const chronometree = { date: '2026-09-01', startedAt: '2026-09-01T08:00:00Z' };
    expect(compareLogs(importee, chronometree)).toBeLessThan(0);
    expect(compareLogs(importee, { ...importee })).toBe(0);
  });

  it('migre un `liveSessions` vide ou nul sans rien perdre', () => {
    const state = {
      ...etat({ logs: [journal({ date: '2026-09-01', series: [] })] }),
      liveSessions: null,
    };
    expect(migrateJournal(state as unknown as Parameters<typeof migrateJournal>[0])).toBe(true);
    expect(state).not.toHaveProperty('liveSessions');
    expect(state.logs).toHaveLength(1);
  });
});
