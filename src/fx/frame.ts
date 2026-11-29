import { useReducedMotion } from 'motion/react';
import { useEffect, useState } from 'react';

/**
 * Alternance de frames a cadence fixe. Sous « animations reduites », le sprite
 * se fige sur la premiere frame : l'information reste, le mouvement part.
 */
export function useFrame(count: number, fps: number): number {
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const animated = !reduced && count > 1;
    const id = animated
      ? setInterval(() => setIndex((i) => (i + 1) % count), 1000 / fps)
      : undefined;
    return () => clearInterval(id);
  }, [count, fps, reduced]);

  return reduced ? 0 : index;
}
