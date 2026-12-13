/** @vitest-environment jsdom */
import { currentSession } from '../../shared/journal.mjs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { demarrerServeur } from '../support/serveur';
import type { ServeurDeTest } from '../support/serveur';
import { demarrerAppareil } from '../support/appareil';
import type { Appareil } from '../support/appareil';
import { etape, etat, item, journal, serie } from '../support/fabrique';
import { todayIso } from '../../src/format';

describe('compléter la dernière séance du jour depuis le journal', () => {
  let serveur: ServeurDeTest;
  let app: Appareil;
  const plan = [etape(item('squat-barre', { sets: 1 }))];
  const log = {
    ...journal({
      date: todayIso(),
      series: [{ ...serie('squat-barre', 1, 60, 8), itemId: plan[0].id }],
      startedAt: new Date().toISOString(),
      endedAt: new Date().toISOString(),
    }),
    plan,
  };

  beforeAll(async () => {
    serveur = await demarrerServeur(etat({ logs: [log] }));
    app = await demarrerAppareil(serveur, {
      url: '/history',
      localStorage: { 'dojo.user.v1': 'u-1' },
    });
  });

  afterAll(async () => {
    await app.demonter();
    await serveur.fermer();
  });

  it('rouvre une séance complète et reste ouverte après rechargement', async () => {
    await app.attendre('Reprendre la séance');
    await app.clic('Reprendre la séance');
    await app.attendre('Compléter la séance');
    // La barre des muscles est bord a bord, comme dans l'arene.
    expect(app.racine.querySelector('.muscle-progress')?.closest('.pad-x')).toBeNull();
    await app.attendreSynchro();
    await app.recharger();
    await app.attendre('Compléter la séance');
    expect((await serveur.lireJson()).logs).toHaveLength(1);
  });

  it('ajoute une série sans rejouer celles déjà enregistrées', async () => {
    await app.clic('+ série · Squat barre');
    await app.attendre('série 2 sur 2');
    await app.valider();
    await app.attendre('Compléter la séance');
    await app.attendreSynchro();
    const state = await serveur.lireJson();
    expect(currentSession(state, 'u-1')!.entries).toHaveLength(2);
    expect(state.logs[0].entries).toHaveLength(2);
    expect(state.logs[0].plan![0].sets).toBe(2);
  });

  it('ajoute un exercice puis clôture en remplaçant le journal', async () => {
    await app.clic('+ exercice');
    await app.choisirExercice('Dips');
    await app.attendre('Dips');
    await app.valider();
    await app.clic('terminer');
    await app.attendre('you win');
    await app.attendreSynchro();
    const state = await serveur.lireJson();
    expect(state.logs.filter((l) => !l.endedAt)).toStrictEqual([]);
    expect(state.logs).toHaveLength(1);
    expect(state.logs[0]).toMatchObject({ id: log.id, startedAt: log.startedAt });
    expect(state.logs[0].entries).toHaveLength(3);
    expect(state.logs[0].plan).toHaveLength(2);
  });

  it('reprend une séance partielle et abandonne sans perdre le journal précédent', async () => {
    window.history.replaceState({}, '', '/history');
    await app.recharger();
    await app.attendre('Reprendre la séance');
    await app.clic('Reprendre la séance');
    await app.attendre('série 2 sur 3');
    expect(app.texte()).toContain('Dips');
    await app.clic('← quitter');
    await app.attendre('choisis ton combat');
    await app.attendreSynchro();
    const state = await serveur.lireJson();
    expect(state.logs.filter((l) => !l.endedAt)).toStrictEqual([]);
    expect(state.logs[0].entries).toHaveLength(3);
  });
});

describe('revenir sur la dernière série d’une reprise, puis la clôturer', () => {
  let serveur: ServeurDeTest;
  let app: Appareil;
  const plan = [etape(item('squat-barre', { sets: 1 }))];
  const log = {
    ...journal({
      date: todayIso(),
      series: [{ ...serie('squat-barre', 1, 60, 8), itemId: plan[0].id }],
      startedAt: new Date().toISOString(),
      endedAt: new Date().toISOString(),
    }),
    plan,
  };

  beforeAll(async () => {
    serveur = await demarrerServeur(etat({ logs: [log] }));
    app = await demarrerAppareil(serveur, {
      url: '/history',
      localStorage: { 'dojo.user.v1': 'u-1' },
    });
    await app.attendre('Reprendre la séance');
    await app.clic('Reprendre la séance');
    await app.attendre('Compléter la séance');
  });

  afterAll(async () => {
    await app.demonter();
    await serveur.fermer();
  });

  it('annule la dernière série et la rejoue dans l’arène', async () => {
    await app.clic('annuler la dernière');
    await app.attendre('série 1 sur 1');
    await app.attendreSynchro();
    expect(currentSession(await serveur.lireJson(), 'u-1')!.entries).toStrictEqual([]);
    await app.valider();
    await app.attendre('Compléter la séance');
    expect(app.texte()).toContain('1 séries réalisées');
  });

  it('ouvre puis referme le catalogue sans rien ajouter', async () => {
    const recherche = 'input[aria-label="rechercher un exercice"]';
    await app.clic('+ exercice');
    await app.saisir(recherche, 'Dips');
    await app.clic('← retour');
    await app.attendre('+ exercice');
    expect(app.racine.querySelector(recherche)).toBeNull();
    expect(app.texte()).toContain('Compléter la séance');
    // La barre des muscles ouvre aussi le catalogue, sur les exercices du muscle touche.
    await app.cliquer('[data-muscle="pecs"] button');
    await app.attendre('travaille : Pectoraux');
    await app.clic('← retour');
    await app.attendre('+ exercice');
  });

  it('revient au journal sans rien clôturer', async () => {
    await app.clic('← historique');
    await app.attendre('par exercice');
    await app.attendreSynchro();
    expect(currentSession(await serveur.lireJson(), 'u-1')).toBeDefined();
  });

  it('clôture la reprise en gardant ses séries', async () => {
    window.history.replaceState({}, '', '/arena');
    await app.recharger();
    await app.attendre('Compléter la séance');
    await app.clic('clôturer la reprise');
    await app.attendre('par exercice');
    await app.attendreSynchro();
    const state = await serveur.lireJson();
    expect(currentSession(state, 'u-1')).toBeUndefined();
    expect(state.logs).toHaveLength(1);
    expect(state.logs[0].entries).toHaveLength(1);
    expect(state.logs[0].endedAt).not.toBeNull();
  });
});
