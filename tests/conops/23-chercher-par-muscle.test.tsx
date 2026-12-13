/** @vitest-environment jsdom */
import { currentSession } from '../../shared/journal.mjs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { demarrerServeur } from '../support/serveur';
import type { ServeurDeTest } from '../support/serveur';
import { demarrerAppareil } from '../support/appareil';
import type { Appareil } from '../support/appareil';
import { etat, programme } from '../support/fabrique';

/**
 * ConOps 23 — chercher un exercice par muscle, en pleine seance. La barre des muscles range
 * les seize muscles par famille ; toucher un muscle ouvre le catalogue sur les exercices qui le
 * travaillent, en principal d'abord, puis en secondaire. Toucher l'un d'eux l'ajoute a la
 * seance et l'arene y va. L'en-tete d'une famille cherche sur tous ses muscles ; un muscle
 * qu'aucun exercice ne travaille se cree, et le nouvel exercice le travaille.
 */
describe('chercher un exercice par muscle', () => {
  let serveur: ServeurDeTest;
  let app: Appareil;
  const sections = () =>
    Array.from(app.racine.querySelectorAll('main ul[aria-label]'), (liste) => [
      liste.getAttribute('aria-label'),
      Array.from(
        liste.querySelectorAll<HTMLElement>('[data-exercise-id]'),
        (ligne) => ligne.dataset.exerciseId,
      ),
    ]);

  beforeAll(async () => {
    const depart = etat({ programs: [programme()] });
    const muscles: Record<string, object> = {
      'squat-barre': { primary: ['quadriceps', 'fessiers'], secondary: ['adducteurs'] },
      'developpe-couche': { primary: ['pecs'], secondary: ['triceps', 'deltoide-anterieur'] },
      dips: { primary: ['pecs', 'triceps'], secondary: ['deltoide-anterieur'] },
      traction: { primary: ['dorsaux'], secondary: ['biceps', 'trapezes'] },
      'presse-a-cuisses': { primary: ['quadriceps'], secondary: ['fessiers'] },
    };
    for (const exercise of depart.exercises) Object.assign(exercise, muscles[exercise.id]);
    serveur = await demarrerServeur(depart);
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

  it('range la barre par famille, et un muscle ouvre ses exercices : principal, puis secondaire', async () => {
    const familles = Array.from(
      app.racine.querySelectorAll<HTMLElement>('.muscle-progress [data-family]'),
      (famille) => famille.dataset.family,
    );
    expect(familles).toStrictEqual(['pecs', 'dos', 'epaules', 'tronc', 'bras', 'jambes']);
    // Une famille s'ouvre sur ses muscles : les bras, trois.
    await app.cliquer('.muscle-progress [data-family="bras"] button');
    expect(
      Array.from(
        app.racine.querySelectorAll<HTMLElement>('dialog [data-muscle]'),
        (ligne) => ligne.dataset.muscle,
      ),
    ).toStrictEqual(['biceps', 'triceps', 'avant-bras']);
    expect(app.racine.querySelector('dialog')?.getAttribute('aria-label')).toBe('Bras');
    // Le fond le referme sans rien choisir.
    await app.cliquer('[aria-label="fermer les muscles"]');
    expect(app.racine.querySelector('dialog')).toBeNull();

    await app.toucherMuscle('triceps');
    await app.attendre('travaille : Triceps');
    expect(app.texte()).toContain('AJOUTER');
    // Les dips le travaillent en principal, le developpe couche en secondaire ; rien d'autre.
    expect(sections()).toStrictEqual([
      ['en principal', ['dips']],
      ['en secondaire', ['developpe-couche']],
    ]);
  });

  it("toucher un exercice l'ajoute a la seance, et l'arene y va", async () => {
    await app.cliquer('[data-exercise-id="dips"]');
    await app.attendre('exo 3/3');
    expect(app.texte()).toContain('Dips');
    expect(app.racine.querySelector('input[aria-label="rechercher un exercice"]')).toBeNull();
    // Les dips en cours : les familles de leurs deux principaux, pectoraux et triceps.
    expect(
      Array.from(
        app.racine.querySelectorAll<HTMLElement>('.muscle-progress [aria-current]'),
        (tuile) => tuile.dataset.family,
      ),
    ).toStrictEqual(['pecs', 'bras']);
    expect((await app.lireMuscle('triceps')).actif).toBe(true);
    expect((await app.lireMuscle('biceps')).actif).toBe(false);
    await app.attendreSynchro();
    const json = await serveur.lireJson();
    expect(currentSession(json, 'u-1')!.plan.map((step) => step.exerciseId)).toStrictEqual([
      'squat-barre',
      'developpe-couche',
      'dips',
    ]);
    // Le programme n'en sait rien.
    expect(json.programs[0].sessions[0].items).toHaveLength(2);
  });

  it("une famille cherche sur tous ses muscles, et le filtre se retire d'une touche", async () => {
    await app.cliquer('.muscle-progress [data-family="jambes"] button');
    await app.clic('toute la famille →');
    await app.attendre('travaille : Jambes');
    expect(sections()).toStrictEqual([['en principal', ['presse-a-cuisses', 'squat-barre']]]);
    await app.cliquer('[aria-label="retirer le filtre par muscle"]');
    expect(app.texte()).not.toContain('travaille :');
    expect(sections()).toStrictEqual([
      [
        'exercices',
        ['developpe-couche', 'dips', 'presse-a-cuisses', 'rowing-barre', 'squat-barre', 'traction'],
      ],
    ]);
    await app.clic('← retour');
    await app.attendre('exo 3/3');
  });

  it("un muscle sans exercice : le nom tape se cree, et l'exercice le travaille", async () => {
    await app.toucherMuscle('mollets');
    await app.attendre('Aucun exercice ne travaille : mollets');
    await app.creerExercice('Mollets debout', 'calf-raise');
    await app.attendre('exo 4/4');
    expect((await app.lireMuscle('mollets')).actif).toBe(true);
    await app.attendreSynchro();
    const json = await serveur.lireJson();
    expect(json.exercises.find((e) => e.id === 'mollets-debout--calf-raise')).toStrictEqual({
      id: 'mollets-debout--calf-raise',
      name: 'Mollets debout',
      machineId: 'calf-raise',
      primary: ['mollets'],
    });
  });
});
