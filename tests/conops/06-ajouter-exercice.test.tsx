/** @vitest-environment jsdom */
import { currentSession } from '../../shared/journal.mjs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { demarrerServeur } from '../support/serveur';
import type { ServeurDeTest } from '../support/serveur';
import { demarrerAppareil } from '../support/appareil';
import type { Appareil } from '../support/appareil';
import { etat, journal, programme, serie } from '../support/fabrique';

/**
 * ConOps 6 — un exercice de plus se glisse en fin de seance depuis la carte, choisi dans le
 * catalogue plein ecran, et l'arene y va tout de suite ; ce qu'on quittait reste entame et
 * revient a son tour. Un exercice neuf se cree avec sa machine. Le rab entre au journal, le
 * programme n'en sait rien.
 */
describe('ajouter un exercice depuis la carte', () => {
  let serveur: ServeurDeTest;
  let app: Appareil;

  beforeAll(async () => {
    const dips = journal({
      date: '2026-09-10',
      series: [serie('dips', 1, 10, 8), serie('dips', 2, 10, 8, 2)],
    });
    serveur = await demarrerServeur(etat({ programs: [programme()], logs: [dips] }));
    app = await demarrerAppareil(serveur, { localStorage: { 'dojo.user.v1': 'u-1' } });
    await app.attendre('choisis ton combat');
    await app.clic('A');
    await app.clic('fight');
    await app.clicContenant('fight!');
    await app.attendre('impact');
    await app.valider(); // Le squat est entame
    await app.attendre('série 2 sur 3');
  });

  afterAll(async () => {
    await app.demonter();
    await serveur.fermer();
  });

  it("un exercice connu arrive avec ses series et sa charge, et l'arene y va", async () => {
    await app.clic('exos →');
    await app.attendre('restants');
    await app.clic('exercice');
    await app.choisirExercice('dips');
    await app.attendre('exo 3/3');
    expect(app.texte()).toContain('Dips');
    expect(app.texte()).toContain('série 1 sur 2');
    expect(app.texte()).toContain('10'); // La charge de la derniere fois
    await app.attendreSynchro();
    const json = await serveur.lireJson();
    expect(currentSession(json, 'u-1')!.plan.map((s) => s.exerciseId)).toStrictEqual([
      'squat-barre',
      'developpe-couche',
      'dips',
    ]);
    expect(currentSession(json, 'u-1')!.cursor).toStrictEqual({ planIndex: 2, setIndex: 1 });
    expect(json.programs[0].sessions[0].items).toHaveLength(2);
  });

  it('un inconnu prend les valeurs par defaut et entre au catalogue', async () => {
    await app.clic('exos →');
    await app.attendre('restants');
    expect(app.texte()).toContain('entamé'); // Le squat, laisse a sa deuxieme serie
    await app.clic('exercice');
    await app.creerExercice('Soulevé de terre', 'barbell');
    await app.attendre('exo 4/4');
    expect(app.texte()).toContain('Soulevé de terre');
    // La machine s'affiche sous le titre : c'est elle qui distingue deux homonymes.
    expect(app.racine.querySelector('h1 ~ div')?.textContent).toContain('Barbell');
    expect(app.texte()).toContain('répétitions (8–12)'); // Les valeurs par defaut
    await app.attendreSynchro();
    const json = await serveur.lireJson();
    expect(json.exercises.find((e) => e.id === 'souleve-de-terre--barbell')).toStrictEqual({
      id: 'souleve-de-terre--barbell',
      name: 'Soulevé de terre',
      machineId: 'barbell',
    });
    expect(currentSession(json, 'u-1')!.plan[3]).toMatchObject({
      exerciseId: 'souleve-de-terre--barbell',
      sets: 3,
      repMin: 8,
      repMax: 12,
    });
  });

  it("ouvre l'historique d'un exercice jamais pratique sans rien inventer", async () => {
    await app.clic('historique ↗');
    await app.attendre('Pas encore assez de séances');
    // L'exercice en cours est propose en tete, meme absent du journal.
    expect(app.racine.querySelector<HTMLSelectElement>('#history-exercise')?.value).toBe(
      'souleve-de-terre--barbell',
    );
    expect(app.texte()).toContain('Soulevé de terre · Barbell');
    await app.clic('← retour');
    await app.attendre('exo 4/4');
  });

  it("referme le catalogue sans rien ajouter : Entree sans nom, puis l'echappement", async () => {
    await app.clic('exos →');
    await app.attendre('restants');
    await app.clic('exercice');
    const recherche = 'input[aria-label="rechercher un exercice"]';
    await app.touche(recherche, 'Enter');
    expect(app.racine.querySelector(recherche)).not.toBeNull();
    await app.touche(recherche, 'Escape');
    expect(app.racine.querySelector(recherche)).toBeNull();
    expect(app.texte()).toContain('restants');
    await app.clic('← retour');
    await app.attendre('exo 4/4');
    await app.attendreSynchro();
    expect(currentSession(await serveur.lireJson(), 'u-1')!.plan).toHaveLength(4);
  });

  it('le rab entre au journal comme le reste, puis le combat revient sur ce qui restait', async () => {
    await app.valider();
    await app.attendre('série 2 sur 3');
    await app.valider();
    await app.valider();
    // Le souleve de terre fini : retour au squat, laisse a sa deuxieme serie.
    await app.attendre('exo 1/4');
    expect(app.texte()).toContain('Squat barre');
    expect(app.texte()).toContain('série 2 sur 3');
    await app.clic('terminer');
    await app.attendre('you win');
    await app.attendreSynchro();
    const log = (await serveur.lireJson()).logs.at(-1);
    expect(log?.entries.map((e) => e.exerciseId)).toStrictEqual([
      'squat-barre',
      'souleve-de-terre--barbell',
      'souleve-de-terre--barbell',
      'souleve-de-terre--barbell',
    ]);
  });
});
