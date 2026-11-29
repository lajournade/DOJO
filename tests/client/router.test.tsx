/** @vitest-environment jsdom */
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { navigate, useRoute } from '../../src/router';

/**
 * Le routeur maison : l'URL lue au chargement, `navigate` qui pousse ou remplace, et le
 * geste retour d'iOS (popstate) suivi par les ecrans abonnes a `useRoute`.
 */

let racine: HTMLDivElement;
let root: Root | null = null;

/** Charge le routeur comme une page neuve, a cette adresse, et monte un ecran qui l'affiche. */
async function ouvrir(
  chemin: string,
): Promise<{ navigate: typeof navigate; useRoute: typeof useRoute }> {
  window.history.replaceState({}, '', chemin);
  vi.resetModules();
  const router = await import('../../src/router');
  function Ecran() {
    return createElement('p', null, router.useRoute());
  }
  await act(async () => {
    root = createRoot(racine);
    root.render(createElement(Ecran));
  });
  return router;
}

const affiche = () => racine.textContent;

describe('le routeur', () => {
  beforeEach(() => {
    racine = document.createElement('div');
    document.body.append(racine);
  });
  afterEach(async () => {
    await act(async () => root?.unmount());
    root = null;
    racine.remove();
  });

  it("lit l'adresse au chargement", async () => {
    await ouvrir('/history');
    expect(affiche()).toBe('/history');
  });

  it("ramene une adresse inconnue a l'accueil", async () => {
    await ouvrir('/nulle-part');
    expect(affiche()).toBe('/');
  });

  it("pousse une nouvelle entree d'historique, sauf vers l'ecran courant", async () => {
    const { navigate } = await ouvrir('/');
    const avant = window.history.length;
    await act(async () => navigate('/program'));
    expect(affiche()).toBe('/program');
    expect(window.location.pathname).toBe('/program');
    expect(window.history).toHaveLength(avant + 1);
    // Meme cible : rien ne bouge.
    await act(async () => navigate('/program'));
    expect(window.history).toHaveLength(avant + 1);
  });

  it("remplace l'entree courante quand on le demande", async () => {
    const { navigate } = await ouvrir('/');
    const avant = window.history.length;
    await act(async () => navigate('/arena', { replace: true }));
    expect(affiche()).toBe('/arena');
    expect(window.history).toHaveLength(avant);
  });

  it('suit le geste retour du navigateur', async () => {
    const { navigate } = await ouvrir('/');
    await act(async () => navigate('/history'));
    await act(async () => {
      window.history.replaceState({}, '', '/stats');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    expect(affiche()).toBe('/stats');
  });
});
