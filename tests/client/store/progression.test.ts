import { describe, expect, it } from 'vitest';
import { advise, deloadWeight, gainLabel, plateau } from '../../../src/store/progression';
import type { Advice } from '../../../src/store/progression';
import {
  etape,
  etat,
  historiqueCycle,
  historiqueMontee,
  historiquePalier,
  item,
  journal,
  serie,
  vue,
} from '../../support/fabrique';
import type { SessionLog } from '../../../src/types';

const squat = etape(item('squat-barre'));
const dev = etape(item('developpe-couche'));
const avec = (logs: SessionLog[]) => vue(etat({ logs }));

describe('advise — la double progression', () => {
  it('ne propose rien pour un exercice jamais pratique', () => {
    expect(advise(avec([]), squat, 1)).toBeNull();
  });

  it('monte de 2,5 kg quand le haut de fourchette est atteint a la reserve demandee', () => {
    const a = advise(avec(historiqueMontee()), squat, 3);
    expect(a).toMatchObject({ weight: 102.5, reps: 8, trend: 'up', from: 100 });
    expect(a?.reason).toBe('rir 2 ≥ cible 2 · 12 reps atteintes');
  });

  it("laisse l'echauffement a ses valeurs : seule la serie de travail monte", () => {
    const s = avec(historiqueMontee());
    expect(advise(s, squat, 1)).toMatchObject({ weight: 60, reps: 8, trend: 'hold', reason: '' });
    expect(advise(s, squat, 2)).toMatchObject({ weight: 80, reps: 8, trend: 'hold' });
  });

  it("ajoute une repetition tant que la fourchette n'est pas remplie, plafonnee au maximum", () => {
    const s = avec(historiqueMontee());
    expect(advise(s, dev, 3)).toMatchObject({ weight: 50, reps: 11, trend: 'reps' });
    expect(advise(s, dev, 3)?.reason).toBe('rir 2 ≥ cible 2 · encore une rep avant la charge');
    const presque = avec([
      journal({ date: '2026-09-11', series: [serie('developpe-couche', 1, 50, 11, 2)] }),
    ]);
    expect(advise(presque, dev, 1)).toMatchObject({ reps: 12, trend: 'reps' });
  });

  it('monte tout de suite quand la serie de travail etait trop legere (RIR 4 et plus)', () => {
    const leger = avec([
      journal({ date: '2026-09-11', series: [serie('squat-barre', 1, 100, 9, 4)] }),
    ]);
    const a = advise(leger, squat, 1);
    expect(a).toMatchObject({ weight: 102.5, reps: 8, trend: 'up', from: 100 });
    expect(a?.reason).toBe('rir 4+ · trop léger, la série ne compte pas');
    // Sous le bas de la fourchette (et trop loin de l'echec pour transposer), pas de montee.
    const dix = etape(item('squat-barre', { repMin: 10, repMax: 12 }));
    const court = avec([
      journal({ date: '2026-09-11', series: [serie('squat-barre', 1, 100, 9, 4)] }),
    ]);
    expect(advise(court, dix, 1)).toMatchObject({ weight: 100, reps: 10, trend: 'reps' });
  });

  it('maintient sans commentaire quand le RIR est sous la cible', () => {
    const s = avec([
      journal({ date: '2026-09-11', series: [serie('squat-barre', 1, 100, 12, 1)] }),
    ]);
    expect(advise(s, squat, 1)).toMatchObject({ weight: 100, reps: 12, trend: 'hold', reason: '' });
  });

  it('sans cible de RIR, la progression se joue aux seules repetitions', () => {
    const libre = etape(item('squat-barre', { targetRirMin: null, targetRirMax: null }));
    const s = avec([
      journal({ date: '2026-09-11', series: [serie('squat-barre', 1, 100, 12, 0)] }),
    ]);
    const a = advise(s, libre, 1);
    expect(a).toMatchObject({ weight: 102.5, trend: 'up' });
    expect(a?.reason).toBe('12 reps atteintes');
  });

  it('reconduit tel quel sans fourchette, ou sans RIR dans la derniere seance', () => {
    const sansFourchette = etape(item('squat-barre', { repMin: null, repMax: null }));
    const s = avec([
      journal({ date: '2026-09-11', series: [serie('squat-barre', 1, 100, 12, 2)] }),
    ]);
    expect(advise(s, sansFourchette, 1)).toMatchObject({ weight: 100, reps: 12, trend: 'hold' });
    expect(advise(avec(historiqueCycle(false)), squat, 3)).toMatchObject({
      weight: 100,
      trend: 'hold',
    });
    // Une serie sans reps renseignees : rien a lire, on reconduit la charge et le bas de fourchette.
    const vide = avec([
      journal({ date: '2026-09-11', series: [serie('squat-barre', 1, 100, null, 2)] }),
    ]);
    expect(advise(vide, squat, 1)).toMatchObject({ weight: 100, reps: 8, trend: 'hold' });
  });

  it("retombe sur la derniere serie renseignee quand la serie demandee n'existe pas", () => {
    expect(advise(avec(historiqueMontee()), squat, 5)).toMatchObject({
      weight: 102.5,
      trend: 'up',
    });
  });
});

describe('advise — la transposition entre fourchettes', () => {
  const courte = etape(item('squat-barre', { repMin: 5, repMax: 6 }));

  it("reporte 100 kg × 8 a RIR 2 sur 107,5 kg pour 5 repetitions (l'exemple du README)", () => {
    const a = advise(avec(historiqueCycle()), courte, 3);
    expect(a).toMatchObject({ weight: 107.5, reps: 5, trend: 'shift', from: 100 });
    expect(a?.reason).toBe('8 reps → 5 · 1rm est. 133 kg');
  });

  it("applique le meme rapport a la rampe d'echauffement, arrondi en dessous", () => {
    const s = avec(historiqueCycle());
    expect(advise(s, courte, 1)).toMatchObject({ weight: 62.5, trend: 'shift', from: 60 });
    expect(advise(s, courte, 2)).toMatchObject({ weight: 85, trend: 'shift', from: 80 });
  });

  it('peut descendre, vers une fourchette plus longue', () => {
    const longue = etape(item('squat-barre', { repMin: 15, repMax: 20, targetRirMin: 3 }));
    const a = advise(avec(historiqueCycle()), longue, 3)!;
    expect(a.trend).toBe('shift');
    expect(a.weight).toBeLessThan(100);
    expect(gainLabel(a)).toMatch(/^−[\d,]+ kg$/u);
  });

  it("ne transpose ni sans RIR, ni au-dela de douze repetitions a l'echec, ni sans fourchette", () => {
    expect(advise(avec(historiqueCycle(false)), courte, 3)?.trend).toBe('hold');
    // 12 reps a RIR 4 : seize a l'echec, Epley extrapole — la double progression reprend la main.
    const long = avec([
      journal({ date: '2026-09-11', series: [serie('squat-barre', 1, 100, 12, 4)] }),
    ]);
    expect(advise(long, courte, 1)?.trend).toBe('up');
    const sans = etape(item('squat-barre', { repMin: null, repMax: null }));
    expect(advise(avec(historiqueCycle()), sans, 3)?.trend).toBe('hold');
  });

  it('ne dit rien quand la charge transposee est la meme, ou nulle', () => {
    // 100 kg × 10 a RIR 5 : 1RM 150 ; pour 12 reps a RIR 3, 150 / 1,5 = 100 kg, la charge d'origine.
    const proche = etape(item('squat-barre', { repMin: 12, repMax: 15, targetRirMin: 3 }));
    const meme = avec([
      journal({ date: '2026-09-11', series: [serie('squat-barre', 1, 100, 10, 5)] }),
    ]);
    expect(advise(meme, proche, 1)).toMatchObject({ weight: 100, trend: 'reps' });
    const zero = avec([
      journal({ date: '2026-09-11', series: [serie('squat-barre', 1, 0, 8, 2)] }),
    ]);
    // Au poids du corps (charge nulle), rien a transposer : la double progression parle.
    expect(advise(zero, courte, 1)).toMatchObject({ weight: 2.5, trend: 'up' });
  });
});

describe(gainLabel, () => {
  const base: Advice = { weight: 0, reps: 0, trend: 'hold', reason: '', from: 0 };

  it('nomme chaque tendance', () => {
    expect(gainLabel({ ...base, trend: 'up' })).toBe('+2,5 kg');
    expect(gainLabel({ ...base, trend: 'reps' })).toBe('+1 rep');
    expect(gainLabel({ ...base, trend: 'shift', weight: 107.5, from: 100 })).toBe('+7,5 kg');
    expect(gainLabel({ ...base, trend: 'shift', weight: 90, from: 100 })).toBe('−10 kg');
    expect(gainLabel(base)).toBe('');
  });
});

describe('plateau — trois seances sans montee', () => {
  it('constate trois seances a la meme charge sans un rep de plus', () => {
    expect(plateau(avec(historiquePalier()), squat)).toStrictEqual({ sessions: 3, weight: 100 });
  });

  it('ne dit rien avant trois seances, ni si la charge a bouge', () => {
    expect(plateau(avec(historiquePalier().slice(1)), squat)).toBeNull();
    const logs = historiquePalier();
    logs[0].entries[2].weight = 97.5;
    expect(plateau(avec(logs), squat)).toBeNull();
  });

  it('compte une montee en reps comme une progression', () => {
    const logs = historiquePalier();
    logs[2].entries[2].reps = 9;
    expect(plateau(avec(logs), squat)).toBeNull();
  });

  it('ignore une seance sans RIR sans rompre la serie', () => {
    const logs = historiquePalier();
    logs[1].entries[2].rir = null;
    logs.push(journal({ date: '2026-09-13', series: [serie('squat-barre', 1, 100, 8, 1)] }));
    expect(plateau(avec(logs), squat)).toStrictEqual({ sessions: 3, weight: 100 });
  });

  it('compte plus de trois seances quand le palier dure', () => {
    const logs = [
      ...historiquePalier(),
      journal({ date: '2026-09-13', series: [serie('squat-barre', 1, 100, 8, 1)] }),
    ];
    expect(plateau(avec(logs), squat)?.sessions).toBe(4);
  });
});

describe(deloadWeight, () => {
  it('retire un cran, jamais sous zero', () => {
    expect(deloadWeight(100)).toBe(97.5);
    expect(deloadWeight(1)).toBe(0);
  });
});

describe('les abandons', () => {
  it('ignore un abandon avec RIR dans les conseils et les paliers', () => {
    const zero = journal({ date: '2026-09-19', series: [serie('squat-barre', 1, 999, 0, 4)] });
    const logs = historiqueMontee();
    expect(advise(avec([...logs, zero]), squat, 3)).toStrictEqual(advise(avec(logs), squat, 3));
    expect(advise(avec([zero]), squat, 1)).toBeNull();
    const stalled = historiquePalier();
    expect(plateau(avec([...stalled, zero]), squat)).toStrictEqual(plateau(avec(stalled), squat));
  });
});

describe('les cas limites de la montee en charge', () => {
  it('ne propose rien pour un exercice chronometre', () => {
    const gainage = { ...etape(item('squat-barre')), tracking: 'duration' as const };
    expect(advise(avec(historiqueMontee()), gainage, 1)).toBeNull();
  });

  it('sans repetitions ni fourchette connues, reconduit la charge sur huit repetitions', () => {
    const sansFourchette = etape(item('squat-barre', { repMin: null, repMax: null }));
    const logs = [journal({ date: '2026-09-01', series: [serie('squat-barre', 1, 60, null)] })];
    expect(advise(avec(logs), sansFourchette, 1)).toMatchObject({
      weight: 60,
      reps: 8,
      trend: 'hold',
    });
  });

  it('transpose sans cible de RIR comme si la reserve visee etait nulle', () => {
    const courte = etape(item('squat-barre', { repMin: 3, repMax: 5, targetRirMin: null }));
    const a = advise(avec(historiqueCycle()), courte, 3)!;
    expect(a.trend).toBe('shift');
    // 100 kg × 8 a RIR 2 : 1RM estime 133,3 kg ; a 3 repetitions sans reserve, 121,2 kg,
    // arrondi au cran du compteur en dessous.
    expect(a.weight).toBe(120);
  });

  it('ne transpose pas vers une charge nulle : la double progression reprend la main', () => {
    const logs = [journal({ date: '2026-09-01', series: [serie('squat-barre', 1, 1, 8, 2)] })];
    const courte = etape(item('squat-barre', { repMin: 3, repMax: 5 }));
    // 1 kg × 8 transpose a 3–5 repetitions tomberait a 0 : pas de transposition. Huit
    // repetitions depassent le haut de la fourchette : la charge monte d'un cran.
    expect(advise(avec(logs), courte, 1)).toMatchObject({ trend: 'up', weight: 3.5, reps: 3 });
  });

  it('un palier sans repetitions notees reste un palier', () => {
    const logs = ['2026-09-01', '2026-09-05', '2026-09-09'].map((date) =>
      journal({ id: date, date, series: [serie('squat-barre', 1, 100, null, 1)] }),
    );
    expect(plateau(avec(logs), etape(item('squat-barre')))).toStrictEqual({
      sessions: 3,
      weight: 100,
    });
  });
});
