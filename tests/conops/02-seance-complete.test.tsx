/** @vitest-environment jsdom */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { demarrerServeur } from '../support/serveur';
import type { ServeurDeTest } from '../support/serveur';
import { demarrerAppareil } from '../support/appareil';
import type { Appareil } from '../support/appareil';
import { etat, historiqueMontee } from '../support/fabrique';

/**
 * ConOps 2 — une seance de bout en bout : la tuile, le briefing, l'intro, chaque
 * serie validee d'un appui, le RIR sur la derniere, l'ecran de resultats, et le
 * journal qui atterrit dans `sport.json` cote serveur.
 */
describe('une seance complete', () => {
  let serveur: ServeurDeTest;
  let app: Appareil;

  beforeAll(async () => {
    serveur = await demarrerServeur(etat({ logs: historiqueMontee() }));
    app = await demarrerAppareil(serveur, { localStorage: { 'dojo.user.v1': 'u-1' } });
  });

  afterAll(async () => {
    await app.demonter();
    await serveur.fermer();
  });

  it('annonce le combat au briefing sans engager de seance', async () => {
    await app.attendre('choisis ton combat');
    expect(app.texte()).toMatch(/il y a \d+ (?:j|sem\.|mois)/u);
    await app.clic('A');
    await app.attendre('fight');
    const t = app.texte();
    expect(t).toContain('vs');
    expect(t).toContain('Séance A');
    expect(t).toContain('séries');
    expect(t).toContain('montées'); // Le squat monte en charge, le developpe en reps
    expect(t).toContain('+2,5 kg');
    expect(t).toContain('+1 rep');
    expect(t).toContain('60 à 102,5 kg'); // La rampe, et la serie de travail montee
    expect(t).toContain('min'); // Duree mesuree sur la seance precedente (50 min)
    expect(t).toContain('50');

    await app.clic('← retour');
    await app.attendre('choisis ton combat');
    expect((await serveur.lireJson()).logs.filter((l) => !l.endedAt)).toStrictEqual([]);
  });

  it("entre dans l'arene et valide chaque serie", async () => {
    await app.clic('A');
    await app.attendre('fight');
    await app.clic('fight');
    await app.attendre('fight!');
    await app.clicContenant('fight!');
    await app.attendre('impact');

    expect(app.texte()).toContain('Squat barre');
    expect(app.texte()).toContain('série 1 sur 3');
    // La fourchette prescrite tient dans l'intitule du compteur, sans etiquette a part.
    expect(app.texte()).toContain('répétitions (8–12)');
    expect(app.texte()).not.toContain('8–12 reps');
    expect(app.texte()).not.toContain('cible 8–12');
    expect(app.texte()).toContain('record 100 kg');
    expect(app.texte()).toContain('60'); // La charge de la premiere serie, l'echauffement
    // Le chrono de la seance tourne des l'entree dans l'arene.
    expect(app.texte()).toContain('temps');
    expect(app.texte()).toMatch(/\d{2}:\d{2}/u);

    // Toutes les touches de l'arene sont sous les compteurs, aucune entre le titre et eux.
    const boutons = [...app.racine.querySelectorAll('button')].map((b) => b.textContent);
    const compteurs = boutons.indexOf('+');
    expect(compteurs).toBeGreaterThan(0);
    expect(boutons.indexOf('historique ↗')).toBeGreaterThan(compteurs);
    expect(boutons.indexOf('+ série')).toBeGreaterThan(compteurs);
    expect(boutons.indexOf('terminer')).toBeGreaterThan(compteurs);

    // En pleine serie, l'historique de l'exercice s'ouvre par-dessus l'arene, et la referme
    // telle qu'elle etait.
    await app.clic('historique ↗');
    await app.attendre('Pas encore assez de séances');
    expect(app.texte()).toContain('8×60kg  ·  8×80kg  ·  12×100kg (rir 2)');
    await app.clic('← retour');
    await app.attendreAbsence('Pas encore assez de séances');
    expect(app.texte()).toContain('série 1 sur 3');

    // Chaque serie se valide par la jauge : le crochet `cible` couvre le RIR 2 du programme,
    // et les series d'echauffement se disent « 4 et plus ».
    const cible = app.racine.querySelectorAll<HTMLElement>('.rir-gauge [data-target]');
    expect([...cible].map((segment) => segment.dataset.rir)).toStrictEqual(['2']);
    expect(app.racine.querySelector('[data-target-bracket]')?.textContent).toBe('cible');
    expect(app.texte()).not.toContain('rir 2');
    await app.valider(4);
    await app.attendre('série 2 sur 3');

    await app.valider(4);
    await app.attendre('série 3 sur 3');
    expect(app.texte()).toContain('102,5'); // La montee proposee sur la serie de travail
    await app.valider(2);

    await app.attendre('Développé couché');
    expect(app.texte()).toContain('exo 2/2');
    expect(app.texte()).toContain('série 1 sur 3');
    await app.valider(3);
    await app.valider(3);
    await app.attendre('finish him');
    await app.valider(3);
    await app.attendre('you win');
  });

  it('affiche le bilan puis ramene au dojo', async () => {
    const t = app.texte();
    expect(t).toContain('tonnage');
    expect(t).toContain('rang');
    expect(t).toContain('nouveaux records');
    expect(t).toContain('Squat barre · 102.5 kg');
    await app.clic('continue');
    await app.attendre('choisis ton combat');
    expect(app.texte()).toContain("aujourd'hui");
    expect(app.texte()).not.toContain('continue ?');
  });

  it('a tout ecrit dans sport.json', async () => {
    await app.attendreSynchro();
    const json = await serveur.lireJson();
    expect(json.logs.filter((l) => !l.endedAt)).toStrictEqual([]);
    expect(json.logs).toHaveLength(2);
    const [, log] = json.logs;
    expect(log).toMatchObject({ userId: 'u-1', programCode: 'P1-A', sessionId: 'ses-a' });
    expect(log.endedAt).not.toBeNull();
    expect(
      log.entries.map((e) => [e.exerciseId, e.setIndex, e.weight, e.reps, e.rir]),
    ).toStrictEqual([
      ['squat-barre', 1, 60, 8, 4],
      ['squat-barre', 2, 80, 8, 4],
      ['squat-barre', 3, 102.5, 8, 2],
      ['developpe-couche', 1, 50, 11, 3], // La rep de plus vaut pour toutes les series au poids de travail
      ['developpe-couche', 2, 50, 11, 3],
      ['developpe-couche', 3, 50, 11, 3],
    ]);
    // Le plan et le curseur restent dans le même journal après clôture.
    expect(log?.plan).toHaveLength(2);
    expect(log?.cursor).toStrictEqual({ planIndex: 2, setIndex: 1 });
    expect(localStorage.getItem('dojo.queue.v1')).toBe('[]');
  });
});

describe("le conseil d'execution", () => {
  let serveur: ServeurDeTest;
  let app: Appareil;

  beforeAll(async () => {
    const depart = etat();
    depart.programs[0].sessions[0].items[0].notes = 'dos droit, talons au sol';
    serveur = await demarrerServeur(depart);
    app = await demarrerAppareil(serveur, { localStorage: { 'dojo.user.v1': 'u-1' } });
  });

  afterAll(async () => {
    await app.demonter();
    await serveur.fermer();
  });

  it("s'affiche a la demande pendant la serie, puis se masque", async () => {
    await app.attendre('choisis ton combat');
    await app.clic('A');
    await app.clic('fight');
    await app.clicContenant('fight!');
    await app.attendre('impact');
    expect(app.texte()).not.toContain('dos droit');
    await app.clic('conseil');
    await app.attendre('dos droit, talons au sol');
    // Il s'ouvre sous sa touche, avant celles de la seance : pas sous `terminer`, hors champ.
    const ecran = app.texte();
    expect(ecran.indexOf('dos droit')).toBeGreaterThan(ecran.indexOf('masquer'));
    expect(ecran.indexOf('dos droit')).toBeLessThan(ecran.indexOf('terminer'));
    await app.clic('masquer');
    await app.attendreAbsence('dos droit, talons au sol');
  });
});
