/** @vitest-environment jsdom */
import { currentSession } from '../../shared/journal.mjs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { demarrerServeur } from '../support/serveur';
import type { ServeurDeTest } from '../support/serveur';
import { demarrerAppareil } from '../support/appareil';
import type { Appareil } from '../support/appareil';
import { etat } from '../support/fabrique';

/**
 * ConOps 14 — plusieurs joueurs, plusieurs telephones. Le profil est retenu par
 * l'appareil, pas par le serveur ; chacun garde son journal et sa seance en cours,
 * et deux seances menees en parallele ne se croisent jamais. La bibliotheque de
 * programmes, elle, est commune.
 */
describe('deux joueurs, deux appareils', () => {
  let serveur: ServeurDeTest;
  let app: Appareil;

  beforeAll(async () => {
    serveur = await demarrerServeur(etat({ users: [] }));
    app = await demarrerAppareil(serveur, { localStorage: {} });
  });

  afterAll(async () => {
    await app.demonter();
    await serveur.fermer();
  });

  it("l'appareil A : Ludo commence une seance", async () => {
    await app.attendre('select player');
    await app.clic('+ nouveau joueur');
    await app.saisir('#player-name', 'Ludo');
    await app.clic('entrer');
    await app.attendre('choisis ton combat');
    await app.clic('A');
    await app.clic('fight');
    await app.clicContenant('fight!');
    await app.attendre('impact');
    await app.clicBouton('impact');
    await app.attendreSynchro();
  });

  it("l'appareil B : Marie se cree, prend le meme programme, et ne voit rien de Ludo", async () => {
    await app.basculerAppareil('B');
    await app.attendre('select player');
    expect(app.texte()).toContain('Ludo'); // Les joueurs sont sur le serveur
    expect(app.texte()).not.toContain('en jeu'); // Mais cet appareil n'en a choisi aucun
    await app.clic('+ nouveau joueur');
    await app.saisir('#player-name', 'Marie');
    await app.clic('entrer');
    await app.attendre('choisis ton combat');
    expect(app.texte()).toContain('Programme test'); // La bibliotheque est partagee
    expect(app.texte()).not.toContain('continue ?'); // La seance de Ludo n'est pas la sienne
    expect(app.texte()).toContain('jamais joué');

    await app.clic('A');
    await app.clic('fight');
    await app.clicContenant('fight!');
    await app.attendre('impact');
    expect(app.texte()).toContain('série 1 sur 3'); // Pas la serie 2 de Ludo
    await app.clicBouton('impact');
    await app.clicBouton('impact');
    await app.attendreSynchro();
    const json = await serveur.lireJson();
    const [ludo, marie] = json.users;
    expect([ludo.name, marie.name]).toStrictEqual(['Ludo', 'Marie']);
    expect(currentSession(json, ludo.id)!.entries).toHaveLength(1);
    expect(currentSession(json, marie.id)!.entries).toHaveLength(2);
  });

  it('retour sur A : Ludo reprend exactement ou il en etait', async () => {
    await app.basculerAppareil('A');
    await app.attendre('continue ?');
    expect(app.texte()).toContain('Ludo');
    expect(app.texte()).toContain('1 série en cours');
    await app.clic('continue ?');
    await app.attendre('impact');
    expect(app.texte()).toContain('série 2 sur 3');
    await app.clic('terminer');
    await app.attendre('you win');
    await app.attendreSynchro();
    const json = await serveur.lireJson();
    const [ludo, marie] = json.users;
    expect(json.logs.filter((l) => !l.endedAt).map((l) => l.userId)).toStrictEqual([marie.id]);
    expect(json.logs.filter((l) => Boolean(l.endedAt)).map((l) => l.userId)).toStrictEqual([
      ludo.id,
    ]);
  });

  it('un changement de joueur sur un appareil change le regard, pas les donnees', async () => {
    await app.clic('continue');
    await app.attendre('choisis ton combat');
    await app.clic('changer');
    await app.attendre('select player');
    await app.clic('Marie');
    await app.attendre('continue ?');
    expect(app.texte()).toContain('2 séries en cours');
    await app.clic('historique');
    await app.attendre('Aucune séance enregistrée.');
  });
});
