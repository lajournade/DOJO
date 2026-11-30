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
      host: true, // Accessible depuis l'iPhone sur le reseau / le VPN
      // Port fige : Comptes tient le 5173, et un glissement silencieux sur un port libre
      // changerait l'URL sous les pieds du telephone. Mieux vaut echouer bruyamment.
      port: 5174,
      strictPort: true,
      proxy: { '/api': api },
    },
    build: { target: 'es2022' },
    test: {
      // Node par defaut ; les tests qui rendent l'interface le disent en tete de fichier
      // (`@vitest-environment jsdom`).
      environment: 'node',
      setupFiles: ['tests/support/setup.ts'],
      coverage: {
        provider: 'v8',
        // Le detail ne montre que les fichiers incomplets, le resume suit ; html dans coverage/.
        reporter: [['text', { skipFull: true }], 'text-summary', 'html'],
        include: ['src/**', 'shared/**', 'server/**'],
        // `sprites.ts` est un tableau de pixels, globals.ts des types seuls, main.tsx et
        // server/index.mjs de l'amorcage. Ce dernier est verifie de bout en bout par
        // tests/server/index.test.ts, dans un processus fils que v8 n'instrumente pas.
        exclude: ['src/fx/sprites.ts', 'src/globals.ts', 'src/main.tsx', 'server/index.mjs'],
        // Des seuils qui ne se baissent jamais : un nouveau cas metier arrive avec son test.
        thresholds: { lines: 98, functions: 98, branches: 92, statements: 97 },
      },
    },
  };
});
