import { describe, expect, it } from 'vitest';
import { effectiveSets } from '../../../src/format';
import {
  WEEK_SETS,
  ZONE_SPOKEN,
  addVolumes,
  plannedVolume,
  repsWeight,
  setWeight,
  volumeOf,
  weekVolume,
  weekVolumeBefore,
  zoneOf,
} from '../../../src/store/volume';
import type { Exercise } from '../../../src/types';
import { item, journal, seance, seanceEnCours, serie } from '../../support/fabrique';

const exercises: Exercise[] = [
  { id: 'developpe-couche', name: 'Développé couché', primary: ['pecs'], secondary: ['triceps'] },
  // Un polyarticulaire : deux principaux.
  { id: 'squat-barre', name: 'Squat barre', primary: ['quadriceps', 'fessiers'] },
  { id: 'gainage', name: 'Gainage', primary: ['abdos'], tracking: 'duration' },
  { id: 'curl-libre', name: 'Curl libre' },
];

describe(repsWeight, () => {
  it('pese une serie selon sa zone de repetitions', () => {
    expect([0, 1, 5, 6, 12, 30, 31, 50].map((reps) => repsWeight(reps))).toStrictEqual([
      0, 0.75, 0.75, 1, 1, 1, 0.5, 0.5,
    ]);
  });
});

describe(setWeight, () => {
  it("compte une serie pres de l'echec, pas celle qui en est trop loin ni un abandon", () => {
    expect(setWeight(serie('squat-barre', 1, 100, 8, 2), false, 100)).toBe(1);
    expect(setWeight(serie('squat-barre', 1, 100, 8, 3), false, 100)).toBe(1);
    expect(setWeight(serie('squat-barre', 1, 100, 8, 4), false, 100)).toBe(0);
    expect(setWeight(serie('squat-barre', 1, 100, 0, 2), false, 100)).toBe(0);
    expect(setWeight(serie('squat-barre', 1, 140, 3, 1), false, 140)).toBe(0.75);
  });

  it("dans un journal d'avant, sans RIR, ecarte l'echauffement plus leger que la charge de travail", () => {
    expect(setWeight(serie('squat-barre', 1, 60, 8), false, 100)).toBe(0);
    expect(setWeight(serie('squat-barre', 3, 100, 8), false, 100)).toBe(1);
    // Au poids du corps, sans charge : rien ne la distingue d'une serie de travail.
    expect(setWeight(serie('traction', 1, null, 8), false, 0)).toBe(1);
  });

  it('compte pour une une serie chronometree jouee', () => {
    expect(setWeight({ ...serie('gainage', 1, null, null), seconds: 45 }, true, 0)).toBe(1);
  });
});

describe(volumeOf, () => {
  it('credite chaque muscle principal pour une serie et chaque secondaire pour une demie', () => {
    const log = journal({
      date: '2026-09-15',
      series: [
        serie('developpe-couche', 1, 40, 10, 4), // Echauffement : rien
        serie('developpe-couche', 2, 60, 10, 2),
        serie('developpe-couche', 3, 60, 9, 1),
        serie('squat-barre', 1, 60, 8), // Ancien journal : plus leger, echauffement
        serie('squat-barre', 2, 100, 8),
        serie('curl-libre', 1, null, 12, 1), // Sans muscle connu : nulle part
        serie('dips', 1, 20, 0), // Un abandon : rien
        { ...serie('gainage', 1, null, null), seconds: 60 },
      ],
    });
    expect(Object.fromEntries(volumeOf([log], exercises))).toStrictEqual({
      pecs: 2,
      triceps: 1,
      quadriceps: 1,
      fessiers: 1,
      abdos: 1,
    });
  });
});

describe(weekVolume, () => {
  it('ne compte que les seances terminees du joueur, du lundi a la date', () => {
    const pecs = (date: string, user = 'u-1') =>
      journal({ date, user, series: [serie('developpe-couche', 1, 60, 10, 2)] });
    const ouverte = { ...pecs('2026-09-17'), endedAt: null };
    const logs = [
      pecs('2026-09-13'), // Dimanche d'avant
      pecs('2026-09-14'),
      pecs('2026-09-16', 'u-2'),
      ouverte,
      pecs('2026-09-18'),
      pecs('2026-09-19'), // Apres la date
    ];
    expect(weekVolume(logs, exercises, 'u-1', '2026-09-18').get('pecs')).toBe(2);
  });
});

describe(plannedVolume, () => {
  it('compte les series prevues au poids de leur fourchette, la cible de RIR tenue', () => {
    const session = seance('A', [
      item('developpe-couche', { sets: 4, repMin: 8, repMax: 12 }),
      item('squat-barre', { sets: 4, repMin: 3, repMax: 5 }),
      item('gainage', { sets: 2, repMin: null, repMax: null }),
      item('curl-libre', { sets: 3 }),
    ]);
    expect(Object.fromEntries(plannedVolume(session, exercises))).toStrictEqual({
      pecs: 4,
      triceps: 2,
      quadriceps: 3,
      fessiers: 3,
      abdos: 2,
    });
    // Sans fourchette, une serie prevue compte pour une.
    const ouverte = seance('C', [item('squat-barre', { sets: 2, repMin: null, repMax: null })]);
    expect(plannedVolume(ouverte, exercises).get('quadriceps')).toBe(2);
    const leger = seance('B', [item('squat-barre', { sets: 3, targetRirMin: 4 })]);
    expect(plannedVolume(leger, exercises).size).toBe(0);
  });
});

describe(weekVolumeBefore, () => {
  // La seance en cours : vendredi 18 septembre, a 8 h.
  const live = seanceEnCours({ plan: [] });
  const une = (exerciseId: string) => serie(exerciseId, 1, 60, 10, 2);

  it('compte les seances terminees du joueur, du lundi jusqu’a la seance, elle exclue', () => {
    const logs = [
      journal({ date: '2026-09-13', series: [une('squat-barre')] }), // Semaine d'avant
      journal({ date: '2026-09-14', series: [une('squat-barre')] }),
      journal({ date: '2026-09-15', user: 'u-2', series: [une('squat-barre')] }),
      journal({ date: '2026-09-16', series: [serie('squat-barre', 1, 60, 0)] }), // Abandon
      journal({
        id: 'matin',
        date: '2026-09-18',
        startedAt: '2026-09-18T06:00:00.000Z',
        series: [une('squat-barre')],
      }),
      journal({
        id: 'soir',
        date: '2026-09-18',
        startedAt: '2026-09-18T18:00:00.000Z',
        series: [une('squat-barre')],
      }),
      { ...live, entries: [une('squat-barre')], endedAt: '2026-09-18' }, // La seance elle-meme
    ];
    expect(weekVolumeBefore(logs, exercises, live).get('quadriceps')).toBe(2);
  });
});

describe(addVolumes, () => {
  it('additionne muscle par muscle', () => {
    const a = new Map([['pecs', 2]] as const);
    const b = new Map([
      ['pecs', 1.5],
      ['dorsaux', 1],
    ] as const);
    expect(Object.fromEntries(addVolumes(a, b))).toStrictEqual({ pecs: 3.5, dorsaux: 1 });
  });
});

describe(zoneOf, () => {
  it('insuffisant sous 6, maintien de 6 a 12, progression a partir de 12, meme au-dela de 20', () => {
    expect(WEEK_SETS).toStrictEqual({ maintain: 6, growth: 12, max: 20 });
    expect([0, 5.5, 6, 11.5, 12, 20, 24].map((sets) => zoneOf(sets))).toStrictEqual([
      'low',
      'low',
      'maintain',
      'maintain',
      'growth',
      'growth',
      'growth',
    ]);
    expect(ZONE_SPOKEN.maintain).toBe('maintien, progression dès 12');
  });

  it('ecrit les series au demi inferieur, pour ne jamais afficher un palier pas encore atteint', () => {
    expect([0, 1.5, 7.25, 11.75, 12].map((sets) => effectiveSets(sets))).toStrictEqual([
      '0',
      '1,5',
      '7',
      '11,5',
      '12',
    ]);
    // 11,75 reste jaune : le chiffre aussi reste sous 12.
    expect(zoneOf(11.75)).toBe('maintain');
  });
});
