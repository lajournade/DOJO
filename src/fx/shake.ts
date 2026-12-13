/** Secousse d'ecran, dosee sur la puissance du coup (0 a 1). */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';

export function useShake() {
  const [state, setState] = useState({ key: 0, intensity: 0 });
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const shake = useCallback((power: number) => {
    setState((s) => ({ key: s.key + 1, intensity: 3 + Math.min(1, Math.max(0, power)) * 11 }));
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState((s) => ({ ...s, intensity: 0 })), 440);
  }, []);

  // Demonte pendant la secousse (fin de seance, changement d'ecran) : le retour au calme
  // ne doit pas viser un composant disparu.
  useEffect(() => () => clearTimeout(timer.current), []);

  const props = {
    className: state.intensity ? 'shaking' : undefined,
    style: { '--shake': state.intensity } satisfies CSSProperties,
  };

  // La cle change a chaque coup, pour rejouer l'animation : elle se pose directement sur
  // l'element (`key={key}`). Etalee avec les props, React avertit dans la console.
  return { shake, key: state.key, props };
}
