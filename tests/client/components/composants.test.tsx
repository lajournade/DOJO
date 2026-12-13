/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import type { ReactElement } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { BigStepper } from '../../../src/components/BigStepper';
import { FightIntro } from '../../../src/components/FightIntro';
import { HealthBar, RoundClock } from '../../../src/components/HealthBar';
import { comboLabel } from '../../../src/fx/combo';
import { useElapsed } from '../../../src/fx/elapsed';
import { MuscleProgress } from '../../../src/components/MuscleProgress';
import { RirGauge } from '../../../src/components/RirGauge';
import { etape, item, seanceEnCours, serie } from '../../support/fabrique';

/**
 * Les composants a horloge, sous horloges factices : l'acceleration du compteur,
 * l'intro VS, le chrono de la seance. L'integration les traverse en temps reel, mais
 * ne peut pas attendre une seconde d'appui a chaque fois.
 */
let racine: HTMLElement;
let root: Root;

const rendre = async (el: ReactElement) => {
  await act(async () => root.render(el));
};
const pointer = (type: string) =>
  new (window.PointerEvent ?? MouseEvent)(type, { bubbles: true, cancelable: true });
const bouton = (label: string) =>
  racine.querySelector<HTMLButtonElement>(`[aria-label="${label}"]`)!;

describe('les composants à horloge et la progression par muscle', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    racine = document.createElement('div');
    document.body.append(racine);
    root = createRoot(racine);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    racine.remove();
    vi.useRealTimers();
  });

  it('affiche un muscle actif et validé, avec un segment par occurrence', async () => {
    const choisir = vi.fn();
    const plan = [
      ...Array.from({ length: 5 }, () => etape(item('squat-barre', { sets: 1 }))),
      etape(item('traction', { sets: 1 })),
      etape(item('curl-libre', { sets: 1 })),
    ];
    const live = seanceEnCours({
      plan,
      entries: [
        { ...serie('squat-barre', 1, 60, 8), itemId: plan[0].id },
        { ...serie('squat-barre', 1, null, 0), itemId: plan[1].id },
      ],
      cursor: { planIndex: 2, setIndex: 1 },
    });
    await rendre(
      <MuscleProgress
        live={live}
        exercises={[
          { id: 'squat-barre', name: 'Squat barre', primary: ['quadriceps', 'fessiers'] },
          { id: 'traction', name: 'Traction', primary: ['dorsaux'] },
          { id: 'curl-libre', name: 'Curl libre' },
        ]}
        week={new Map()}
        onFocus={choisir}
      />,
    );

    const quads = racine.querySelector('[data-muscle="quadriceps"]');
    expect(quads?.querySelector('button')?.getAttribute('aria-label')).toBe(
      'Quadriceps, 0 séries efficaces cette semaine, insuffisant pour progresser, maintien dès 6, 1 sur 5 exercices validés, muscle actif',
    );
    expect(quads?.getAttribute('aria-current')).toBe('true');
    expect(
      Array.from(
        quads!.querySelectorAll<HTMLElement>('[data-status]'),
        (segment) => segment.dataset.status,
      ),
    ).toStrictEqual(['done', 'pending', 'active', 'pending', 'pending']);
    expect(racine.querySelectorAll('[data-muscle]')).toHaveLength(16);
    expect(racine.querySelectorAll('[data-muscle="abdos"] [data-status]')).toHaveLength(0);
    expect(racine.querySelectorAll('[data-muscle="dorsaux"] [data-status]')).toHaveLength(1);
    // Le squat a deux principaux : ses segments sont sous les quadriceps et sous les fessiers.
    expect(racine.querySelector('[data-muscle="fessiers"]')?.getAttribute('aria-current')).toBe(
      'true',
    );
    expect(racine.querySelectorAll('[data-status]')).toHaveLength(11);

    // Les familles, dans l'ordre de la barre, chacune sur autant de colonnes que de muscles.
    expect(
      Array.from(racine.querySelectorAll<HTMLElement>('[data-family]'), (f) => [
        f.dataset.family,
        f.querySelectorAll('[data-muscle]').length,
      ]),
    ).toStrictEqual([
      ['pecs', 1],
      ['dos', 3],
      ['epaules', 3],
      ['tronc', 1],
      ['bras', 3],
      ['jambes', 5],
    ]);

    // Toucher un muscle, ou l'en-tete de sa famille, demande ses exercices.
    await act(async () => quads?.querySelector('button')?.click());
    expect(choisir).toHaveBeenLastCalledWith({ label: 'Quadriceps', muscles: ['quadriceps'] });
    await act(async () => bouton('Jambes : voir les exercices').click());
    expect(choisir).toHaveBeenLastCalledWith({
      label: 'Jambes',
      muscles: ['quadriceps', 'ischios', 'fessiers', 'adducteurs', 'mollets'],
    });
  });

  it('affiche tous les muscles en séance libre, même sans exercice', async () => {
    await rendre(
      <MuscleProgress
        live={{ ...seanceEnCours({ plan: [] }), mode: 'free' }}
        exercises={[]}
        week={new Map()}
        onFocus={vi.fn()}
      />,
    );

    expect(racine.querySelectorAll('[data-muscle]')).toHaveLength(16);
    expect(racine.querySelectorAll('[data-status]')).toHaveLength(0);
    expect(racine.querySelector('[data-muscle="abdos"] button')?.getAttribute('aria-label')).toBe(
      'Abdominaux, 0 séries efficaces cette semaine, insuffisant pour progresser, maintien dès 6',
    );
  });

  it('compte les series efficaces de la semaine et colore chaque muscle par palier', async () => {
    const plan = [etape(item('squat-barre', { sets: 1 })), etape(item('traction', { sets: 1 }))];
    await rendre(
      <MuscleProgress
        live={seanceEnCours({ plan })}
        exercises={[
          { id: 'squat-barre', name: 'Squat barre', primary: ['quadriceps', 'fessiers'] },
          { id: 'traction', name: 'Traction', primary: ['dorsaux'] },
          { id: 'developpe-couche', name: 'Développé couché', primary: ['pecs'] },
        ]}
        week={
          new Map([
            ['quadriceps', 5.5],
            ['pecs', 6],
            ['dorsaux', 12],
          ])
        }
        onFocus={vi.fn()}
      />,
    );
    const tuile = (muscle: string) =>
      racine.querySelector<HTMLElement>(`[data-muscle="${muscle}"]`);
    const nom = (muscle: string) =>
      tuile(muscle)?.querySelector('button')?.getAttribute('aria-label');
    const compteur = (muscle: string) => tuile(muscle)?.querySelector('[data-count]')?.textContent;

    // Sous 6 : sans couleur, meme en cours ; le muscle actif se reconnait a son cadre.
    expect(tuile('quadriceps')?.dataset.zone).toBe('low');
    expect(compteur('quadriceps')).toBe('5,5');
    expect(nom('quadriceps')).toBe(
      'Quadriceps, 5,5 séries efficaces cette semaine, insuffisant pour progresser, maintien dès 6, 0 sur 1 exercices validés, muscle actif',
    );
    // A 6 : jaune, le maintien.
    expect(tuile('pecs')?.dataset.zone).toBe('maintain');
    expect(nom('pecs')).toBe(
      'Pectoraux, 6 séries efficaces cette semaine, maintien, progression dès 12',
    );
    // A 12 : vert, la progression.
    expect(tuile('dorsaux')?.dataset.zone).toBe('growth');
    expect(compteur('dorsaux')).toBe('12');
    expect(nom('dorsaux')).toBe(
      'Dorsaux, 12 séries efficaces cette semaine, en progression, 0 sur 1 exercices validés',
    );
    expect(compteur('abdos')).toBe('0');
  });

  describe(BigStepper, () => {
    it("avance d'un pas a l'appui, puis accelere, puis par quatre", async () => {
      const onChange = vi.fn();
      let valeur = 60;
      const props = {
        label: 'charge',
        unit: 'kg',
        step: 2.5,
        onChange: (v: number) => {
          valeur = v;
          onChange(v);
        },
      };
      await rendre(createElement(BigStepper, { ...props, value: valeur }));
      expect(racine.textContent).toContain('60kg');

      await act(async () => bouton('augmenter').dispatchEvent(pointer('pointerdown')));
      expect(onChange).toHaveBeenLastCalledWith(62.5);
      await rendre(createElement(BigStepper, { ...props, value: valeur }));
      await act(async () => {
        await vi.advanceTimersByTimeAsync(420 + 110 * 3);
      });
      expect(onChange).toHaveBeenCalledTimes(4);
      // Le composant lit toujours la derniere valeur rendue : sans re-rendu, il repart de 62,5.
      await act(async () => {
        await vi.advanceTimersByTimeAsync(110 * 8);
      });
      const dernier = onChange.mock.calls.at(-1)?.[0] as number;
      expect(dernier).toBe(62.5 + 2.5 * 4); // Le onzieme tick avance de quatre pas
      await act(async () => bouton('augmenter').dispatchEvent(pointer('pointerup')));
      const apres = onChange.mock.calls.length;
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1000);
      });
      expect(onChange).toHaveBeenCalledTimes(apres);
    });

    it('borne la valeur et se saisit au clavier, virgule comprise', async () => {
      const onChange = vi.fn();
      await rendre(
        createElement(BigStepper, {
          label: 'reps',
          unit: 'reps',
          value: 0,
          step: 1,
          min: 0,
          max: 3,
          decimals: 0,
          onChange,
        }),
      );
      await act(async () => bouton('diminuer').dispatchEvent(pointer('pointerdown')));
      expect(onChange).toHaveBeenLastCalledWith(0);
      await act(async () => bouton('diminuer').dispatchEvent(pointer('pointerleave')));

      await act(async () =>
        racine
          .querySelector('button:not([aria-label])')
          ?.dispatchEvent(new MouseEvent('click', { bubbles: true })),
      );
      const input = racine.querySelector('input')!;
      expect(input.value).toBe('0');
      await act(async () => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(
          input,
          '2,7',
        );
        input.dispatchEvent(new Event('input', { bubbles: true }));
      });
      await act(async () =>
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })),
      );
      expect(onChange).toHaveBeenLastCalledWith(3);
      expect(racine.querySelector('input')).toBeNull();

      // Une saisie qui n'est pas un nombre ne change rien, et le blur referme aussi.
      await act(async () =>
        racine
          .querySelector('button:not([aria-label])')
          ?.dispatchEvent(new MouseEvent('click', { bubbles: true })),
      );
      const input2 = racine.querySelector('input')!;
      await act(async () => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(
          input2,
          'abc',
        );
        input2.dispatchEvent(new Event('input', { bubbles: true }));
      });
      const avant = onChange.mock.calls.length;
      await act(async () => input2.dispatchEvent(new FocusEvent('focusout', { bubbles: true })));
      expect(onChange).toHaveBeenCalledTimes(avant);
      expect(racine.querySelector('input')).toBeNull();
    });

    it('formate la valeur avec une virgule et sans zeros inutiles', async () => {
      await rendre(
        createElement(BigStepper, {
          label: 'charge',
          unit: 'kg',
          value: 102.5,
          step: 2.5,
          tone: 'impact',
          onChange: () => {},
        }),
      );
      expect(racine.textContent).toContain('102,5');
      await rendre(
        createElement(BigStepper, {
          label: 'charge',
          unit: 'kg',
          value: 100,
          step: 2.5,
          onChange: () => {},
        }),
      );
      expect(racine.textContent).toContain('100kg');
    });

    it('garde les zeros des entiers : 10 reps ne devient pas 1', async () => {
      const entier = {
        label: 'répétitions',
        unit: 'reps',
        step: 1,
        decimals: 0,
        onChange: () => {},
      };
      await rendre(createElement(BigStepper, { ...entier, value: 10 }));
      expect(racine.textContent).toContain('10reps');
      await rendre(createElement(BigStepper, { ...entier, value: 60 }));
      expect(racine.textContent).toContain('60reps');
      await rendre(createElement(BigStepper, { ...entier, value: 0 }));
      expect(racine.textContent).toContain('0reps');
    });
  });

  describe(FightIntro, () => {
    it('avec le VS : deux temps, puis la sortie une seule fois', async () => {
      const onDone = vi.fn();
      await rendre(createElement(FightIntro, { code: 'A', name: 'Séance A', onDone }));
      expect(racine.textContent).toContain('vs');
      expect(racine.textContent).not.toContain('fight!');
      await act(async () => {
        await vi.advanceTimersByTimeAsync(750);
      });
      expect(racine.textContent).toContain('fight!');
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1000);
      });
      expect(onDone).toHaveBeenCalledTimes(1);
      // Un appui apres coup ne ressort pas une deuxieme fois.
      await act(async () =>
        racine.firstElementChild?.dispatchEvent(new MouseEvent('click', { bubbles: true })),
      );
      expect(onDone).toHaveBeenCalledTimes(1);
    });

    it("sans le VS : direct sur « fight! », et l'appui coupe court au minuteur", async () => {
      const onDone = vi.fn();
      await rendre(
        createElement(FightIntro, { code: 'A', name: 'Séance A', withVs: false, onDone }),
      );
      expect(racine.textContent).toContain('fight!');
      await act(async () =>
        racine.firstElementChild?.dispatchEvent(new MouseEvent('click', { bubbles: true })),
      );
      expect(onDone).toHaveBeenCalledTimes(1);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(2000);
      });
      expect(onDone).toHaveBeenCalledTimes(1);
    });
  });

  describe('HealthBar et RoundClock', () => {
    it('change de couleur en descendant, et le chrono affiche minutes et secondes', async () => {
      await rendre(
        createElement(HealthBar, { name: 'exo', total: 10, done: 0, side: 'left', flash: 0 }),
      );
      const html = () => racine.innerHTML;
      const vert = html();
      await rendre(
        createElement(HealthBar, { name: 'exo', total: 10, done: 6, side: 'right', flash: 1 }),
      );
      const orange = html();
      await rendre(
        createElement(HealthBar, { name: 'exo', total: 10, done: 9, side: 'right', flash: 2 }),
      );
      const rouge = html();
      expect(new Set([vert, orange, rouge]).size).toBe(3);
      await rendre(
        createElement(HealthBar, { name: 'exo', total: 0, done: 0, side: 'left', flash: 0 }),
      );

      await rendre(createElement(RoundClock, { seconds: 303 }));
      expect(racine.textContent).toContain('05:03');
      expect(racine.textContent).toContain('temps');
      // Au-dela de l'heure, les minutes continuent de compter plutot que de boucler.
      await rendre(createElement(RoundClock, { seconds: 100 * 60 + 9 }));
      expect(racine.textContent).toContain('100:09');
    });

    it("le chrono de seance compte depuis l'horodatage de depart, seconde par seconde", async () => {
      function Chrono({ startedAt }: { startedAt: string | null }) {
        return createElement(RoundClock, { seconds: useElapsed(startedAt) });
      }
      vi.setSystemTime(new Date('2026-09-18T10:05:03Z'));
      await rendre(createElement(Chrono, { startedAt: '2026-09-18T10:00:00Z' }));
      expect(racine.textContent).toContain('05:03');
      await act(async () => {
        await vi.advanceTimersByTimeAsync(57_000);
      });
      expect(racine.textContent).toContain('06:00');
      // Sans seance, la boite reste a zero et ne tourne pas.
      await rendre(createElement(Chrono, { startedAt: null }));
      expect(racine.textContent).toContain('00:00');
      await act(async () => {
        await vi.advanceTimersByTimeAsync(5000);
      });
      expect(racine.textContent).toContain('00:00');
    });

    it('fait battre le segment de la serie en cours, du cote ou la barre se vide', async () => {
      const battant = () =>
        [...racine.querySelectorAll('.flex-1.border-r-2')].findIndex((el) =>
          el.classList.contains('pulsing'),
        );
      await rendre(
        createElement(HealthBar, {
          name: 'exo',
          total: 4,
          done: 1,
          side: 'left',
          flash: 0,
          marked: true,
        }),
      );
      expect(battant()).toBe(2);
      await rendre(
        createElement(HealthBar, {
          name: 'exo',
          total: 4,
          done: 1,
          side: 'right',
          flash: 0,
          marked: true,
        }),
      );
      expect(battant()).toBe(1);
      // Barre vide, ou barre non marquee : rien ne bat.
      await rendre(
        createElement(HealthBar, {
          name: 'exo',
          total: 4,
          done: 4,
          side: 'left',
          flash: 0,
          marked: true,
        }),
      );
      expect(battant()).toBe(-1);
      await rendre(
        createElement(HealthBar, { name: 'exo', total: 4, done: 1, side: 'left', flash: 0 }),
      );
      expect(battant()).toBe(-1);
    });

    it('nomme les combos', () => {
      expect([1, 2, 5, 8].map((n) => comboLabel(n))).toStrictEqual([
        null,
        'good',
        'great',
        'perfect',
      ]);
    });
  });

  describe(RirGauge, () => {
    it('valide par un seul appui, avec le RIR du segment touche, sous le crochet de la cible', async () => {
      const coups: number[] = [];
      await rendre(
        <RirGauge
          action="impact"
          plain={false}
          target={{ min: 1, max: 2 }}
          onStrike={(rir) => coups.push(rir)}
        />,
      );
      const segments = [...racine.querySelectorAll<HTMLButtonElement>('[data-rir]')];
      // De gauche a droite : du plus leger a l'echec.
      expect(segments.map((s) => s.dataset.rir)).toStrictEqual(['4', '3', '2', '1', '0']);
      expect(segments.map((s) => s.textContent)).toStrictEqual([
        '4+léger',
        '3facile',
        '2solide',
        '1limite',
        '0échec',
      ]);
      expect(segments.filter((s) => s.dataset.target).map((s) => s.dataset.rir)).toStrictEqual([
        '2',
        '1',
      ]);
      // Le crochet couvre les colonnes 3 et 4 : RIR 2 puis RIR 1.
      const crochet = racine.querySelector<HTMLElement>('[data-target-bracket]');
      expect(crochet?.style.gridColumn).toBe('3 / 5');
      expect(bouton('impact, 4 ou plus en réserve, trop léger')).toBe(segments[0]);

      await act(async () => bouton('impact, 1 en réserve, limite').click());
      await act(async () => segments[0].click());
      expect(coups).toStrictEqual([1, 4]);
    });

    it('sans cible, ni crochet ni segment marque ; le nom du coup accentue passe en Silkscreen', async () => {
      await rendre(<RirGauge action="valider la série" plain target={null} onStrike={() => {}} />);
      expect(racine.querySelector('[data-target-bracket]')).toBeNull();
      expect(racine.querySelector('[data-target]')).toBeNull();
      expect(racine.querySelector('.rir-gauge-head .label-text')?.textContent).toBe(
        'valider la série',
      );
      expect(racine.querySelector('section')?.getAttribute('aria-label')).toBe(
        'valider la série : répétitions en réserve',
      );
    });
  });
});
