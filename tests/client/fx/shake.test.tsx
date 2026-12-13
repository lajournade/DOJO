/** @vitest-environment jsdom */
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useShake } from '../../../src/fx/shake';

/** La secousse d'ecran : elle retombe d'elle-meme, et ne survit pas au composant. */
describe(useShake, () => {
  const vue: {
    shake: (power: number) => void;
    classe: string | undefined;
    cle: number;
    props: object;
  } = { shake: () => {}, classe: undefined, cle: 0, props: {} };

  function Secoue() {
    const { shake, key, props } = useShake();
    vue.shake = shake;
    vue.classe = props.className;
    vue.cle = key;
    vue.props = props;
    return null;
  }

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('secoue puis retombe au calme', () => {
    const root = createRoot(document.createElement('div'));
    act(() => root.render(createElement(Secoue)));
    act(() => vue.shake(1));
    expect(vue.classe).toBe('shaking');
    act(() => {
      vi.advanceTimersByTime(440);
    });
    expect(vue.classe).toBeUndefined();
    act(() => root.unmount());
  });

  it('rend sa cle a part : etalee avec les props, elle fait avertir React', () => {
    const root = createRoot(document.createElement('div'));
    act(() => root.render(createElement(Secoue)));
    expect(vue.props).not.toHaveProperty('key');
    const avant = vue.cle;
    act(() => vue.shake(1));
    expect(vue.cle).toBe(avant + 1);
    act(() => root.unmount());
  });

  it('oublie le retour au calme quand le composant est demonte pendant la secousse', () => {
    const root = createRoot(document.createElement('div'));
    act(() => root.render(createElement(Secoue)));
    act(() => vue.shake(0.5));
    act(() => root.unmount());
    expect(vi.getTimerCount()).toBe(0);
  });
});
