/** @vitest-environment jsdom */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { isoDate } from '../../src/format';
import { demarrerAppareil } from '../support/appareil';
import type { Appareil } from '../support/appareil';
import { etat, journal, serie } from '../support/fabrique';
import { demarrerServeur } from '../support/serveur';
import type { ServeurDeTest } from '../support/serveur';

/** La date d'il y a `jours` jours, au format du journal. */
const ilYa = (jours: number) => {
  const d = new Date();
  d.setDate(d.getDate() - jours);
  return isoDate(d);
};

/**
 * ConOps 19 — les statistiques : sur les trente derniers jours par defaut, ce qui a
 * progresse, ce qui a recule, et ce dont on ne peut encore rien dire ; la periode se
 * choisit, et une periode a l'envers est refusee.
 */
describe('les statistiques', () => {
  let serveur: ServeurDeTest;
  let app: Appareil;

  beforeAll(async () => {
    const seance = (jours: number, series: Array<ReturnType<typeof serie>>) =>
      journal({ id: `log-${jours}`, date: ilYa(jours), series });
    const depart = etat({
      exercises: [
        { id: 'squat-barre', name: 'Squat barre' },
        { id: 'developpe-couche', name: 'Développé couché' },
        { id: 'traction', name: 'Traction' },
        { id: 'gainage', name: 'Gainage', tracking: 'duration' },
        { id: 'dips', name: 'Dips' },
      ],
      logs: [
        // Hors des trente jours : n'apparait qu'en elargissant la periode.
        seance(40, [serie('squat-barre', 1, 60, 8)]),
        seance(20, [
          serie('squat-barre', 1, 80, 8),
          serie('traction', 1, 20, 6),
          serie('dips', 1, 10, 8),
        ]),
        seance(10, [
          serie('squat-barre', 1, 90, 8),
          { ...serie('gainage', 1, null, null), seconds: 30 },
        ]),
        seance(5, [
          serie('squat-barre', 1, 100, 8),
          serie('developpe-couche', 1, 50, 10),
          { ...serie('gainage', 1, null, null), seconds: 90 },
          serie('dips', 1, 10, 9),
          serie('traction', 1, 10, 6),
          // Un abandon ne compte pas comme une valeur.
          serie('developpe-couche', 2, 70, 0),
        ]),
      ],
    });
    serveur = await demarrerServeur(depart);
    app = await demarrerAppareil(serveur, { localStorage: { 'dojo.user.v1': 'u-1' } });
    await app.attendre('choisis ton combat');
  });

  afterAll(async () => {
    await app.demonter();
    await serveur.fermer();
  });

  it('montre les trente derniers jours : progressions, puis reculs, puis le reste', async () => {
    await app.clic('statistiques');
    await app.attendre('Squat barre');
    expect(app.champ('début').value).toBe(ilYa(30));
    expect(app.champ('fin').value).toBe(ilYa(0));

    const t = app.texte();
    expect(t).toContain('80 → 100 kg');
    expect(t).toContain('+20 kg');
    expect(t).toContain('· 3 séances');
    // Le gainage se mesure en secondes, et la charge du developpe abandonne est ignoree.
    // Au-dela d'une minute, la duree se lit en minutes et secondes.
    expect(t).toContain('30 → 1:30 s');
    expect(t).toContain('+1:00 s');
    // A charge egale, rien ne bouge : c'est dit, pas tu.
    expect(t).toContain('10 → 10 kg');
    expect(t).toContain('pas de progression');
    expect(t).toContain('20 → 10 kg');
    expect(t).toContain('−10 kg');
    expect(t).toContain('50 → 50 kg');
    expect(t).toContain('pas assez de données');

    const ordre = ['Gainage', 'Squat barre', 'Traction', 'Développé couché', 'Dips'].map((nom) =>
      t.indexOf(nom),
    );
    expect(ordre).toStrictEqual(ordre.toSorted((a, b) => a - b));
  });

  it('elargit la periode a la demande', async () => {
    await app.saisirChamp('début', ilYa(45));
    await app.attendre('60 → 100 kg');
    expect(app.texte()).toContain('+40 kg');
    expect(app.texte()).toContain('· 4 séances');
  });

  it('refuse une periode a l’envers, et dit quand elle est vide', async () => {
    await app.saisirChamp('début', ilYa(1));
    await app.saisirChamp('fin', ilYa(2));
    await app.attendre('La date de début doit précéder la date de fin.');
    expect(app.texte()).not.toContain('Squat barre');

    await app.saisirChamp('fin', ilYa(1));
    await app.attendre('Aucun exercice enregistré sur cette période.');
  });

  it('ramene au dojo', async () => {
    await app.clic('← dojo');
    await app.attendre('choisis ton combat');
  });
});
