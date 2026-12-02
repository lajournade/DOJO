/** @vitest-environment jsdom */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { act } from 'react';
import { demarrerServeur } from '../support/serveur';
import type { ServeurDeTest } from '../support/serveur';
import { demarrerAppareil } from '../support/appareil';
import type { Appareil } from '../support/appareil';
import { etat, historiquePalier, journal, serie } from '../support/fabrique';

/** Sans `PointerEvent` dans jsdom, la souris en tient lieu. */
const Pointeur = window.PointerEvent ?? MouseEvent;

/** Les reperes de l'axe vertical, de bas en haut (la colonne a gauche du trace). */
const axe = (racine: HTMLElement) =>
  [...racine.querySelectorAll('svg[role="img"] text[x="26"]')].map((t) => t.textContent);

/**
 * ConOps 13 — l'historique : le journal seance par seance, la suppression par
 * appui long, la lecture par exercice avec sa courbe, et l'export CSV au format
 * du tableur d'origine.
 */
describe("l'historique et l'export", () => {
  let serveur: ServeurDeTest;
  let app: Appareil;

  beforeAll(async () => {
    const logs = [
      ...historiquePalier(),
      journal({
        date: '2026-09-13',
        programCode: 'P1-B',
        sessionId: 'ses-b',
        series: [serie('traction', 1, 0, 8, 2), serie('dips', 1, null, null)],
      }),
      journal({ date: '2026-09-14', user: 'u-2', series: [serie('squat-barre', 1, 200, 1, 0)] }),
    ];
    serveur = await demarrerServeur(etat({ logs }));
    app = await demarrerAppareil(serveur, { localStorage: { 'dojo.user.v1': 'u-1' } });
    await app.attendre('choisis ton combat');
    await app.clic('historique');
    await app.attendre('journal');
  });

  afterAll(async () => {
    await app.demonter();
    await serveur.fermer();
  });

  it('liste les seances du joueur, la plus recente depliee', async () => {
    const t = app.texte();
    expect(t).toContain('P1-B');
    expect(t).toContain('1 séries');
    expect(t).not.toContain('200 kg'); // Le journal de l'autre joueur n'apparait pas
    expect(t).toContain('Traction');
    expect(t).toContain('0 kg');
    expect(t).toContain('—'); // La serie vide des dips
    expect(t).toContain('sér.valeur');
  });

  it("deplie et replie une seance d'un appui, et la supprime d'un appui long", async () => {
    await app.clic('P1-A');
    expect(app.texte()).toContain('Squat barre');
    await app.clic('P1-A');
    await app.attendreAbsence('Squat barre');
    // Le pouce qui hesite et relache avant la fin de la jauge ne supprime rien : il deplie.
    await app.appuyerBrievement('P1-B');
    expect(app.texte()).toContain('Traction');
    expect(app.texte()).toContain('P1-B');
    await app.appuyerLong('P1-B');
    await app.attendreAbsence('P1-B');
    await app.attendreSynchro();
    expect((await serveur.lireJson()).logs.map((l) => l.programCode)).toStrictEqual([
      'P1-A',
      'P1-A',
      'P1-A',
      'P1-A',
    ]);
  });

  it("lit la progression d'un exercice et trace sa courbe", async () => {
    await app.clic('par exercice');
    await app.attendre('exercice');
    expect(app.texte()).toContain('charge maximale par séance · 3 séances');
    expect(app.texte()).toContain('8×100kg (rir 1)');
    // Un palier a 100 kg ne s'ecrase pas en haut d'un axe qui partirait de 99 : il part de 0.
    expect(axe(app.racine)).toStrictEqual(['0', '70', '140']);
    const cible = app.racine.querySelector<SVGRectElement>(
      'svg[role="img"] rect[fill="transparent"]',
    )!;
    await act(async () => {
      cible.dispatchEvent(new Pointeur('pointerdown', { bubbles: true }));
    });
    expect(app.texte()).toMatch(/· 100 kg/u);
    await act(async () => {
      cible.dispatchEvent(new Pointeur('pointerdown', { bubbles: true }));
    });
    expect(app.texte()).toContain('· 3 séances');

    await app.choisir('#history-exercise', 'developpe-couche');
    await app.attendre('10×50kg');
    expect(app.texte()).toContain('· 3 séances');
    expect(axe(app.racine)).toStrictEqual(['0', '40', '80']);
  });

  it("n'a pas de courbe avec une seule seance", async () => {
    // On ne garde qu'une seance au journal.
    await app.clic('journal');
    await app.appuyerLong('P1-A');
    await app.attendre(() => app.texte().split('P1-A').length === 3);
    await app.appuyerLong('P1-A');
    await app.attendre(() => app.texte().split('P1-A').length === 2);
    await app.clic('par exercice');
    await app.attendre('Pas encore assez de séances');
  });

  it("propose l'export en CSV du joueur, tel que le serveur le produit", async () => {
    await app.attendreSynchro();
    const lien = app.racine.querySelector('a')!;
    expect(lien.textContent).toBe('exporter en csv');
    expect(lien.getAttribute('href')).toBe('/api/export.csv?user=u-1');
    const res = await fetch(lien.getAttribute('href')!);
    const csv = await res.text();
    const lignes = csv.split('\r\n');
    expect(lignes[0]).toBe(
      'Utilisateur;Programme;Date;Exercice;Série;Répétitions;Durée (s);Charge (kg);RIR',
    );
    expect(lignes[1]).toBe('Ludo;P1-A;01/09/2026;Squat barre;1;8;;60;');
    expect(lignes).toHaveLength(8); // 6 series, une ligne vide finale
  });

  it('dit quand le journal est vide', async () => {
    await app.clic('journal');
    await app.appuyerLong('P1-A');
    await app.attendre('Aucune séance enregistrée.');
    await app.clic('par exercice');
    await app.attendre('Aucune série enregistrée.');
    await app.clic('← dojo');
    await app.attendre('choisis ton combat');
  });
});
