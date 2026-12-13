/** @vitest-environment jsdom */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Muscle } from '../../src/types';
import { todayIso } from '../../src/format';
import { demarrerAppareil } from '../support/appareil';
import type { Appareil } from '../support/appareil';
import { etat, journal, serie } from '../support/fabrique';
import { demarrerServeur } from '../support/serveur';
import type { ServeurDeTest } from '../support/serveur';

/**
 * ConOps 22 — le volume de la semaine : les series efficaces de chaque muscle, sans couleur
 * sous 6, en jaune (maintien) a partir de 6, en vert (progression) a partir de 12. Deux
 * seances plus tot dans la semaine ont donne 10 series aux pectoraux (l'echauffement a RIR 4
 * ne compte pas) ; le briefing annonce les 3 que la seance A ajoutera, l'arene compte serie
 * apres serie et passe les pectoraux au vert a la douzieme, les resultats le confirment.
 */
describe('le volume de la semaine', () => {
  let serveur: ServeurDeTest;
  let app: Appareil;
  const tuile = (zone: string, muscle: string) =>
    app.racine.querySelector<HTMLElement>(`${zone} [data-muscle="${muscle}"]`);
  const compteur = async (muscle: Muscle) => (await app.lireMuscle(muscle)).compteur;

  beforeAll(async () => {
    const developpe = (id: string, startedAt: string) =>
      journal({
        id,
        date: todayIso(),
        startedAt,
        series: [
          serie('developpe-couche', 1, 30, 10, 4),
          ...[2, 3, 4, 5, 6].map((i) => serie('developpe-couche', i, 50, 10, 2)),
        ],
      });
    const depart = etat({
      logs: [
        developpe('log-matin', `${todayIso()}T00:01:00.000Z`),
        developpe('log-midi', `${todayIso()}T00:02:00.000Z`),
      ],
    });
    const couche = depart.exercises.find((exercise) => exercise.id === 'developpe-couche');
    Object.assign(couche ?? {}, {
      primary: ['pecs'],
      secondary: ['triceps', 'deltoide-anterieur'],
    });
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
    expect(app.texte()).toContain('progression 12–20');
    expect(app.racine.querySelectorAll('.week-volume [data-muscle]')).toHaveLength(16);
    expect(tuile('.week-volume', 'pecs')?.getAttribute('aria-label')).toBe(
      "Pectoraux, 10 séries efficaces cette semaine, 3 prévues aujourd'hui, en progression",
    );
    // Les secondaires recoivent une demi-serie par serie : 5 + 1,5 prevues.
    expect(tuile('.week-volume', 'triceps')?.getAttribute('aria-label')).toBe(
      "Triceps, 5 séries efficaces cette semaine, 1,5 prévues aujourd'hui, maintien, progression dès 12",
    );
    expect(tuile('.week-volume', 'dorsaux')?.getAttribute('aria-label')).toBe(
      'Dorsaux, 0 séries efficaces cette semaine, insuffisant pour progresser, maintien dès 6',
    );
  });

  it("l'arene compte chaque serie, et passe les pectoraux au vert a la douzieme", async () => {
    await app.clic('fight');
    await app.clicContenant('fight!');
    await app.attendre('impact');
    expect(await compteur('pecs')).toBe('10');
    expect(tuile('.muscle-progress', 'pecs')?.dataset.zone).toBe('maintain');
    for (let coup = 0; coup < 3; coup += 1) await app.valider(2); // Le squat
    expect(await compteur('quadriceps')).toBe('3');
    await app.valider(2);
    expect(await compteur('pecs')).toBe('11');
    expect(await compteur('triceps')).toBe('5,5');
    expect(tuile('.muscle-progress', 'pecs')?.dataset.zone).toBe('maintain');
    await app.valider(2);
    expect(await compteur('pecs')).toBe('12');
    expect(tuile('.muscle-progress', 'pecs')?.dataset.zone).toBe('growth');
  });

  it('les resultats montrent la semaine, seance comprise', async () => {
    await app.attendre('finish him');
    await app.valider(2);
    await app.attendre('you win');
    expect(tuile('.week-volume', 'pecs')?.getAttribute('aria-label')).toBe(
      'Pectoraux, 13 séries efficaces cette semaine, en progression',
    );
    expect(tuile('.week-volume', 'pecs')?.dataset.zone).toBe('growth');
    expect(tuile('.week-volume', 'quadriceps')?.dataset.zone).toBe('low');
  });
});
