/** @vitest-environment jsdom */
import { currentSession } from '../../shared/journal.mjs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { demarrerServeur } from '../support/serveur';
import type { ServeurDeTest } from '../support/serveur';
import { demarrerAppareil } from '../support/appareil';
import type { Appareil } from '../support/appareil';
import { etat, journal, serie } from '../support/fabrique';

/**
 * ConOps 5 — la machine ne se liberera pas : `remplacer` ouvre le catalogue plein ecran et met
 * un autre exercice a la place, pour cette seance seulement. Un exercice cree (nom et machine)
 * entre au catalogue et garde le compteur ; un exercice connu ramene ses series et sa charge
 * de l'historique.
 */
describe('remplacer un exercice en cours de seance', () => {
  let serveur: ServeurDeTest;
  let app: Appareil;

  beforeAll(async () => {
    const presse = journal({
      date: '2026-09-10',
      programCode: 'P1-B',
      sessionId: 'ses-b',
      series: [1, 2, 3, 4].map((i) => serie('presse-a-cuisses', i, 120, 10, i === 4 ? 2 : null)),
    });
    const state = etat({ logs: [presse] });
    Object.assign(state.exercises.find((e) => e.id === 'presse-a-cuisses')!, {
      primary: ['quadriceps'],
      secondary: ['fessiers', 'adducteurs'],
      machineId: 'leg-press',
    });
    state.exercises.find((e) => e.id === 'squat-barre')!.machineId = 'squat-rack';
    serveur = await demarrerServeur(state);
    app = await demarrerAppareil(serveur, { localStorage: { 'dojo.user.v1': 'u-1' } });
    await app.attendre('choisis ton combat');
    await app.clic('A');
    await app.clic('fight');
    await app.clicContenant('fight!');
    await app.attendre('impact');
  });

  afterAll(async () => {
    await app.demonter();
    await serveur.fermer();
  });

  const recherche = 'input[aria-label="rechercher un exercice"]';
  const propositions = () =>
    [...app.racine.querySelectorAll<HTMLElement>('[data-exercise-id]')].map(
      (b) => b.dataset.exerciseId,
    );

  it("l'echappement ou le retour referment le catalogue, le titre reste", async () => {
    await app.clic('remplacer');
    // L'exercice en place est signale dans la liste.
    expect(app.racine.querySelector('[data-exercise-id][aria-current]')?.textContent).toContain(
      'Squat barre',
    );
    await app.touche(recherche, 'Escape');
    expect(app.racine.querySelector(recherche)).toBeNull();
    await app.clic('remplacer');
    await app.clic('← retour');
    expect(app.racine.querySelector(recherche)).toBeNull();
    expect(app.texte()).toContain('Squat barre');
    expect(app.texte()).toContain('Squat Rack'); // Sa machine, sous le titre
  });

  it('un exercice cree garde le compteur et entre au catalogue avec sa machine', async () => {
    await app.appuyer('augmenter'); // 0 → 2,5 kg : le compteur porte une valeur a garder
    await app.clic('remplacer');
    await app.creerExercice('Curl biceps', 'biceps-curl');
    await app.attendre('Curl biceps');
    expect(app.texte()).toContain('Biceps Curl');
    expect(app.racine.querySelector('[data-muscle][aria-current]')).toBeNull();
    expect(app.racine.querySelectorAll('[data-muscle="quadriceps"] [data-status]')).toHaveLength(0);
    expect(app.texte()).toContain('série 1 sur 3');
    expect(app.texte()).toContain('2,5');
    await app.attendreSynchro();
    const json = await serveur.lireJson();
    expect(json.exercises.find((e) => e.id === 'curl-biceps--biceps-curl')).toMatchObject({
      name: 'Curl biceps',
      machineId: 'biceps-curl',
    });
    expect(currentSession(json, 'u-1')!.plan[0]).toMatchObject({
      exerciseId: 'curl-biceps--biceps-curl',
      sets: 3,
      carry: { weight: 2.5, reps: 8 },
    });
    // Le programme n'en sait rien.
    expect(json.programs[0].sessions[0].items[0].exerciseId).toBe('squat-barre');
  });

  it("un exercice connu ramene ses series et sa charge de l'historique", async () => {
    await app.clic('remplacer');
    await app.choisirExercice('presse a cuisses');
    await app.attendre('Presse à cuisses');
    expect(
      app.racine.querySelector('[data-muscle="quadriceps"][aria-current] [data-status="active"]'),
    ).not.toBeNull();
    expect(app.texte()).toContain('série 1 sur 4');
    expect(app.texte()).toContain('120');
    expect(app.texte()).toContain('record 120 kg');
    await app.attendreSynchro();
    const json = await serveur.lireJson();
    expect(json.exercises.filter((e) => e.id === 'presse-a-cuisses')).toHaveLength(1);
    expect(currentSession(json, 'u-1')!.plan[0]).toMatchObject({
      exerciseId: 'presse-a-cuisses',
      sets: 4,
    });
  });

  it('retrouve un exercice par son nom, en desordre et avec une faute, ou par sa machine', async () => {
    await app.clic('remplacer');
    // Sans saisie, tout le catalogue, par nom.
    expect(propositions()).toHaveLength(7);
    await app.saisir(recherche, 'cuises PRESSE');
    expect(propositions()).toStrictEqual(['presse-a-cuisses']);
    // Ses muscles sur la ligne : le principal plein, le secondaire cercle.
    const ligne = app.racine.querySelector('[data-exercise-id="presse-a-cuisses"]')!;
    expect(ligne.querySelector<HTMLElement>('[data-muscle-tag="quadriceps"]')?.dataset.role).toBe(
      'primary',
    );
    expect(ligne.querySelector<HTMLElement>('[data-muscle-tag="fessiers"]')?.dataset.role).toBe(
      'secondary',
    );
    expect(ligne.textContent).toContain('Leg Press');
    // Par un autre nom de la machine (« Power Rack »), sans le nom de l'exercice.
    await app.saisir(recherche, 'power rack');
    expect(propositions()).toStrictEqual(['squat-barre']);
    await app.saisir(recherche, 'zzz');
    expect(app.texte()).toContain('Aucun exercice ne répond.');
    await app.cliquer('[aria-label="effacer la recherche"]');
    expect(propositions()).toHaveLength(7);
    await app.touche(recherche, 'Escape');
    expect(app.racine.querySelector(recherche)).toBeNull();
  });

  it('remplacer par le meme exercice ne change rien', async () => {
    await app.clic('remplacer');
    await app.saisir(recherche, 'Presse à cuisses');
    await app.touche(recherche, 'Enter');
    expect(app.texte()).toContain('série 1 sur 4');
    await app.valider();
    await app.attendre('série 2 sur 4');
    await app.attendreSynchro();
    expect(currentSession(await serveur.lireJson(), 'u-1')!.entries[0]).toMatchObject({
      exerciseId: 'presse-a-cuisses',
      weight: 120,
    });
  });
});
