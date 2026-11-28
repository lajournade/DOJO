import { defineConfig } from 'vitest/config';
import { loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
  // Meme `.env` que l'API : le proxy suit son port, le front n'a aucune URL de backend en dur.
  const env = loadEnv(mode, process.cwd(), '');
  const api = `http://localhost:${env.PORT || 5180}`;

  return {
    plugins: [react(), tailwindcss()],
    server: {
      host: true, // accessible depuis l'iPhone sur le reseau / le VPN
      // Port fige : Comptes tient le 5173, et un glissement silencieux sur un port libre
      // changerait l'URL sous les pieds du telephone. Mieux vaut echouer bruyamment.
      port: 5174,
      strictPort: true,
      proxy: { '/api': api },
    },
    build: { target: 'es2022' },
    test: {
      // Node par defaut ; les tests qui rendent l'interface le disent en tete de fichier
      // (`@vitest-environment jsdom`), comme dans Comptes.
      environment: 'node',
      setupFiles: ['tests/support/setup.ts'],
      coverage: {
        provider: 'v8',
        include: ['src/**', 'shared/**', 'server/**'],
        // sprites.ts est un tableau de pixels, main.tsx et server/index.mjs de l'amorcage :
        // rien a y verifier, et ils fausseraient le seuil dans un sens ou dans l'autre.
        exclude: [
          'src/fx/sprites.ts',
          'src/main.tsx',
          'server/index.mjs',
          '**/*.test.*',
          '**/*.d.ts',
        ],
        thresholds: { lines: 80, functions: 80, branches: 80, statements: 80 },
      },
    },
  };
});
