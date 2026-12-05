/** @vitest-environment jsdom */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { todayIso } from '../../src/format';
import { ageOn } from '../../src/store/profile';
import { demarrerAppareil } from '../support/appareil';
import type { Appareil } from '../support/appareil';
import { etat, joueur, programme } from '../support/fabrique';
import { demarrerServeur } from '../support/serveur';
import type { ServeurDeTest } from '../support/serveur';

/**
 * ConOps 21 — le profil. Depuis le dojo, le nom du joueur ouvre son profil : on s'y
 * renomme, on y choisit son theme et son programme en cours — nulle part ailleurs —, et
 * l'on y renseigne sa taille, sa date de naissance et son poids. Tout est retenu par le
 * serveur ; une saisie implausible est signalee et ne s'ecrit pas.
 */
describe('le profil du joueur', () => {
  let serveur: ServeurDeTest;
  let app: Appareil;
  const ludo = async () => (await serveur.lireJson()).users.find((u) => u.id === 'u-1');

  beforeAll(async () => {
    serveur = await demarrerServeur(
      etat({
        programs: [
          programme(),
          programme({ id: 'prog-p2', code: 'P2', name: 'Force 5x5', goal: 'force' }),
        ],
        users: [joueur(), joueur({ id: 'u-2', name: 'Marie', palette: 1 })],
      }),
    );
    app = await demarrerAppareil(serveur, { localStorage: { 'dojo.user.v1': 'u-1' } });
  });

  afterAll(async () => {
    await app.demonter();
    await serveur.fermer();
  });

  it('s’ouvre depuis le nom du joueur, sur le dojo', async () => {
    await app.attendre('choisis ton combat');
    await app.clic('profil');
    await app.attendre('mensurations');
    expect(app.champ('nom').value).toBe('Ludo');
    expect(app.texte()).toContain('programme en cours');
  });

  it('renomme le joueur, sans jamais accepter un nom vide', async () => {
    await app.saisirChamp('nom', 'Ludovic ');
    await app.attendreSynchro();
    expect((await ludo())?.name).toBe('Ludovic');

    await app.saisirChamp('nom', '  ');
    await app.attendre('un nom est requis');
    await app.attendreSynchro();
    expect((await ludo())?.name).toBe('Ludovic');
    await app.saisirChamp('nom', 'Ludovic');
    await app.attendreAbsence('un nom est requis');
  });

  it('choisit le theme, propre au joueur', async () => {
    const theme = () => app.racine.querySelector<HTMLElement>('[data-theme]')?.dataset.theme;
    expect(theme()).toBe('blue');
    await app.clic('rose');
    expect(theme()).toBe('pink');
    expect(app.element('rose').getAttribute('aria-pressed')).toBe('true');
    await app.attendreSynchro();
    expect((await ludo())?.theme).toBe('pink');
    // Marie n'a rien demande : son theme ne bouge pas.
    expect((await serveur.lireJson()).users[1].theme).toBeUndefined();
  });

  it('choisit le programme en cours dans la bibliotheque commune', async () => {
    const enCours = () =>
      [...app.racine.querySelectorAll('button[aria-pressed="true"]')].map((b) => b.textContent);
    expect(enCours().some((t) => t?.includes('Programme test'))).toBe(true);
    await app.clicContenant('Force 5x5');
    expect(enCours().some((t) => t?.includes('Force 5x5'))).toBe(true);
    expect(enCours().some((t) => t?.includes('Programme test'))).toBe(false);
    await app.attendreSynchro();
    expect((await ludo())?.activeProgramId).toBe('prog-p2');
  });

  it('renseigne taille, poids et date de naissance, et en deduit l’age', async () => {
    await app.saisirChamp('taille (cm)', '182');
    await app.saisirChamp('poids (kg)', '78,5');
    await app.saisirChamp('date de naissance', '1990-04-12');
    await app.attendre(`${ageOn('1990-04-12', todayIso())} ans`);
    await app.attendreSynchro();
    expect(await ludo()).toMatchObject({
      heightCm: 182,
      weightKg: 78.5,
      birthDate: '1990-04-12',
    });
  });

  it('signale une saisie implausible sans l’ecrire, et efface un champ vide', async () => {
    await app.saisirChamp('taille (cm)', '18');
    await app.attendre('entre 100 et 250 cm');
    await app.saisirChamp('date de naissance', '2999-01-01');
    await app.attendre('date de naissance invalide');
    expect(app.texte()).not.toContain(' ans');
    await app.saisirChamp('poids (kg)', '');
    await app.attendreSynchro();
    expect(await ludo()).toMatchObject({
      heightCm: 182,
      weightKg: null,
      birthDate: '1990-04-12',
    });
  });

  it('retrouve le profil au rechargement, et le dojo suit', async () => {
    await app.recharger();
    await app.attendre('mensurations');
    expect(app.champ('nom').value).toBe('Ludovic');
    expect(app.champ('taille (cm)').value).toBe('182');
    expect(app.champ('poids (kg)').value).toBe('');
    expect(app.champ('date de naissance').value).toBe('1990-04-12');

    await app.clic('← dojo');
    await app.attendre('choisis ton combat');
    expect(app.texte()).toContain('Force 5x5');
    expect(app.texte()).toContain('Ludovic');
  });

  it('ni le select player ni la bibliotheque ne choisissent plus theme ou programme', async () => {
    await app.clic('changer');
    await app.attendre('select player');
    expect(app.texte()).not.toMatch(/bleu|rose/u);
    await app.clic('Ludovic');
    await app.attendre('choisis ton combat');
    await app.clic('programme');
    await app.attendre('créer un programme');
    expect(app.texte()).not.toContain('choisir ce programme');
    expect(app.texte()).toContain('votre programme se choisit dans le profil');
    await app.clic('P1');
    await app.attendre('nom du programme');
    expect(app.texte()).not.toContain('choisir ce programme');
  });
});
