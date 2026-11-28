# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

DOJO : suivi de musculation multi-joueurs, habillé en borne d'arcade pixel, pensé pour le pouce
sur iPhone 12 Pro. React 19 + TypeScript servi par Vite (pas Next.js), API HTTP Node **sans
dépendance**, persistance dans un fichier JSON. Le code, les commentaires, les tests et le README
sont en français. Lire `README.md` avant toute modification du comportement métier, des données,
du déploiement ou de l'habillage : il documente précisément les règles (progression, reprise,
superset, séance libre, migrations).

## Commandes

npm uniquement (`package-lock.json`).

```bash
npm run dev          # API (5180, node --watch) + Vite (5174, proxy /api) dans un seul terminal (scripts/dev.mjs)
npm run dev:api      # l'API seule avec redémarrage ; npm run dev:web : Vite seul
npm start            # l'API seule, sans surveillance (server/index.mjs)
npm run lint         # eslint .
npm test             # vitest run --coverage ; échoue sous 80 % (lignes, fonctions, branches, instructions)
npm run test:watch   # vitest sans couverture
npx vitest run tests/conops/05-remplacer.test.tsx   # un seul fichier
npx vitest run -t "nom du test"                     # un seul test
make up | down | logs | ps | health | backup | import   # selfhost Docker (make seul = aide)
```

- Configuration dans `.env` (non commité, modèle `.env.example`) : lu par `server/index.mjs`
  (`process.loadEnvFile`, n'écrase pas l'environnement), `vite.config.ts` (cible du proxy = `PORT`),
  Compose et le Makefile. Le conteneur backend a sa configuration figée dans `compose.yaml`.
- Les ports de dev sont figés (`strictPort`) : 5174 est réservé à DOJO (5173 Comptes, 5175 Vigie).
- **Ne pas lancer `npm run build`** (ni `make up`, qui build dans Docker) pendant une itération :
  réservé à une demande explicite de validation du déploiement (`npm run serve` = build + serveur
  complet sur 5180 ; signaler qu'il a été exécuté).
- Selfhost : `Dockerfile` multi-étapes (`build`, `backend` sans node_modules, `frontend` Caddy
  statique), `compose.yaml` (seul `proxy` publie des ports ; données dans le volume nommé
  `dojo_data`), `deploy/Caddyfile`, `deploy/frontend.Caddyfile`. Unité systemd de la pile :
  `deploy/sport-docker.service` (installée en `sport.service`). Sans Docker :
  `deploy/sport.service` (systemd utilisateur, Node sert API + `dist/`). Sonde : `GET /api/health`.
- Après une modification : `npm run lint` et les tests pertinents, puis indiquer les commandes
  exécutées et leurs résultats. Ne jamais baisser un seuil ni exclure du code de la couverture
  pour faire passer un test.

## Workflow git

- Tout développement terminé doit être commit.
- Chaque commit message doit être en anglais avec un résumé en moins de 140 caractère et si besoin, une description plus longue

```bash
git commit -m "<résumé>" -m "<description longue>"
```
```

```

## Architecture

### Modèle opérations partagées (le cœur)

Toute mutation est une **opération** `{ opId, type, payload }` appliquée à l'identique par le
client et le serveur via `shared/ops.mjs` (`applyOp`, `applyBatch` ; handlers `session.*`, `set.*`,
`program.*`, `exercise.*`, `user.*`, `log.*`). Pour ajouter un comportement qui modifie l'état, on
ajoute ou modifie un handler ici — jamais de mutation ad hoc côté client ou serveur.

- Client : `src/store/state.ts` → `dispatch(type, payload)` applique l'op localement sur une copie
  (nouvelle racine pour React), l'empile dans la file `localStorage` (`src/store/queue.ts`) et
  déclenche l'envoi. `dispatch` injecte d'office `userId` du joueur courant.
- `src/store/sync.ts` : `flush` envoie la file à `POST /api/ops`, `pull` relit `GET /api/state`,
  `startSyncDaemon` gère le hors-ligne (compteur `⇅ N`). `state.ts` ne dépend pas de `sync.ts`
  (injection via `setFlushScheduler`) pour éviter le cycle.
- Serveur : `server/app.mjs` (routes `/api/state`, `/api/ops`, `/api/export.csv`, `/api/health`,
  fichiers statiques de `dist/`), `server/store.mjs` (chargement, migrations, écriture atomique tmp+rename, sauvegarde
  quotidienne dans `data/backups/`, 14 conservées). L'idempotence repose sur `appliedOps`.
- `shared/journal.mjs` migre les anciens `liveSessions` vers le journal unifié ;
  `shared/exercise-families.mjs` définit les familles d'exercices.

### Données

`data/sport.json` est la source de vérité (hors git) ; `scripts/seed.json` l'état initial ;
`scripts/*.ops.json` des programmes rejouables via `POST /api/ops`. La séance en cours est le
dernier journal du joueur dont `endedAt` est nul (`currentSession` dans `shared/ops.mjs`) — il n'y a
pas de table séparée de séances en cours. Le plan d'un journal est figé : modifier un programme ne
réécrit pas l'historique. Relations logiques : `docs/sport-erd.mmd`.

### Client

- `src/router.ts` : routeur maison sur l'History API (`navigate`, `useRoute`), routes typées.
- `src/screens/` : Players (choix du profil) → Roster → PreFight/Arena (la séance) → Results ;
  History, Statistics, Program (bibliothèque et éditeurs).
- `src/store/session.ts` : curseur de séance, ordre du plan, supersets, remplacement/ajout ;
  `progression.ts` : double progression, détection `bloqué`, transposition Epley (le briefing et
  l'arène lisent le même `advise`) ; `selectors.ts`, `programs.ts`, `statistics.ts`.
- `src/fx/` : audio, secousse, wake lock (repli vidéo), appui long ; `sprites.ts` décrit les
  combattants en texte (48 × 48, un caractère par pixel), rendus par `components/Sprite.tsx`.
  Les sprites sont générés par `scripts/pixelize.py` (voir README).
- Styles : Tailwind v4 + `src/styles/theme.css` ; CSS propre à un composant à côté du composant.

### Tests

Vitest hérite de `vite.config.ts`. Environnement Node par défaut ; les tests d'UI déclarent
`/** @vitest-environment jsdom */` en tête. `tests/support/setup.ts` complète jsdom.

- `tests/shared/`, `tests/server/`, `tests/client/store/` : logique, persistance, migrations, routes.
- `tests/conops/` : un scénario métier par cas d'usage ; monte `<App/>` sous jsdom contre le **vrai
  serveur** sur un port libre avec un `sport.json` temporaire. Utilitaires : `support/appareil.ts`
  (gestes : `clic`, `saisir`, `appuyerLong`, `basculerAppareil`…), `support/serveur.ts` (relit le
  fichier), `support/fabrique.ts` (états de départ). `tests/fixtures/` : états figés pour les migrations.
- Un changement d'interface exige d'exécuter ou d'ajouter le scénario `conops` concerné ; un
  changement d'API, persistance, migration ou opération exige les tests `server/`, `shared/` et
  `client/store/` concernés.

## Invariants à préserver

- Aucune opération ne doit être perdue ou dupliquée hors ligne : mise à jour locale immédiate +
  file persistée ; opérations idempotentes (`opId`).
- Chaque opération est isolée par joueur (`userId`) : ne jamais toucher la séance d'un autre joueur.
  Le profil courant est retenu par l'appareil, pas par le serveur. Bibliothèque de programmes et
  catalogue d'exercices sont partagés (dernier arrivé gagnant).
- Les tests n'utilisent jamais `data/` : fichier temporaire et fixtures uniquement.
- Les changements de schéma préservent les migrations (`server/store.mjs`, `shared/journal.mjs`) et
  les archives existantes.
- Progression, transposition et décharge restent des **propositions** explicites et réversibles,
  jamais écrites automatiquement au journal ; jamais de baisse de charge automatique.
- Pas de nouvelle dépendance de production sans justification (le serveur reste sans dépendance).

## Règles d'interface

- Ergonomie au pouce : grands contrôles, retour immédiat, aucune dépendance au hover.
- `Press Start 2P` uniquement pour des chaînes courtes **sans accent** ; tout le reste en
  `label-text` (Silkscreen). Tailles en multiples de 8 px (`text-p1` à `text-p5`), échelles de
  sprite entières. Aucune image binaire pour les combattants ; polices embarquées dans `public/fonts/`.
- Nouveau code en TypeScript (`.ts`/`.tsx`) ; `server/` et `shared/` restent en `.mjs` avec `.d.ts`.

## Revue de code — points prioritaires

1. perte ou duplication d'opérations lors d'une coupure réseau ;
2. confusion entre joueurs, ou entre séance en cours et historique ;
3. régression de reprise, abandon, remplacement, superset ou séance libre ;
4. régression mobile, accessibilité des contrôles, lisibilité des accents ;
5. tests absents pour un nouveau cas métier.
