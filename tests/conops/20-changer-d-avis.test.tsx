/** @vitest-environment jsdom */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { demarrerAppareil } from '../support/appareil';
import type { Appareil } from '../support/appareil';
import { etape, etat, item, joueur, journal, serie } from '../support/fabrique';
import { demarrerServeur } from '../support/serveur';
import type { ServeurDeTest } from '../support/serveur';
import { todayIso } from '../../src/format';

/**
 * ConOps 20 — changer d'avis. Chaque geste definitif demande confirmation : repondre
 * « Annuler » ne supprime ni ne cloture rien, ni a l'ecran ni sur le serveur.
 */
describe("changer d'avis devant une confirmation", () => {
  let serveur: ServeurDeTest;
  let app: Appareil;
  const plan = [etape(item('squat-barre', { sets: 1 }))];
  const reprise = {
    ...journal({
      id: 'log-du-jour',
      date: todayIso(),
      series: [{ ...serie('squat-barre', 1, 60, 8), itemId: plan[0].id }],
      startedAt: new Date().toISOString(),
      endedAt: new Date().toISOString(),
    }),
    plan,
  };

  /** La prochaine confirmation recoit « Annuler ». */
  const refuserLaProchaine = () => vi.mocked(window.confirm).mockReturnValueOnce(false);

  beforeAll(async () => {
    serveur = await demarrerServeur(
      etat({
        users: [joueur(), joueur({ id: 'u-2', name: 'Lisa', palette: 1 })],
        logs: [journal({ date: '2026-09-01', series: [serie('squat-barre', 1, 80, 8)] }), reprise],
      }),
    );
    app = await demarrerAppareil(serveur, { localStorage: { 'dojo.user.v1': 'u-1' } });
    await app.attendre('choisis ton combat');
  });

  afterAll(async () => {
    await app.demonter();
    await serveur.fermer();
  });

  it('garde une séance du journal', async () => {
    await app.clic('historique');
    await app.attendre('P1-A');
    refuserLaProchaine();
    await app.appuyerLong('P1-A');
    expect(window.confirm).toHaveBeenLastCalledWith(expect.stringContaining('Supprimer la séance'));
    await app.attendreSynchro();
    expect((await serveur.lireJson()).logs).toHaveLength(2);
  });

  it('garde une reprise ouverte en refusant de la clôturer', async () => {
    await app.clic('Reprendre la séance');
    await app.attendre('Compléter la séance');
    refuserLaProchaine();
    await app.clic('clôturer la reprise');
    expect(app.texte()).toContain('Compléter la séance');
    await app.attendreSynchro();
    expect((await serveur.lireJson()).logs.find((l) => l.id === 'log-du-jour')?.endedAt).toBeNull();
    // Clore pour de bon, pour la suite du scenario.
    await app.clic('clôturer la reprise');
    await app.attendre('par exercice');
    await app.clic('← dojo');
  });

  it('garde une séance du programme et le programme lui-même', async () => {
    await app.clic('programme');
    await app.attendre('créer un programme');
    refuserLaProchaine();
    await app.appuyerLong('P1');
    expect(app.texte()).toContain('Programme test');
    // Un vrai toucher commence par `pointerdown` : la carte s'ouvre apres l'appui long refuse.
    await app.appuyerBrievement('P1');
    await app.attendre('nom du programme');
    await app.clic('A');
    await app.attendre('nom de la séance');
    refuserLaProchaine();
    await app.clic('supprimer la séance');
    expect(app.texte()).toContain('nom de la séance');
    await app.attendreSynchro();
    const [programme] = (await serveur.lireJson()).programs;
    expect(programme.sessions).toHaveLength(2);
  });

  it('garde un joueur, et supprimer un autre que soi ne change pas de profil', async () => {
    await app.clicContenant('← ');
    await app.clic('← programmes');
    await app.clic('← dojo');
    await app.clic('changer');
    await app.attendre('select player');
    refuserLaProchaine();
    await app.appuyerLong('Lisa');
    expect(app.texte()).toContain('Lisa');
    await app.appuyerLong('Lisa');
    await app.attendreAbsence('Lisa');
    await app.attendreSynchro();
    expect((await serveur.lireJson()).users.map((u) => u.name)).toStrictEqual(['Ludo']);
    // Ludo reste le joueur de l'appareil : supprimer Lisa ne l'a pas deconnecte.
    expect(localStorage.getItem('dojo.user.v1')).toBe('u-1');
  });
});
