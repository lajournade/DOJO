/** @vitest-environment jsdom */
import { currentSession } from '../../shared/journal.mjs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { demarrerServeur } from '../support/serveur';
import type { ServeurDeTest } from '../support/serveur';
import { demarrerAppareil } from '../support/appareil';
import type { Appareil } from '../support/appareil';
import { etat } from '../support/fabrique';

/**
 * ConOps 7 — deux exercices voisins s'enchainent en superset : un bouton entre les
 * deux lignes de l'editeur, la lettre se pose seule. L'arene alterne alors leurs
 * series au lieu de les jouer bloc par bloc.
 */
describe('le superset', () => {
  let serveur: ServeurDeTest;
  let app: Appareil;

  beforeAll(async () => {
    const state = etat();
    state.exercises.find((e) => e.id === 'developpe-couche')!.family = 'horizontal-push';
    serveur = await demarrerServeur(state);
    app = await demarrerAppareil(serveur, { localStorage: { 'dojo.user.v1': 'u-1' } });
    await app.attendre('choisis ton combat');
  });

  afterAll(async () => {
    await app.demonter();
    await serveur.fermer();
  });

  it("se lie et se delie dans l'editeur", async () => {
    await app.clic('programme');
    await app.attendre('créer un programme');
    await app.clic('P1');
    await app.attendre('nom du programme');
    await app.clic('A');
    await app.attendre('nom de la séance');

    await app.clic('⛓ enchaîner en superset');
    await app.attendre('⛓ superset A');

    await app.clic('⛓ superset A');
    await app.attendre('⛓ enchaîner en superset');

    await app.clic('⛓ enchaîner en superset');
    await app.attendre('⛓ superset A');
    await app.clic('enregistrer');
    await app.attendre('nom du programme');
    await app.attendreSynchro();
    const [{ items }] = (await serveur.lireJson()).programs[0].sessions;
    expect(items.map((i) => i.supersetGroup)).toStrictEqual(['A', 'A']);
  });

  it("s'annonce au briefing et alterne les series dans l'arene", async () => {
    await app.clic('← programmes');
    await app.clic('← dojo');
    await app.attendre('choisis ton combat');
    await app.clic('A');
    await app.attendre('fight');
    expect(app.texte()).toContain('superset A');
    await app.clic('fight');
    await app.clicContenant('fight!');
    await app.attendre('impact');
    expect(app.texte()).toContain('superset A');
    expect(app.texte()).toContain('puis Développé couché');
    expect(app.racine.querySelector('[data-family="quads"][aria-current]')).not.toBeNull();

    await app.clicBouton('impact');
    await app.attendre('exo 2/2');
    expect(app.texte()).toContain('série 1 sur 3');
    expect(app.texte()).toContain('puis Squat barre');
    expect(
      app.racine.querySelector('[data-family="horizontal-push"][aria-current]'),
    ).not.toBeNull();
    expect(
      app.racine.querySelector('[data-family="quads"] [data-status="pending"]'),
    ).not.toBeNull();

    await app.clicBouton('impact');
    await app.attendre('exo 1/2'); // La ronde suivante repart du premier de la paire
    expect(app.texte()).toContain('série 2 sur 3');
  });

  it('« + serie » ajoute une serie a toute la paire, « annuler la derniere » revient sur le partenaire', async () => {
    await app.clic('+ série');
    await app.attendre('série 2 sur 4');
    await app.attendreSynchro();
    expect(currentSession(await serveur.lireJson(), 'u-1')!.plan.map((s) => s.sets)).toStrictEqual([
      4, 4,
    ]);

    await app.clic('annuler la dernière');
    await app.attendre('exo 2/2');
    expect(app.texte()).toContain('série 1 sur 4');
    await app.attendreSynchro();
    expect(currentSession(await serveur.lireJson(), 'u-1')!.entries).toHaveLength(1);
  });

  it("la derniere serie de la seance n'est pas forcement celle du dernier exercice", async () => {
    // Quatre rondes : A1 A2 A1 A2 A1 A2 A1 A2. Il reste 7 series, la derniere sur le developpe.
    for (let i = 0; i < 6; i += 1) {
      await app.clicBouton('impact');
    }
    await app.attendre('finish him');
    expect(app.texte()).toContain('Développé couché');
    expect(app.racine.querySelector('[data-family="quads"] [data-status="done"]')).not.toBeNull();
    await app.clicBouton('finish him');
    await app.attendre('you win');
  });
});
