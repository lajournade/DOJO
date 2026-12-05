/** @vitest-environment jsdom */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { todayIso } from '../../src/format';
import { demarrerAppareil } from '../support/appareil';
import type { Appareil } from '../support/appareil';
import { etat, journal, serie } from '../support/fabrique';
import { demarrerServeur } from '../support/serveur';
import type { ServeurDeTest } from '../support/serveur';

/**
 * ConOps 22 — le volume de la semaine : les series efficaces de chaque muscle, face a la
 * cible de 10 a 20. Deux seances plus tot dans la semaine ont donne 8 series aux pectoraux
 * (l'echauffement a RIR 4 ne compte pas) ; le briefing de la seance A annonce les 3 qu'elle
 * ajoutera, et les resultats montrent les pectoraux entres dans la cible.
 */
describe('le volume de la semaine', () => {
  let serveur: ServeurDeTest;
  let app: Appareil;
  const tuile = (muscle: string) =>
    app.racine.querySelector<HTMLElement>(`.week-volume [data-muscle="${muscle}"]`);

  beforeAll(async () => {
    const developpe = (id: string, startedAt: string) =>
      journal({
        id,
        date: todayIso(),
        startedAt,
        series: [
          serie('developpe-couche', 1, 30, 10, 4),
          ...[2, 3, 4, 5].map((i) => serie('developpe-couche', i, 50, 10, 2)),
        ],
      });
    const depart = etat({
      logs: [
        developpe('log-matin', `${todayIso()}T00:01:00.000Z`),
        developpe('log-midi', `${todayIso()}T00:02:00.000Z`),
      ],
    });
    const couche = depart.exercises.find((exercise) => exercise.id === 'developpe-couche');
    Object.assign(couche ?? {}, { muscle: 'pecs', secondary: ['triceps', 'epaules'] });
    serveur = await demarrerServeur(depart);
    app = await demarrerAppareil(serveur, { localStorage: { 'dojo.user.v1': 'u-1' } });
    await app.attendre('choisis ton combat');
  });

  afterAll(async () => {
    await app.demonter();
    await serveur.fermer();
  });

  it("le briefing montre l'acquis de la semaine et ce que la seance ajoutera", async () => {
    await app.clic('A');
    await app.attendre('fight');
    expect(app.texte()).toContain('cible 10–20');
    expect(app.racine.querySelectorAll('.week-volume [data-muscle]')).toHaveLength(8);
    expect(tuile('pecs')?.getAttribute('aria-label')).toBe(
      "Pectoraux, 8 séries efficaces cette semaine, 3 prévues aujourd'hui, dans la cible 10 à 20",
    );
    // Les secondaires recoivent une demi-serie par serie : 4 + 1,5 prevues.
    expect(tuile('triceps')?.getAttribute('aria-label')).toBe(
      "Triceps, 4 séries efficaces cette semaine, 1,5 prévues aujourd'hui, en construction, cible 10 à 20",
    );
    expect(tuile('quadriceps')?.dataset.zone).toBe('build');
    expect(tuile('dos')?.getAttribute('aria-label')).toBe(
      'Dos, 0 séries efficaces cette semaine, en construction, cible 10 à 20',
    );
  });

  it('les resultats montrent la semaine, seance comprise', async () => {
    await app.clic('fight');
    await app.clicContenant('fight!');
    await app.attendre('impact');
    for (let coup = 0; coup < 5; coup += 1) await app.valider(2);
    await app.attendre('finish him');
    await app.valider(2);
    await app.attendre('you win');
    expect(tuile('pecs')?.getAttribute('aria-label')).toBe(
      'Pectoraux, 11 séries efficaces cette semaine, dans la cible 10 à 20',
    );
    expect(tuile('pecs')?.dataset.zone).toBe('target');
    expect(tuile('quadriceps')?.getAttribute('aria-label')).toBe(
      'Quadriceps, 3 séries efficaces cette semaine, en construction, cible 10 à 20',
    );
  });
});
