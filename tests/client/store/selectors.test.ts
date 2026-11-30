import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  activeProgram,
  bestWeight,
  doneEntries,
  exerciseName,
  historyOf,
  knownSets,
  lastPlayed,
  lastRun,
  lastSet,
  recentLogs,
  tonnage,
  typicalMinutes,
  weekFamilies,
} from '../../../src/store/selectors';
import { daysAgoIso, formatDate, sinceLabel, todayIso, weekStart } from '../../../src/format';
import type { Exercise } from '../../../src/types';
import {
  etat,
  joueur,
  journal,
  programme,
  seanceEnCours,
  serie,
  vue,
} from '../../support/fabrique';

const logs = [
  journal({
    id: 'ancien',
    date: '2026-09-01',
    series: [serie('squat-barre', 1, 80, 8), serie('squat-barre', 2, 90, 8, 2)],
  }),
  journal({
    id: 'recent',
    date: '2026-09-11',
    startedAt: '2026-09-11T08:00:00.000Z',
    endedAt: '2026-09-11T08:45:00.000Z',
    series: [
      serie('squat-barre', 1, 60, 8),
      serie('squat-barre', 2, 100, 10, 2),
      serie('dips', 1, null, null),
    ],
  }),
  journal({
    id: 'b',
    date: '2026-09-11',
    sessionId: 'ses-b',
    startedAt: '2026-09-11T18:00:00.000Z',
    series: [serie('traction', 1, 0, 8)],
  }),
];
const s = vue(etat({ logs }));

describe('le programme et le catalogue', () => {
  it('activeProgram : celui du joueur, sinon le premier, sinon rien', () => {
    expect(activeProgram(s)?.code).toBe('P1');
    const autre = vue(
      etat({
        programs: [programme(), programme({ id: 'prog-p2', code: 'P2' })],
        users: [joueur({ activeProgramId: 'prog-p2' })],
      }),
    );
    expect(activeProgram(autre)?.code).toBe('P2');
    expect(activeProgram(vue(etat({ users: [joueur({ activeProgramId: 'perdu' })] })))?.code).toBe(
      'P1',
    );
    expect(activeProgram(vue(etat({ programs: [] })))).toBeNull();
  });

  it("exerciseName retombe sur l'identifiant", () => {
    expect(exerciseName(s, 'squat-barre')).toBe('Squat barre');
    expect(exerciseName(s, 'inconnu')).toBe('inconnu');
  });
});

describe('le journal', () => {
  it('tonnage et doneEntries ignorent les series vides', () => {
    expect(tonnage(logs[1].entries)).toBe(60 * 8 + 100 * 10);
    expect(doneEntries(logs[1].entries)).toHaveLength(2);
  });

  it('recentLogs trie par date puis par heure de depart, du plus recent au plus ancien', () => {
    expect(recentLogs(s).map((l) => l.id)).toStrictEqual(['b', 'recent', 'ancien']);
  });

  it("historyOf ne garde que les seances ou l'exercice a ete joue", () => {
    expect(historyOf(s, 'squat-barre').map((r) => r.log.id)).toStrictEqual(['recent', 'ancien']);
    expect(historyOf(s, 'dips')[0].entries).toHaveLength(1);
    expect(historyOf(s, 'inconnu')).toStrictEqual([]);
  });

  it('lastSet trouve la serie exacte, sinon la derniere renseignee, sinon rien', () => {
    expect(lastSet(s, 'squat-barre', 1)?.weight).toBe(60);
    expect(lastSet(s, 'squat-barre', 3)?.weight).toBe(100);
    expect(lastSet(s, 'dips', 1)).toBeNull();
    expect(lastSet(s, 'inconnu', 1)).toBeNull();
  });

  it('knownSets et bestWeight', () => {
    expect(knownSets(s, 'squat-barre')).toBe(2);
    expect(knownSets(s, 'inconnu')).toBeNull();
    expect(bestWeight(s, 'squat-barre')).toBe(100);
    expect(bestWeight(s, 'dips')).toBe(0);
  });

  it('lastRun retrouve la derniere seance du programme', () => {
    expect(lastRun(s, 'ses-a')?.id).toBe('recent');
    expect(lastRun(s, 'ses-z')).toBeNull();
  });
});

describe(typicalMinutes, () => {
  const chrono = (id: string, minutes: number) =>
    journal({
      id,
      date: '2026-09-01',
      startedAt: '2026-09-01T08:00:00.000Z',
      endedAt: new Date(Date.parse('2026-09-01T08:00:00.000Z') + minutes * 60_000).toISOString(),
      series: [],
    });

  it('rend la mediane des durees, paire ou impaire', () => {
    expect(
      typicalMinutes(
        vue(etat({ logs: [chrono('a', 40), chrono('b', 50), chrono('c', 90)] })),
        'ses-a',
      ),
    ).toBe(50);
    expect(typicalMinutes(vue(etat({ logs: [chrono('a', 40), chrono('b', 50)] })), 'ses-a')).toBe(
      45,
    );
  });

  it('ecarte les seances sans chrono, trop courtes ou oubliees ouvertes', () => {
    expect(typicalMinutes(s, 'ses-a')).toBe(45);
    expect(typicalMinutes(s, 'ses-b')).toBeNull();
    expect(
      typicalMinutes(vue(etat({ logs: [chrono('a', 3), chrono('b', 300)] })), 'ses-a'),
    ).toBeNull();
  });
});

describe('les dates', () => {
  afterEach(() => vi.useRealTimers());

  it('formatDate en francais court', () => {
    expect(formatDate('2026-09-18')).toMatch(/ven\.? 18 sept\.?/u);
  });

  it("sinceLabel situe la seance, d'aujourd'hui aux mois", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 8, 18, 21, 30));
    expect(sinceLabel('2026-09-18')).toBe("aujourd'hui");
    expect(sinceLabel('2026-09-17')).toBe('hier');
    expect(sinceLabel('2026-09-15')).toBe('il y a 3 j');
    expect(sinceLabel('2026-09-04')).toBe('il y a 2 sem.');
    expect(sinceLabel('2026-06-01')).toBe('il y a 3 mois');
    expect(todayIso()).toBe('2026-09-18');
    expect(daysAgoIso(0)).toBe('2026-09-18');
    expect(daysAgoIso(30)).toBe('2026-08-19');
  });

  it('weekStart ramene une date au lundi de sa semaine, a cheval sur deux mois', () => {
    expect(weekStart('2026-09-14')).toBe('2026-09-14');
    expect(weekStart('2026-09-18')).toBe('2026-09-14');
    expect(weekStart('2026-09-20')).toBe('2026-09-14');
    expect(weekStart('2026-10-01')).toBe('2026-09-28');
  });
});

describe(weekFamilies, () => {
  const exercises: Exercise[] = [
    { id: 'squat-barre', name: 'Squat barre', family: 'quads' },
    { id: 'traction', name: 'Traction', family: 'vertical-pull' },
    { id: 'developpe-couche', name: 'Développé couché', family: 'horizontal-push' },
    { id: 'rowing-barre', name: 'Rowing barre', family: 'horizontal-pull' },
    { id: 'dips', name: 'Dips', family: 'vertical-push' },
    { id: 'gainage', name: 'Gainage', family: 'core' },
    { id: 'curl-libre', name: 'Curl libre' },
  ];
  // La seance en cours : vendredi 18 septembre, a 8 h.
  const live = seanceEnCours({ plan: [] });

  it('ne retient que les series jouees du joueur, du lundi jusqu’a la seance', () => {
    const semaine = [
      // Le dimanche d'avant : semaine precedente.
      journal({ date: '2026-09-13', series: [serie('squat-barre', 1, 60, 8)] }),
      // Lundi : dans la semaine.
      journal({ date: '2026-09-14', series: [serie('traction', 1, 0, 6)] }),
      // Un abandon ne compte pas comme une famille travaillee.
      journal({ date: '2026-09-16', series: [serie('dips', 1, 20, 0)] }),
      // Le meme jour, plus tot : compte ; plus tard : pas encore « deja fait ».
      journal({
        id: 'matin',
        date: '2026-09-18',
        startedAt: '2026-09-18T06:00:00.000Z',
        series: [serie('developpe-couche', 1, 50, 8), serie('curl-libre', 1, 10, 12)],
      }),
      journal({
        id: 'soir',
        date: '2026-09-18',
        startedAt: '2026-09-18T18:00:00.000Z',
        series: [serie('rowing-barre', 1, 50, 8)],
      }),
      journal({ date: '2026-09-19', series: [serie('squat-barre', 1, 60, 8)] }),
      // Un autre joueur ne marque rien chez celui-ci.
      journal({ date: '2026-09-15', user: 'u-2', series: [serie('gainage', 1, null, 45)] }),
    ];

    expect([...weekFamilies(semaine, exercises, live)]).toStrictEqual([
      'vertical-pull',
      'horizontal-push',
    ]);
  });

  it('ignore la seance elle-meme, deja montree par la barre', () => {
    const self = { ...live, entries: [serie('squat-barre', 1, 60, 8)], endedAt: '2026-09-18' };
    expect(weekFamilies([self], exercises, live).size).toBe(0);
  });
});

describe('les abandons', () => {
  it('exclut les abandons des performances sans perdre les séries positives anciennes', () => {
    const entries = [
      serie('squat-barre', 1, 60, 8),
      serie('squat-barre', 2, 999, 0, 4),
      serie('squat-barre', 3, 70, 8),
    ];
    const state = vue(etat({ logs: [journal({ date: '2026-09-18', series: entries })] }));
    expect(doneEntries(entries)).toHaveLength(2);
    expect(bestWeight(state, 'squat-barre')).toBe(70);
    expect(lastSet(state, 'squat-barre', 2)?.weight).toBe(70);
    expect(historyOf(state, 'squat-barre')[0].entries).toHaveLength(3);
    expect(doneEntries([serie('dips', 1, 0, 8), serie('dips', 2, 0, null)])).toHaveLength(1);
  });
});

describe('les lectures du journal, cas limites', () => {
  const journalAbandon = [
    journal({
      id: 'a',
      date: '2026-09-01',
      series: [serie('dips', 1, 20, 8), serie('dips', 2, 20, 6)],
    }),
    journal({ id: 'b', date: '2026-09-08', series: [serie('dips', 1, 25, 0)] }),
  ];

  it("passe une seance ou l'exercice n'a ete qu'abandonne, et remonte a la precedente", () => {
    const state = vue(etat({ logs: journalAbandon }));
    expect(lastPlayed(state, 'dips')).toMatchObject({ setIndex: 2, weight: 20 });
    expect(knownSets(state, 'dips')).toBe(2);
    expect(lastPlayed(state, 'inconnu')).toBeUndefined();
    expect(knownSets(state, 'inconnu')).toBeNull();
  });

  it('le record ignore les series sans charge, et les seances encore ouvertes', () => {
    const terminee = journal({
      date: '2026-09-01',
      series: [serie('dips', 1, null, 8), serie('dips', 2, 15, 8)],
    });
    const ouverte = {
      ...journal({ date: '2026-09-02', series: [serie('dips', 1, 99, 8)] }),
      endedAt: null,
    };
    const state = vue(etat({ logs: [terminee] }));
    expect(bestWeight(state, 'dips')).toBe(15);
    // Meme glissee dans le journal lu, une seance ouverte ne fait pas de record.
    expect(bestWeight({ ...state, logs: [terminee, ouverte] }, 'dips')).toBe(15);
  });
});
