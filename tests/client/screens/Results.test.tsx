/** @vitest-environment jsdom */
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { useStore } from '../../../src/store/state';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Results } from '../../../src/screens/Results';
import type { SessionLog, UserView } from '../../../src/types';
import { etat, journal, serie, vue } from '../../support/fabrique';

/**
 * Le bilan de fin de combat, ecran seul : le rang compare le volume a la fois precedente
 * sur la meme seance du programme, les records se mesurent a tout l'historique d'avant.
 */
const store = vi.hoisted(() => ({ state: {} as UserView, loaded: true }));
const navigate = vi.hoisted(() => vi.fn());
// Le magasin simule ne porte que ce que l'ecran lit.
vi.mock(import('../../../src/store/state'), () => ({
  useStore: () => store as unknown as ReturnType<typeof useStore>,
}));
vi.mock(import('../../../src/router'), () => ({ navigate }));

let container: HTMLDivElement;
let root: Root;
/** La lettre du rang, seule en grand a cote du libelle « rang ». */
const rang = () => container.querySelector('.arcade-title.text-p4')?.textContent;

async function bilan(logs: SessionLog[], exercises = etat().exercises) {
  store.state = vue(etat({ logs, exercises }));
  await act(async () => root.render(<Results />));
  return container.textContent ?? '';
}

/** Une seance A d'un exercice, a cette charge, huit repetitions par serie. */
const seanceA = (date: string, poids: number, patch: Partial<SessionLog> = {}) =>
  journal({ id: `log-${date}`, date, series: [serie('squat-barre', 1, poids, 10)], ...patch });

describe('le bilan', () => {
  beforeEach(() => {
    navigate.mockReset();
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  it.each([
    [110, 'S', '+10 % de volume'],
    [103, 'A', '+3 % de volume'],
    [98, 'B', '-2 % de volume'],
    [90, 'C', '-10 % de volume'],
  ])('a %s kg contre 100 la fois d’avant : rang %s', async (poids, lettre, volume) => {
    const t = await bilan([seanceA('2026-09-01', 100), seanceA('2026-09-08', poids)]);
    expect(t).toContain('you win');
    expect(t).toContain(volume);
    expect(rang()).toBe(lettre);
    expect(t).toContain(`tonnage${(poids * 10).toLocaleString('fr-FR')} kg`);
  });

  it('donne A sans point de comparaison : premiere fois, volume nul, ou seance libre', async () => {
    await bilan([seanceA('2026-09-08', 100)]);
    expect(rang()).toBe('A');
    await bilan([seanceA('2026-09-01', 0), seanceA('2026-09-08', 100)]);
    expect(rang()).toBe('A');
    const libre = seanceA('2026-09-08', 50, { mode: 'free', sessionId: null });
    expect(await bilan([seanceA('2026-09-01', 100), libre])).not.toContain('% de volume');
    expect(rang()).toBe('A');
  });

  it('annonce les records battus, et eux seuls', async () => {
    const t = await bilan([seanceA('2026-09-01', 100), seanceA('2026-09-08', 105)]);
    expect(t).toContain('nouveaux records');
    expect(t).toContain('Squat barre · 105 kg');
    expect(await bilan([seanceA('2026-09-01', 100), seanceA('2026-09-08', 100)])).not.toContain(
      'nouveaux records',
    );
  });

  it('compte les secondes des exercices chronometres, la duree et les abandons', async () => {
    const t = await bilan(
      [
        journal({
          date: '2026-09-08',
          startedAt: '2026-09-08T08:00:00.000Z',
          endedAt: '2026-09-08T08:42:00.000Z',
          series: [
            { ...serie('gainage', 1, null, null), seconds: 45 },
            { ...serie('gainage', 2, null, null), seconds: 30 },
            serie('squat-barre', 1, 60, 8),
            serie('dips', 1, 0, 0),
          ],
        }),
      ],
      [...etat().exercises, { id: 'gainage', name: 'Gainage', tracking: 'duration' }],
    );
    expect(t).toContain('durée cumulée75 s');
    expect(t).toContain('répétitions8');
    expect(t).toContain('durée42 min');
    expect(t).toContain('exercices abandonnés1');
  });

  it('ne dit pas de duree pour une seance importee sans horaires', async () => {
    expect(await bilan([seanceA('2026-09-08', 100)])).toContain('durée—');
  });

  it("ramene a l'accueil s'il n'y a rien a montrer", async () => {
    await bilan([]);
    expect(navigate).toHaveBeenCalledWith('/', { replace: true });
  });

  it('continue vers l’accueil ou vers l’historique', async () => {
    await bilan([seanceA('2026-09-08', 100)]);
    const bouton = (texte: string) =>
      [...container.querySelectorAll('button')].find((b) => b.textContent === texte);
    await act(async () => bouton('voir l’historique')?.click());
    expect(navigate).toHaveBeenCalledWith('/history');
    await act(async () => bouton('continue')?.click());
    expect(navigate).toHaveBeenCalledWith('/', { replace: true });
  });
});
