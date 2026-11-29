/**
 * Rendu d'un sprite : un <rect> par suite horizontale de pixels, en SVG plutot
 * qu'en canvas. Pas de boucle de dessin a piloter, la permutation de palette
 * n'est qu'un rendu de plus, et l'echelle reste entiere donc la grille tient.
 */
import { useEffect, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import type { Palette, Sprite as SpriteData } from '../fx/sprites';

interface Props {
  sprite: SpriteData;
  palette: Palette;
  /** Index de frame ; au-dela du nombre de frames, la derniere est conservee. */
  frame?: number;
  /** Silhouette blanche : l'eclair d'encaissement, une poignee de millisecondes. */
  flash?: boolean;
  /** Facteur entier : un pixel du dessin vaut exactement `scale` pixels a l'ecran. */
  scale?: number;
  /** Cadrage, en pixels du dessin — pour ne montrer que le buste. */
  cropX?: number;
  cropY?: number;
  cropW?: number;
  cropH?: number;
  className?: string;
}

export function Sprite({
  sprite,
  palette,
  frame = 0,
  flash = false,
  scale = 3,
  cropX = 0,
  cropY = 0,
  cropW,
  cropH,
  className,
}: Props) {
  const runs = sprite.frames[Math.min(frame, sprite.frames.length - 1)];
  const w = cropW ?? sprite.w;
  const h = cropH ?? sprite.h;

  return (
    <svg
      aria-hidden
      className={className}
      width={w * scale}
      height={h * scale}
      viewBox={`${cropX} ${cropY} ${w} ${h}`}
      shapeRendering="crispEdges"
    >
      {runs.map((run) => (
        <rect
          // Une suite de pixels par ligne et par couleur : sa position l'identifie.
          key={`${run.x},${run.y}`}
          x={run.x}
          y={run.y}
          width={run.w}
          height={1}
          fill={flash ? '#ffffff' : palette[run.key]}
        />
      ))}
    </svg>
  );
}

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
