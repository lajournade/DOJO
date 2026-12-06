/** @vitest-environment jsdom */
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fitLine, fitLineRef } from '../../../src/fx/fit';

/**
 * Le titre tenu sur une ligne. jsdom ne mesure rien : la largeur du texte est simulee a
 * partir de son nombre de caracteres et de la taille posee (26, 20, 12 ou 6 px par
 * caractere pour p4, p3, p2, p1), dans une boite de `boite.largeur` px.
 */
const AVANCE: Record<string, number> = {
  'var(--text-p4)': 26,
  'var(--text-p3)': 20,
  'var(--text-p2)': 12,
  'var(--text-p1)': 6,
};

describe('un titre sur une ligne', () => {
  const boite = { largeur: 300 };

  beforeEach(() => {
    boite.largeur = 300;
    // Poses sur HTMLElement, ils masquent ceux d'Element le temps du test.
    Object.defineProperties(HTMLElement.prototype, {
      clientWidth: { configurable: true, get: () => boite.largeur },
      scrollWidth: {
        configurable: true,
        get(this: HTMLElement) {
          return (this.textContent?.length ?? 0) * (AVANCE[this.style.fontSize] ?? 0);
        },
      },
    });
  });

  afterEach(() => {
    Reflect.deleteProperty(HTMLElement.prototype, 'clientWidth');
    Reflect.deleteProperty(HTMLElement.prototype, 'scrollWidth');
  });

  function titre(texte: string): HTMLElement {
    const el = document.createElement('h1');
    el.textContent = texte;
    return el;
  }

  describe('la mesure', () => {
    it('garde la plus grande taille ou le texte tient, et descend de palier en palier', () => {
      expect(fitLine(titre('SQUAT BARRE'))).toBe('p4'); // 286 px
      expect(fitLine(titre('Rowing barre T'))).toBe('p3'); // 364 px, puis 280
      expect(fitLine(titre('Élévations latérales'))).toBe('p2'); // 520, 400, puis 240
      const long = titre('Extension triceps corde nuque poulie haute');
      expect(fitLine(long)).toBe('p1'); // 504 px en p2, 252 en p1
      expect(long.style.fontSize).toBe('var(--text-p1)');
    });

    it("s'arrete au plus petit palier meme si le texte deborde encore", () => {
      const el = titre('x'.repeat(60)); // 360 px en p1
      expect(fitLine(el)).toBe('p1');
      expect(el.style.fontSize).toBe('var(--text-p1)');
    });
  });

  describe('la reference posee sur le titre', () => {
    let racine: HTMLDivElement;
    let root: Root;

    function Titre({ texte }: { texte: string }) {
      return createElement('h1', { ref: fitLineRef, key: texte }, texte);
    }
    const taille = () => racine.querySelector('h1')?.style.fontSize;
    const monter = async (texte: string) => {
      await act(async () => {
        root.render(createElement(Titre, { texte }));
      });
    };
    /** `document.fonts.ready`, tenu en main : il se resout quand le test le decide. */
    function policesEnAttente(): () => void {
      let charger = () => {};
      const ready = new Promise<null>((ok) => {
        charger = () => ok(null);
      });
      Object.defineProperty(document, 'fonts', { configurable: true, value: { ready } });
      return charger;
    }

    beforeEach(() => {
      racine = document.createElement('div');
      document.body.append(racine);
      root = createRoot(racine);
    });

    afterEach(() => {
      racine.remove();
      vi.unstubAllGlobals();
      delete (document as { fonts?: unknown }).fonts;
    });

    it('ajuste au montage et quand le texte change, sans ResizeObserver ni polices', async () => {
      await monter('SQUAT BARRE');
      expect(taille()).toBe('var(--text-p4)');
      await monter('Élévations latérales');
      expect(taille()).toBe('var(--text-p2)');
      act(() => root.unmount());
    });

    it('reajuste quand la largeur change et une fois les polices chargees', async () => {
      const observateur = { rappel: () => {}, disconnect: vi.fn() };
      vi.stubGlobal(
        'ResizeObserver',
        class {
          public observe = vi.fn();
          public disconnect = observateur.disconnect;
          public constructor(rappel: () => void) {
            observateur.rappel = rappel;
          }
        },
      );
      const charger = policesEnAttente();

      await monter('SQUAT BARRE');
      expect(taille()).toBe('var(--text-p4)');

      // La boite retrecit : le titre descend d'un palier.
      boite.largeur = 200;
      act(() => observateur.rappel());
      expect(taille()).toBe('var(--text-p2)');

      // Les polices arrivent, la boite a retrouve sa largeur : il remonte.
      boite.largeur = 300;
      await act(async () => {
        charger();
        await Promise.resolve();
      });
      expect(taille()).toBe('var(--text-p4)');

      act(() => root.unmount());
      expect(observateur.disconnect).toHaveBeenCalledWith();
    });

    it('ignore des polices chargees apres le demontage', async () => {
      const charger = policesEnAttente();
      await monter('SQUAT BARRE');
      const h1 = racine.querySelector('h1');
      act(() => root.unmount());
      boite.largeur = 10;
      await act(async () => {
        charger();
        await Promise.resolve();
      });
      expect(h1?.style.fontSize).toBe('var(--text-p4)');
    });
  });
});
