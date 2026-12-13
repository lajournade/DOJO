/** @vitest-environment jsdom */
import { act } from 'react';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { demarrerServeur } from '../support/serveur';
import type { ServeurDeTest } from '../support/serveur';
import { demarrerAppareil } from '../support/appareil';
import type { Appareil } from '../support/appareil';
import { etat, joueur } from '../support/fabrique';

/**
 * ConOps 8 — la bibliotheque de programmes : creer dans une famille, qui
 * pre-remplit les exercices, composer une seance, la choisir comme programme en
 * cours (la bibliotheque s'ouvre depuis le profil, et y ramene), dupliquer, supprimer.
 */
describe('la bibliotheque de programmes', () => {
  let serveur: ServeurDeTest;
  let app: Appareil;

  beforeAll(async () => {
    serveur = await demarrerServeur(
      etat({ programs: [], users: [joueur({ activeProgramId: null })] }),
    );
    app = await demarrerAppareil(serveur, { localStorage: { 'dojo.user.v1': 'u-1' } });
  });

  afterAll(async () => {
    await app.demonter();
    await serveur.fermer();
  });

  it('sans programme, le dojo renvoie au profil, qui ouvre la bibliotheque', async () => {
    await app.attendre('aucun programme');
    expect(app.texte()).toContain('choisissez un programme depuis votre profil');
    // L'accueil n'a plus d'acces direct a la bibliotheque.
    expect(
      [...app.racine.querySelectorAll('button')].some((b) => b.textContent?.trim() === 'programme'),
    ).toBe(false);
    await app.ouvrirProgrammes();
    await app.attendre('La bibliothèque est vide');
  });

  it('cree un programme, sans famille, et le decrit', async () => {
    await app.clic('+ créer un programme');
    await app.attendre('nom du programme');
    expect(app.champ('nom du programme').value).toBe('Nouveau programme');
    expect(app.champ('code').value).toBe('P1');
    // L'hypertrophie est la seule reference : plus de famille a choisir.
    expect(app.texte()).not.toContain('famille');
    expect(app.texte()).not.toContain('force');

    await app.saisirChamp('nom du programme', 'Push pull');
    await app.saisirChamp('code', 'pp');
    expect(app.champ('code').value).toBe('PP');
  });

  it("compose une seance : les exercices, leurs valeurs, l'ordre", async () => {
    await app.clic('+ ajouter une séance');
    await app.attendre('nom de la séance');
    expect(app.champ('nom de la séance').value).toBe('Séance A');
    const noms = () =>
      [...app.racine.querySelectorAll<HTMLElement>('[data-exercise-slot]')].map(
        (n) => n.dataset.exerciseSlot,
      );
    expect(noms()).toStrictEqual(['']);
    expect(app.champ('séries').value).toBe('3');
    expect(app.champ('rep max').value).toBe('12');

    await app.saisirChamp('nom de la séance', 'Poussée');
    // La ligne vide ouvre le catalogue ; une ligne neuve l'ouvre d'elle-meme.
    await app.clic('choisir l’exercice');
    await app.choisirExercice('Squat barre');
    await app.clic('+ ajouter un exercice');
    // Un inconnu se cree avec sa machine, et prend ses propres valeurs et un conseil.
    await app.creerExercice('Curl marteau', 'dumbbells');
    await app.clic('+ ajouter un exercice');
    await app.choisirExercice('dips');
    await app.attendre(() => noms().length === 3);
    expect(app.texte()).toContain('Dumbbells'); // La machine sous le nom
    await app.saisirChamp('séries', '4', 1);
    await app.saisirChamp('rep min', '6', 1);
    await app.saisirChamp('rir max', '3', 1);
    await app.saisir('textarea', 'coude fixe', 1);
    expect(noms()).toStrictEqual(['squat-barre', 'curl-marteau--dumbbells', 'dips']);

    // Les dips remontent d'un cran ; le premier rang, lui, ne bouge pas.
    await app.clicNieme('↑', 2);
    expect(noms()).toStrictEqual(['squat-barre', 'dips', 'curl-marteau--dumbbells']);
    await app.clicNieme('↑', 0);
    await app.clicNieme('↓', 2);
    expect(noms()).toStrictEqual(['squat-barre', 'dips', 'curl-marteau--dumbbells']);
    // Changer l'exercice d'une ligne : le catalogue le signale, puis un autre le remplace.
    await app.cliquer('[data-exercise-slot="dips"]');
    expect(app.racine.querySelector('[data-exercise-id][aria-current]')?.textContent).toContain(
      'Dips',
    );
    await app.choisirExercice('traction');
    await app.cliquer('[data-exercise-slot="traction"]');
    await app.choisirExercice('dips');

    await app.clic('enregistrer');
    await app.attendre('3 exercices');
    expect(app.texte()).toContain('Poussée');
    await app.attendreSynchro();
    const json = await serveur.lireJson();
    expect(json.exercises.map((e) => e.id)).toContain('curl-marteau--dumbbells');
    const [{ items }] = json.programs[0].sessions;
    expect(items.map((i) => i.exerciseId)).toStrictEqual([
      'squat-barre',
      'dips',
      'curl-marteau--dumbbells',
    ]);
    expect(items[2]).toMatchObject({ sets: 4, repMin: 6, targetRirMax: 3, notes: 'coude fixe' });
  });

  it("le choisit comme programme en cours : retour au profil, et le dojo l'affiche", async () => {
    await app.clic('choisir ce programme');
    await app.attendre('mensurations');
    expect(app.texte()).toContain('Push pull');
    await app.clic('← dojo');
    await app.attendre('choisis ton combat');
    expect(app.texte()).toContain('Push pull');
    expect(app.texte()).toContain('3 ex · 10 sér');
    await app.attendreSynchro();
    expect((await serveur.lireJson()).users[0].activeProgramId).toBe(
      (await serveur.lireJson()).programs[0].id,
    );
  });

  it('duplique un programme, supprime une seance, supprime un programme', async () => {
    await app.ouvrirProgrammes();
    await app.clic('PP');
    await app.attendre('nom du programme');
    await app.clic('dupliquer ce programme');
    await app.attendre(() => app.champ('nom du programme').value === 'Push pull (copie)');
    expect(app.champ('code').value).toBe('P1');

    await app.clic('A');
    await app.attendre('nom de la séance');
    await app.clic('supprimer la séance');
    await app.attendre(() => !app.texte().includes('3 exercices'));

    await app.clic('← programmes');
    await app.attendre('0 exercices');
    await app.appuyerLong('P1');
    await app.attendreAbsence('(copie)');
    await app.attendreSynchro();
    const json = await serveur.lireJson();
    expect(json.programs.map((p) => p.code)).toStrictEqual(['PP']);
    expect(app.texte()).toContain('appui long sur un programme pour le supprimer');
  });

  it("retirer un exercice de l'editeur, et une ligne sans nom ne s'enregistre pas", async () => {
    await app.clic('PP');
    await app.clic('A');
    await app.attendre('nom de la séance');
    await app.clicNieme('✕', 2);
    expect(app.racine.querySelectorAll('[data-exercise-slot]')).toHaveLength(2);
    // Une ligne neuve dont on referme le catalogue reste sans exercice.
    await app.clic('+ ajouter un exercice');
    await app.touche('input[aria-label="rechercher un exercice"]', 'Escape');
    expect(app.texte()).toContain('choisir l’exercice');
    await app.clic('enregistrer');
    await app.attendre('2 exercices');
    await app.attendreSynchro();
    expect(
      (await serveur.lireJson()).programs[0].sessions[0].items.map((i) => i.exerciseId),
    ).toStrictEqual(['squat-barre', 'dips']);
  });

  it("garde le brouillon d'une seance quand l'application revient au premier plan", async () => {
    await app.clic('A');
    await app.attendre('nom de la séance');
    await app.saisirChamp('nom de la séance', 'Poussée lourde');

    // Retour dans l'application : elle relit l'etat du serveur, qui recree tous les objets.
    const lectures = vi.spyOn(globalThis, 'fetch');
    /** Revient au premier plan et attend que l'etat relu soit applique. */
    const revenir = async () => {
      const depuis = lectures.mock.calls.length;
      await act(async () => {
        document.dispatchEvent(new Event('visibilitychange'));
      });
      await app.attendre(() =>
        lectures.mock.calls.slice(depuis).some(([url]) => url === '/api/state'),
      );
      const appel = lectures.mock.calls.findLastIndex(([url]) => url === '/api/state');
      await act(async () => {
        // La reponse est arrivee ; l'application la lit puis la pose dans l'etat.
        await lectures.mock.results[appel].value;
        await new Promise((ok) => {
          setTimeout(ok, 100);
        });
      });
    };
    await revenir();
    // La seance n'a pas change ailleurs : la saisie en cours survit.
    expect(app.champ('nom de la séance').value).toBe('Poussée lourde');

    // Un autre appareil l'enregistre entre-temps : dernier arrive gagnant, l'editeur suit.
    const json = await serveur.lireJson();
    const [programme] = json.programs;
    const ailleurs = {
      ...programme,
      sessions: programme.sessions.map((seance) => ({ ...seance, name: 'Renommée ailleurs' })),
    };
    await fetch('/api/ops', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify([
        { opId: 'autre-appareil', type: 'program.save', payload: { program: ailleurs } },
      ]),
    });
    await revenir();
    expect(app.champ('nom de la séance').value).toBe('Renommée ailleurs');
    lectures.mockRestore();
  });

  it('passe un exercice en duree, regle les fourchettes, et revient sans enregistrer', async () => {
    // L'editeur de la seance est encore ouvert : le premier exercice se mesure en secondes.
    await app.choisir('select', 'duration');
    expect(app.texte()).toContain('durée (secondes)');
    // Ses fourchettes de repetitions disparaissent : les premieres restantes sont celles du second.
    await app.saisirChamp('rep max', '15', 0);
    await app.saisirChamp('rir min', '1', 0);
    await app.clic('enregistrer');
    await app.attendre('2 exercices');
    await app.attendreSynchro();
    const json = await serveur.lireJson();
    const [{ items }] = json.programs[0].sessions;
    expect(json.exercises.find((e) => e.id === items[0].exerciseId)?.tracking).toBe('duration');
    expect(items[1]).toMatchObject({ repMax: 15, targetRirMin: 1 });

    // Rouvrir la seance et repartir sans enregistrer : rien ne change.
    await app.clicContenant('Renommée ailleurs');
    await app.attendre('nom de la séance');
    await app.saisirChamp('nom de la séance', 'Jamais enregistrée');
    await app.clicContenant('← ');
    await app.attendre('2 exercices');
    expect(app.texte()).not.toContain('Jamais enregistrée');
  });

  it('choisit un autre programme depuis la bibliotheque, et revient au profil', async () => {
    await app.clic('← programmes');
    await app.attendre('créer un programme');
    await app.clic('+ créer un programme');
    await app.attendre('nom du programme');
    await app.clic('← programmes');
    await app.attendre('choisir ce programme');
    await app.clic('choisir ce programme');
    await app.attendre('mensurations');
    expect(app.texte()).toContain('Nouveau programme');
    await app.cliquer('[aria-label^="changer de programme"]');
    await app.attendre('créer un programme');
    await app.attendreSynchro();
    const json = await serveur.lireJson();
    const created = json.programs.find((p) => p.name === 'Nouveau programme');
    expect(created).toBeDefined();
    expect(created).not.toHaveProperty('goal');
    expect(json.users[0].activeProgramId).toBe(created?.id);
    // La carte choisie porte maintenant « en cours » ; l'autre propose a son tour d'etre choisie.
    expect(app.texte().split('en cours')).toHaveLength(2);
  });
});
