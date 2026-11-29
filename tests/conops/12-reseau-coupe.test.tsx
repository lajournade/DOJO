/** @vitest-environment jsdom */
import { CLE_REFUSEES, lireOps } from '../support/stockage';
import { currentSession } from '../../shared/journal.mjs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { demarrerServeur } from '../support/serveur';
import type { ServeurDeTest } from '../support/serveur';
import { demarrerAppareil } from '../support/appareil';
import type { Appareil } from '../support/appareil';
import { etat } from '../support/fabrique';
import type { Op } from '../../src/types';

/**
 * ConOps 12 — le VPN tombe en pleine seance : la saisie continue, un compteur
 * « hors ligne N » s'affiche, la file attend dans localStorage, et tout remonte au
 * retour du reseau. Le serveur ignore ce qu'il a deja applique.
 */
describe('perte du reseau et rejeu de la file', () => {
  let serveur: ServeurDeTest;
  let app: Appareil;

  beforeAll(async () => {
    serveur = await demarrerServeur(etat());
    app = await demarrerAppareil(serveur, { localStorage: { 'dojo.user.v1': 'u-1' } });
    await app.attendre('choisis ton combat');
    await app.clic('A');
    await app.clic('fight');
    await app.clicContenant('fight!');
    await app.attendre('impact');
    await app.clicBouton('impact');
    await app.attendreSynchro();
  });

  afterAll(async () => {
    await app.demonter();
    await serveur.fermer();
  });

  let file: Op[];

  it("continue d'enregistrer hors ligne, en le signalant", async () => {
    await serveur.arreter();
    await app.clicBouton('impact');
    await app.clicBouton('2');
    await app.clicBouton('impact');
    await app.attendre('hors ligne 2');
    expect(app.texte()).toContain('Développé couché');
    file = lireOps();
    expect(file.map((o) => o.type)).toStrictEqual(['set.log', 'set.log']);
    expect(currentSession(await serveur.lireJson(), 'u-1')!.entries).toHaveLength(1);
  });

  it('la file survit a un rechargement de la page', async () => {
    await app.clic('← quitter');
    await app.attendre('choisis ton combat');
    // L'abandon lui-meme rejoint la file : trois operations attendent.
    await app.attendre('hors ligne 3');
    await app.recharger();
    // Serveur injoignable au lancement : l'application s'ouvre quand meme, et la file est intacte.
    expect(app.texte()).not.toContain('chargement');
    expect(lireOps()).toHaveLength(3);
  });

  it("remonte tout au retour du reseau, dans l'ordre", async () => {
    await serveur.redemarrer();
    await act(async () => {
      window.dispatchEvent(new Event('online'));
    });
    await app.attendre('choisis ton combat');
    await app.attendreSynchro();
    const json = await serveur.lireJson();
    expect(json.logs.filter((l) => !l.endedAt)).toStrictEqual([]);
    expect(
      json.appliedOps.slice(-3).map((id) => file.map((o) => o.opId).includes(id)),
    ).toStrictEqual([true, true, false]);
    expect(json.logs).toStrictEqual([]); // Abandonnee : rien au journal
  });

  it('le serveur ignore une salve deja appliquee', async () => {
    const res = await fetch('/api/ops', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(file),
    });
    expect(await res.json()).toMatchObject({ applied: 0 });
  });

  it("un bouton relance l'envoi a la main", async () => {
    await serveur.arreter();
    await app.clic('changer');
    await app.attendre('select player');
    await app.clic('+ nouveau joueur');
    await app.saisir('#player-name', 'Zoé');
    await app.clic('entrer');
    await app.attendre('hors ligne 1');
    await serveur.redemarrer();
    await app.clicContenant('hors ligne');
    await app.attendreSynchro();
    expect((await serveur.lireJson()).users.map((u) => u.name)).toStrictEqual(['Ludo', 'Zoé']);
  });

  it('met de cote une operation que le serveur refuse, sans bloquer la file', async () => {
    // Un telephone reste sur une version plus recente que le serveur (retour arriere
    // apres une mise a jour) : sa file porte une operation que ce serveur ne connait pas.
    const futur = { opId: 'op-du-futur', type: 'session.rename', payload: { name: 'x' } };
    const legitime: Op = {
      opId: 'op-legitime',
      type: 'exercise.upsert',
      payload: { exercise: { id: 'pompes', name: 'Pompes' } },
    };
    localStorage.setItem('dojo.queue.v1', JSON.stringify([futur, legitime]));
    const erreurs = vi.spyOn(console, 'error').mockImplementation(() => {});
    await app.recharger();
    await app.attendreSynchro();

    const json = await serveur.lireJson();
    expect(json.exercises.map((e) => e.id)).toContain('pompes');
    expect(json.appliedOps).toContain('op-legitime');
    expect(json.appliedOps).not.toContain('op-du-futur');
    // Rien n'est efface : l'operation refusee reste sur l'appareil, a part.
    expect(lireOps(CLE_REFUSEES)).toStrictEqual([futur]);
    expect(erreurs).toHaveBeenCalledWith(expect.stringContaining('op-du-futur'));
    erreurs.mockRestore();
  });
});
