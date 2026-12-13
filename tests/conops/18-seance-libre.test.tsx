/** @vitest-environment jsdom */
import type { Muscle } from '../../src/types';
import { currentSession } from '../../shared/journal.mjs';
import { afterEach, describe, expect, it } from 'vitest';
import { act } from 'react';
import { demarrerServeur } from '../support/serveur';
import type { ServeurDeTest } from '../support/serveur';
import { demarrerAppareil } from '../support/appareil';
import type { Appareil } from '../support/appareil';
import { etat, joueur, journal, serie } from '../support/fabrique';
import { daysAgoIso, todayIso } from '../../src/format';

let serveur: ServeurDeTest;
let app: Appareil;
describe('ConOps 18 — la séance libre', () => {
  afterEach(async () => {
    await app?.demonter();
    await serveur?.fermer();
  });

  async function boot(withGainage = false) {
    const state = etat({
      programs: [],
      users: [joueur({ activeProgramId: null }), joueur({ id: 'u-2', name: 'Lisa', palette: 1 })],
      logs: [
        journal({
          date: '2026-09-10',
          series: [serie('dips', 1, 10, 8), serie('dips', 2, 20, 12, 3)],
        }),
      ],
    });
    if (withGainage) state.exercises.push({ id: 'gainage', name: 'Gainage', tracking: 'duration' });
    serveur = await demarrerServeur(state);
    app = await demarrerAppareil(serveur, { localStorage: { 'dojo.user.v1': 'u-1' } });
    await app.attendre('Séance libre');
    await app.clic('Séance libre');
  }
  /**
   * Ajoute un exercice par le catalogue : `first`, il est deja ouvert (une seance libre vide
   * l'ouvre d'elle-meme) ; `machineId`, l'exercice se cree sur cette machine.
   */
  async function add(name: string, first = false, timed = false, machineId?: string) {
    if (!first) await app.clic('Ajouter un exercice');
    await (machineId ? app.creerExercice(name, machineId) : app.choisirExercice(name));
    if (timed) {
      const increase = app.racine.querySelector('button[aria-label="augmenter"]')!;
      await act(async () => {
        increase.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        increase.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
      });
    }
    await app.attendre('valider la série');
  }

  describe('séance libre', () => {
    it('reste ouverte, reprend les valeurs, revient sur les exercices et exporte le journal', async () => {
      await boot();
      await app.recharger();
      await app.attendre('Ajoutez votre premier exercice');
      // La barre des muscles est bord a bord, comme dans l'arene : dans la marge, ses
      // libelles se touchaient.
      expect(app.racine.querySelector('.muscle-progress')?.closest('.pad-x')).toBeNull();
      await add('Dips', true);
      // La jauge valide aussi en libre, sans crochet : rien n'est prescrit.
      expect(app.racine.querySelector('.rir-gauge')).not.toBeNull();
      expect(app.racine.querySelector('[data-target-bracket]')).toBeNull();
      expect(app.texte()).not.toContain('cible');
      await app.valider(3);
      await app.attendre('série 2');
      await app.valider(2);
      await add('Curl libre', false, false, 'dumbbells');
      await app.valider(2);
      await app.clic('annuler la dernière');
      await app.valider(1);
      await app.clic('exos →');
      await app.clic('Dips');
      await app.attendre('série 3');
      await app.valider(0);
      await add('Dips'); // Reprend, sans doublon
      await app.attendre('série 4');
      await app.attendreSynchro();
      const live = currentSession(await serveur.lireJson(), 'u-1')!;
      expect(live.plan.map((s) => s.sets)).toStrictEqual([3, 1]);
      expect(live.entries.map((s) => [s.weight, s.reps, s.rir])).toStrictEqual([
        [20, 12, 3],
        [20, 12, 2],
        [0, 8, 1],
        [20, 12, 0],
      ]);
      await app.cliquer('[aria-label="changer de joueur"]');
      await app.attendre('choisis ton combat');
      await app.clic('Séance libre');
      await add('Dips', true);
      await app.valider();
      await app.attendreSynchro();
      expect(currentSession(await serveur.lireJson(), 'u-2')!.entries[0]).toMatchObject({
        weight: 0,
        reps: 8,
      });
      await app.clic('terminer');
      await app.clic('continue');
      await app.cliquer('[aria-label="changer de joueur"]');
      await app.recharger();
      await app.attendre('série 4');
      await app.clic('terminer');
      await app.attendre('you win');
      expect(app.texte()).not.toContain('% de volume');
      await app.attendreSynchro();
      const json = await serveur.lireJson();
      expect(json.logs.at(-1)).toMatchObject({
        mode: 'free',
        programCode: 'LIBRE',
        sessionId: null,
      });
      expect(json.users[0].activeProgramId).toBeNull();
      expect(json.programs).toStrictEqual([]);
      expect(json.logs.filter((l) => !l.endedAt)).toStrictEqual([]);
      expect(await (await fetch('/api/export.csv')).text()).toContain('LIBRE');
    });

    it('ferme une séance vide sans afficher un ancien résultat', async () => {
      await boot();
      await app.clic('terminer');
      await app.attendre('choisis ton combat');
      await app.attendreSynchro();
      expect((await serveur.lireJson()).logs).toHaveLength(1);
      expect((await serveur.lireJson()).logs.filter((l) => !l.endedAt)).toStrictEqual([]);
    });

    it('poursuit l’exercice libre a chaque RIR, et passe au suivant en l’ajoutant', async () => {
      await boot();
      await add('Dips', true);
      await app.valider(2);
      // Le RIR se dit a chaque serie : il ne clot plus l'exercice.
      await app.attendre('série 2');
      expect(app.texte()).not.toContain('Choisissez ou ajoutez un exercice pour continuer.');
      await add('Curl libre', false, false, 'dumbbells');
      expect(app.texte()).toContain('Curl libre');
      expect(app.texte()).toContain('valider la série');
      await app.attendreSynchro();
      const live = currentSession(await serveur.lireJson(), 'u-1')!;
      expect(live.cursor).toStrictEqual({ planIndex: 1, setIndex: 1 });
      expect(live.entries[0]).toMatchObject({ exerciseName: 'Dips', rir: 2 });
    });

    it('revient à un exercice déjà joué, ou annule sa dernière série', async () => {
      await boot();
      // Une seance vide ouvre le catalogue ; une recherche refermee ne laisse rien derriere elle.
      const recherche = 'input[aria-label="rechercher un exercice"]';
      await app.saisir(recherche, 'Tractions');
      await app.touche(recherche, 'Escape');
      expect(app.racine.querySelector(recherche)).toBeNull();
      expect(app.texte()).toContain('Ajoutez votre premier exercice');
      await app.clic('+ exercice');
      expect(app.racine.querySelector<HTMLInputElement>(recherche)?.value).toBe('');
      await add('Dips', true);
      await app.valider(2);
      await add('Curl libre', false, false, 'dumbbells');
      await app.valider(2);
      // L'exercice joue reste sur la carte : un appui y ramene, a la serie suivante.
      await app.clic('exos →');
      await app.clic('Dips');
      await app.attendre('série 2');
      expect(app.texte()).toContain('Dips');
      // Annuler retire la derniere serie jouee, et ramene sur son exercice.
      await app.clic('annuler la dernière');
      await app.attendre('Curl libre');
      await app.attendreSynchro();
      expect(currentSession(await serveur.lireJson(), 'u-1')!.entries).toHaveLength(1);
    });

    it('enchaîne les séries d’un exercice chronométré en séance libre', async () => {
      await boot(true);
      const familles = () => [
        ...app.racine.querySelectorAll<HTMLElement>('.muscle-progress [data-family]'),
      ];
      const worked = () => familles().filter((famille) => famille.querySelector('[data-status]'));
      const abdos = () => app.racine.querySelector('[data-family="tronc"]');
      // Toutes les familles sont affichees des le depart, meme sans exercice.
      expect(familles()).toHaveLength(6);
      expect(worked()).toHaveLength(0);
      await add('Gainage', true, true);
      expect(familles()).toHaveLength(6);
      expect(worked()).toHaveLength(1);
      expect(abdos()?.querySelector('[data-status="active"]')).not.toBeNull();
      await app.clic('valider la série');
      await app.attendre('série 2');
      expect(app.texte()).toContain('Gainage');
      expect(app.texte()).toContain('valider la série');
      await app.attendreSynchro();
      const live = currentSession(await serveur.lireJson(), 'u-1')!;
      expect(live.cursor).toStrictEqual({ planIndex: 0, setIndex: 2 });
      expect(live.entries[0]).toMatchObject({ exerciseName: 'Gainage', weight: null, rir: null });
      expect(live.entries[0].seconds).toBeGreaterThan(0);
      expect(abdos()?.querySelector('[data-status="done"]')).not.toBeNull();
      await app.clic('annuler la dernière');
      expect(abdos()?.querySelector('[data-status="active"]')).not.toBeNull();
      await app.appuyer('augmenter');
      await app.clic('valider la série');
      await add('Squat barre');
      expect(worked().map((famille) => famille.dataset.family)).toStrictEqual(['tronc', 'jambes']);
      await app.valider(2);
      await app.attendre('série 2');
      expect(familles()).toHaveLength(6);
      // Le squat travaille deux muscles des jambes : un seul segment sous la famille.
      expect(app.racine.querySelectorAll('[data-family="jambes"] [data-status]')).toHaveLength(1);
      expect(
        app.racine.querySelector<HTMLElement>('.muscle-progress [aria-current]')?.dataset.family,
      ).toBe('jambes');
      // Dans le panneau des jambes, ses deux principaux sont actifs.
      expect((await app.lireMuscle('quadriceps')).actif).toBe(true);
      expect((await app.lireMuscle('fessiers')).actif).toBe(true);
      expect((await app.lireMuscle('ischios')).actif).toBe(false);
    });

    it('compte les séries efficaces de la semaine, qui montent à chaque série jusqu’au jaune', async () => {
      const squat = (i: number) => serie('squat-barre', i, 80, 10, 2);
      serveur = await demarrerServeur(
        etat({
          programs: [],
          users: [joueur({ activeProgramId: null })],
          logs: [
            // Plus tot aujourd'hui : cinq series de squat comptent, la traction abandonnee non.
            journal({
              date: todayIso(),
              series: [...[1, 2, 3, 4, 5].map((i) => squat(i)), serie('traction', 1, 0, 0)],
            }),
            // La semaine d'avant ne compte pas.
            journal({ date: daysAgoIso(8), series: [serie('traction', 1, 0, 6, 2)] }),
          ],
        }),
      );
      app = await demarrerAppareil(serveur, { localStorage: { 'dojo.user.v1': 'u-1' } });
      await app.attendre('Séance libre');
      await app.clic('Séance libre');
      await app.attendre('Ajoutez votre premier exercice');
      // Dans la barre, un point par muscle a la couleur de son palier.
      const point = (muscle: string) =>
        app.racine.querySelector<HTMLElement>(`.muscle-progress [data-muscle="${muscle}"]`)!;
      const compteur = async (muscle: Muscle) => (await app.lireMuscle(muscle)).compteur;

      // Le catalogue ouvert d'office se referme : la barre est a portee.
      await app.clic('← retour');
      // Cinq series : pas encore assez pour maintenir, le muscle reste sans couleur.
      expect(await compteur('quadriceps')).toBe('5');
      expect(point('quadriceps').dataset.zone).toBe('low');
      // Le squat travaille autant les fessiers, et les adducteurs pour une demie par serie.
      expect(await compteur('fessiers')).toBe('5');
      expect(await compteur('adducteurs')).toBe('2,5');
      expect(await compteur('ischios')).toBe('0');
      expect(await compteur('dorsaux')).toBe('0');

      // Les jambes, puis les quadriceps : le catalogue s'ouvre sur leurs exercices, et le
      // squat y est en principal.
      await app.toucherMuscle('quadriceps');
      await app.attendre('travaille : Quadriceps');
      await app.cliquer('[data-exercise-id="squat-barre"]');
      await app.attendre('valider la série');
      // Le squat en cours : le muscle se signale, sans changer de couleur.
      expect(await app.lireMuscle('quadriceps')).toStrictEqual({
        compteur: '5',
        zone: 'low',
        actif: true,
      });
      // Un echauffement a RIR 4 et plus ne compte pas.
      await app.valider(4);
      await app.attendre('série 2');
      expect(await compteur('quadriceps')).toBe('5');
      // La sixieme serie efficace : le muscle passe au jaune, le maintien.
      await app.valider(2);
      await app.attendre('série 3');
      expect(await compteur('quadriceps')).toBe('6');
      expect(point('quadriceps').dataset.zone).toBe('maintain');
      expect(
        app.racine.querySelector('[data-family="jambes"] button')?.getAttribute('aria-label'),
      ).toContain('Quadriceps 6 séries efficaces, maintien, progression dès 12');
    });

    it('reprend une séance existante et synchronise les séries hors ligne sans doublon', async () => {
      await boot();
      await app.clic('← accueil');
      await app.clic('Séance libre');
      await add('Dips', true);
      await app.attendreSynchro();
      const { id } = currentSession(await serveur.lireJson(), 'u-1')!;
      await serveur.arreter();
      await app.valider();
      await app.valider();
      await app.attendre('hors ligne 2');
      const queue = localStorage.getItem('dojo.queue.v1')!;
      await serveur.redemarrer();
      await act(async () => {
        window.dispatchEvent(new Event('online'));
      });
      await app.attendreSynchro();
      await fetch('/api/ops', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: queue,
      });
      const json = await serveur.lireJson();
      expect(currentSession(json, 'u-1')).toMatchObject({
        id,
        cursor: { planIndex: 0, setIndex: 3 },
      });
      expect(currentSession(json, 'u-1')!.entries).toHaveLength(2);
      expect(currentSession(json, 'u-1')!.plan[0].sets).toBe(2);
      expect(currentSession(json, 'u-2')).toBeUndefined();
    });
  });
});
