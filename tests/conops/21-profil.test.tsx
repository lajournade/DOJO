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
 * renomme, on y choisit son theme et sa salle, on y voit son programme en cours — sa carte ouvre la
 * bibliotheque, qui y ramene une fois le choix fait —, et l'on y renseigne sa taille, sa
 * date de naissance et son poids. Tout est retenu par le
 * serveur ; une saisie implausible est signalee et ne s'ecrit pas.
 */
describe('le profil du joueur', () => {
  let serveur: ServeurDeTest;
  let app: Appareil;
  const ludo = async () => (await serveur.lireJson()).users.find((u) => u.id === 'u-1');

  beforeAll(async () => {
    serveur = await demarrerServeur(
      etat({
        programs: [programme(), programme({ id: 'prog-p2', code: 'P2', name: 'Force 5x5' })],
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
    expect(app.texte()).toContain('programmes');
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

  it('choisit sa salle, et voit les marques qui l’equipent', async () => {
    expect(app.element('aucune').getAttribute('aria-pressed')).toBe('true');
    expect(app.texte()).not.toContain('Matrix');
    await app.clic('Basic-Fit');
    expect(app.element('Basic-Fit').getAttribute('aria-pressed')).toBe('true');
    expect(app.texte()).toContain('Matrix · Technogym');
    await app.attendreSynchro();
    expect((await ludo())?.gymId).toBe('basic-fit');
    await app.clic('aucune');
    await app.attendreSynchro();
    expect((await ludo())?.gymId).toBeNull();
    await app.clic('Basic-Fit');
    await app.attendreSynchro();
    expect((await ludo())?.gymId).toBe('basic-fit');
  });

  it('montre le seul programme en cours, dont la carte mene a la bibliotheque', async () => {
    expect(app.texte()).toContain('Programme test');
    expect(app.texte()).not.toContain('Force 5x5');
    // Pas de touche a cote : la carte est le bouton, et son nom dit ce qu'elle fait.
    expect(app.texte()).not.toContain('changer');
    expect(
      app.racine.querySelector('[aria-label="changer de programme (en cours : Programme test)"]'),
    ).not.toBeNull();
    await app.cliquer('[aria-label^="changer de programme"]');
    await app.attendre('créer un programme');
    expect(app.texte()).toContain('Force 5x5');
    // Le programme choisi, la bibliotheque ramene au profil, qui l'affiche seul.
    await app.clic('choisir ce programme');
    await app.attendre('mensurations');
    expect(app.texte()).toContain('Force 5x5');
    expect(app.texte()).not.toContain('Programme test');
    await app.attendreSynchro();
    expect((await ludo())?.activeProgramId).toBe('prog-p2');
    // Et la bibliotheque, ouverte d'ici, y revient aussi par son retour.
    await app.cliquer('[aria-label^="changer de programme"]');
    await app.attendre('créer un programme');
    await app.clic('← profil');
    await app.attendre('mensurations');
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

  it("le select player ne choisit plus de theme, et l'accueil n'ouvre plus la bibliotheque", async () => {
    await app.clic('changer');
    await app.attendre('select player');
    expect(app.texte()).not.toMatch(/bleu|rose/u);
    await app.clic('Ludovic');
    await app.attendre('choisis ton combat');
    const boutons = [...app.racine.querySelectorAll('button')].map((b) => b.textContent?.trim());
    expect(boutons).toContain('historique');
    expect(boutons).not.toContain('programme');
  });
});
