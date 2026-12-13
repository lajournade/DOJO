/** @vitest-environment jsdom */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppState, LiveSession } from '../../../src/types';
import {
  etape,
  etat,
  item,
  journal,
  programme,
  seanceEnCours,
  serie,
} from '../../support/fabrique';

/**
 * Les gestes de seance tels que l'arene les appelle, contre le vrai magasin : ce qu'ils
 * ecrivent, et surtout ce qu'ils refusent de faire.
 */
async function charger(depart: AppState) {
  vi.resetModules();
  localStorage.clear();
  const state = await import('../../../src/store/state');
  const session = await import('../../../src/store/session');
  const players = await import('../../../src/store/players');
  const { queue } = await import('../../../src/store/queue');
  state.setState(depart);
  state.setCurrentUser('u-1');
  const enCours = () => state.getView().liveSession;
  return { ...state, ...session, ...players, queue, enCours };
}

describe('les gestes de seance', () => {
  beforeEach(() => localStorage.clear());

  it('ne demarre pas une seconde seance quand une est deja ouverte', async () => {
    const live = seanceEnCours({ plan: [etape(item('squat-barre'))] });
    const m = await charger(etat({ logs: [live] }));
    const [seance] = programme().sessions;
    expect(m.startSession(programme(), seance).id).toBe(live.id);
    expect(m.startFreeSession().id).toBe(live.id);
    expect(m.queue.size).toBe(0);
  });

  it("n'ajoute pas de ronde a un exercice abandonne", async () => {
    const plan = [etape(item('squat-barre', { sets: 1 }))];
    const live = seanceEnCours({
      plan,
      entries: [{ ...serie('squat-barre', 1, 60, 0), itemId: plan[0].id }],
    });
    const m = await charger(etat({ logs: [live] }));
    m.extendStep(m.enCours()!, 0);
    expect(m.queue.size).toBe(0);
    expect(m.enCours()!.plan[0].sets).toBe(1);
  });

  it("n'ouvre pas un groupe entierement joue depuis la carte", async () => {
    const plan = [etape(item('squat-barre', { sets: 1 })), etape(item('dips'))];
    const live = seanceEnCours({
      plan,
      entries: [{ ...serie('squat-barre', 1, 60, 8), itemId: plan[0].id }],
      cursor: { planIndex: 1, setIndex: 1 },
    });
    const m = await charger(etat({ logs: [live] }));
    m.jumpTo(m.enCours()!, 0);
    expect(m.queue.size).toBe(0);
  });

  it('ignore un exercice absent du catalogue, pour remplacer ou ajouter', async () => {
    const live = seanceEnCours({ plan: [etape(item('squat-barre'))] });
    const m = await charger(etat({ logs: [live] }));
    m.replaceStep(m.enCours()!, 'inconnu', { weight: 60, reps: 8 });
    m.appendStep(m.enCours()!, '');
    m.appendStep(m.enCours()!, 'inconnu');
    expect(m.queue.size).toBe(0);
    // Remplacer par lui-meme ne fait rien non plus.
    m.replaceStep(m.enCours()!, 'squat-barre', { weight: 60, reps: 8 });
    expect(m.queue.size).toBe(0);
  });

  it('ne remplace rien quand le curseur est sorti du plan', async () => {
    const live = seanceEnCours({
      plan: [etape(item('squat-barre'))],
      cursor: { planIndex: 1, setIndex: 1 },
    });
    const m = await charger(etat({ logs: [live] }));
    m.replaceStep(m.enCours()!, 'dips', { weight: 0, reps: 8 });
    expect(m.queue.size).toBe(0);
  });

  it("n'annule rien sans serie, et annule une serie sans pas connu sans deplacer le curseur", async () => {
    const live: LiveSession = seanceEnCours({ plan: [etape(item('squat-barre'))] });
    const m = await charger(etat({ logs: [live] }));
    m.undoLastSet(m.enCours()!);
    expect(m.queue.size).toBe(0);

    // Une serie d'un ancien journal, sans `itemId` : elle se retire, le curseur reste.
    const ancien = seanceEnCours({
      plan: [etape(item('squat-barre'))],
      entries: [serie('dips', 1, 0, 8)],
    });
    const n = await charger(etat({ logs: [ancien] }));
    n.undoLastSet(n.enCours()!);
    expect(n.queue.all().map((op) => op.type)).toStrictEqual(['set.remove']);
    expect(n.enCours()!.entries).toStrictEqual([]);
  });

  it("enregistre la duree d'une serie chronometree et passe a la suivante", async () => {
    const plan = [{ ...etape(item('gainage', { sets: 2 })), tracking: 'duration' as const }];
    const m = await charger(etat({ logs: [seanceEnCours({ plan })] }));
    m.logSet(m.enCours()!, { reps: 45, weight: 0, rir: null });
    expect(m.enCours()!.entries[0]).toMatchObject({ reps: null, seconds: 45, weight: null });
    expect(m.enCours()!.cursor).toStrictEqual({ planIndex: 0, setIndex: 2 });
  });

  it('en seance libre, un exercice sans serie jouee est encore a faire', async () => {
    const live = { ...seanceEnCours({ plan: [etape(item('dips'))] }), mode: 'free' as const };
    const m = await charger(etat({ logs: [live] }));
    expect(m.stepStatus(m.enCours()!, 0)).toBe('todo');
  });

  it('seul dans le dojo, le portrait ne passe la main a personne', async () => {
    const m = await charger(etat({ logs: [journal({ date: '2026-09-01', series: [] })] }));
    m.switchToNextUser();
    expect(m.getCurrentUserId()).toBe('u-1');
  });
});
