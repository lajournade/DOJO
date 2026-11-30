/**
 * Ce que les types de React et du DOM ignorent, et que l'application utilise. Fichier
 * de types seul : rien ne l'importe, TypeScript le lit par l'`include` de tsconfig.
 */

/** Une variable CSS passee en style : `--shake`, `--segment-count`… */
export type CssVariable = `--${string}`;

declare module 'react' {
  interface CSSProperties {
    // Une fusion d'interface n'accepte pas de `Record` : la signature d'index est requise.
    // oxlint-disable-next-line typescript/consistent-indexed-object-style -- voir ci-dessus
    [variable: CssVariable]: string | number | undefined;
  }
}

declare global {
  interface Window {
    /** Safari d'avant iOS 14.5 n'expose l'audio que sous ce nom. */
    webkitAudioContext?: typeof AudioContext;
  }
}
