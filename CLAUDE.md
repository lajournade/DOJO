# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

DOJO : suivi de musculation multi-joueurs, habillé en borne d'arcade pixel, pensé pour le pouce
sur iPhone 12 Pro. React 19 + TypeScript 7 servi par Vite (pas Next.js), API HTTP Node **sans
dépendance**, persistance dans un fichier JSON. Le code, les commentaires, les tests et le README
sont en français. Lire `README.md` avant toute modification du comportement métier, des données,
du déploiement ou de l'habillage : il documente précisément les règles (progression, reprise,
superset, séance libre, synchronisation, migrations). `docs/deploiement.md` couvre la production,
`docs/decisions.md` ce qui a été tranché et pourquoi : le lire avant de revenir sur un choix.
`docs/manuel-utilisateur.md` (captures dans `docs/manuel/`) décrit l'usage, cas d'usage `conops`
à l'appui : un changement visible par l'utilisateur le met à jour.

## Commandes

npm uniquement (`package-lock.json`), Node ≥ 24 (`.node-version`).

```bash
npm run check        # LA porte : format:check + lint + typecheck + test. Hook de pré-commit et CI.
npm run dev          # API (5180, node --watch) + Vite (5174, proxy /api) dans un seul terminal (scripts/dev.mjs)
npm run dev:api      # l'API seule avec redémarrage ; npm run dev:web : Vite seul
npm start            # l'API seule, sans surveillance (server/index.mjs)
npm run lint         # oxlint, règles typées (.oxlintrc.json) ; lint:fix corrige ce qui peut l'être
npm run typecheck    # tsc -b : src, tests, et server/shared/scripts en JSDoc (checkJs)
npm run format       # prettier --write . ; format:check pour vérifier
npm test             # vitest run --coverage ; échoue sous 98 % lignes/fonctions/instructions, 95 % branches
npm run test:watch   # vitest sans couverture
npx vitest run tests/conops/05-remplacer.test.tsx   # un seul fichier
npx vitest run -t "nom du test"                     # un seul test
make up | down | logs | ps | health | backup | import | check   # selfhost Docker (make seul = aide)
```

- Configuration dans `.env` (non commité, modèle `.env.example`) : lu par `server/index.mjs`
  (`process.loadEnvFile`, n'écrase pas l'environnement), `vite.config.ts` (cible du proxy = `PORT`),
  Compose et le Makefile. Le conteneur backend a sa configuration figée dans le `Dockerfile`
  (`PORT`, `HOST`, `DOJO_DATA`, healthcheck) ; `compose.yaml` n'y ajoute que `TZ`.
- Les ports de dev sont figés (`strictPort`) : 5174 est réservé à DOJO (5173 Comptes, 5175 Vigie).
- **Ne pas lancer `npm run build`** (ni `make up`, qui build dans Docker) pendant une itération :
  réservé à une demande explicite de validation du déploiement (`npm run serve` = build + serveur
  complet sur 5180 ; signaler qu'il a été exécuté). `npm run typecheck` vérifie les types sans
  compiler ; la CI compile et construit les images à chaque push.
- Selfhost : `Dockerfile` multi-étapes (`build`, `backend` sans node_modules, `frontend` Caddy
  statique), `compose.yaml` (seul `proxy` publie des ports ; données dans le volume nommé
  `dojo_data`), `deploy/Caddyfile`, `deploy/frontend.Caddyfile` (même politique de cache que
  `server/app.mjs`). Unité systemd de la pile : `deploy/sport-docker.service` (installée en
  `sport.service`). Sans Docker : `deploy/sport.service` (systemd utilisateur, Node sert API +
  `dist/`). Sonde : `GET /api/health`.
- Après une modification : `npm run check` (ou au minimum `npm run lint`, `npm run typecheck` et
  les tests pertinents), puis indiquer les commandes exécutées et leurs résultats. Ne jamais
  baisser un seuil ni exclure du code de la couverture pour faire passer un test.

## Méthode de travail

- **Un rendu visuel attendu se vérifie à l'écran**, pas seulement par des attributs dans les
  tests : couleur, position, état d'un contrôle… Lancer l'application et en prendre une capture
  (skill `run`) avant de déclarer le travail fini, sur la taille iPhone 12 Pro.
- **La documentation suit le code** : si un changement touche ce que décrit `README.md` ou un
  fichier de `docs/` (règle métier, donnée, déploiement, décision tranchée), le mettre à jour dans
  le même commit. Un choix arbitré en cours de route rejoint `docs/decisions.md`.
- **Réutiliser plutôt que dupliquer** : avant d'écrire une fonction, un calcul ou un bout de JSX,
  chercher s'il existe déjà ; s'il existe sous une forme presque adaptée, refactorer l'existant
  pour le partager plutôt que d'en recopier une variante.
- **Des noms proches signalent une logique commune** : plusieurs variables ou fonctions aux noms
  voisins (`familyByExerciseId` / `familyOf`, `week` / `earlier`…) appellent une vérification —
  c'est souvent la même donnée calculée deux fois, à factoriser, ou un même concept à nommer
  d'une seule façon.

## Workflow git

- Tout développement terminé doit être commit.
- Chaque commit message doit être en anglais avec un résumé en moins de 140 caractère et si besoin, une description plus longue

```bash
git commit -m "<résumé>" -m "<description longue>"
```

- Le hook `.githooks/pre-commit` (branché par `npm install` via `scripts/install-hooks.mjs`)
  lance `npm run check` : un commit rouge est refusé. Corriger plutôt que `--no-verify`.
- `.github/workflows/ci.yml` rejoue `npm run check`, puis `npm run build` et la construction des
  images `backend` et `frontend`.

## Architecture

### Modèle opérations partagées (le cœur)

Toute mutation est une **opération** `{ opId, type, payload }` appliquée à l'identique par le
client et le serveur via `shared/ops.mjs` (`applyOp`, `applyBatch` ; handlers `session.*`, `set.*`,
`program.*`, `exercise.*`, `user.*`, `log.*`). Le contrat de chaque opération est
`OpPayloads` dans `src/types.ts` ; `Op` en est l'union discriminée. Pour ajouter un comportement
qui modifie l'état : une entrée dans `OpPayloads` **et** son handler dans `shared/ops.mjs` (le
compilateur vérifie les deux) — jamais de mutation ad hoc côté client ou serveur. Un type
d'opération retiré garde son handler tant qu'une file d'appareil peut encore le porter
(`session.reorder`).

- `shared/journal.mjs` : ordre des séances (`compareLogs`), séance en cours (`currentSession`),
  dernier journal du jour, migration des anciens `liveSessions`. `shared/plan.mjs` : supersets et
  curseur (`supersetRange`, `groupCursor`, `resumeCursor`), utilisés par l'arène **et** par
  `session.resume`. `shared/entries.mjs` : lecture d'une série (`isDone`, `isAbandoned`,
  `secondsOf`…). `shared/muscles.mjs` : les seize muscles en six familles, et ce que chaque
  exercice y engage (principaux, secondaires). `shared/programs.mjs` : la famille de programme qui s'efface.
- Client : `src/store/state.ts` → `dispatch(type, payload)` (typé par `OpPayloads`) applique l'op
  localement sur une copie (nouvelle racine pour React), l'empile dans la file `localStorage`
  (`src/store/queue.ts`, repli mémoire si le stockage refuse d'écrire) et déclenche l'envoi.
  `dispatch` injecte d'office `userId` du joueur courant.
- `src/store/sync.ts` : `flush` envoie la file à `POST /api/ops` et ne l'oublie qu'au `200` ; un
  `422 { opId }` met l'op de côté (`dojo.rejected.v1`), renvoie le reste puis relit l'état ;
  `pull` relit `GET /api/state` et rejoue la file (y compris ce qui a été confirmé pendant la
  lecture) ; `startSyncDaemon` gère le hors-ligne (badge `hors ligne N`). `state.ts` ne dépend
  pas de `sync.ts` (injection via `setFlushScheduler`) pour éviter le cycle (`import/no-cycle`).
- Serveur : `server/app.mjs` (routes `/api/state`, `/api/ops`, `/api/export.csv`, `/api/health`,
  fichiers statiques de `dist/` ; codes 400/413/422/500 documentés en tête), `server/store.mjs`
  (chargement, migrations, `update` transactionnel : copie → écriture atomique tmp+rename →
  bascule ; sauvegarde quotidienne dans `backups/`, 14 conservées). L'idempotence repose sur
  `appliedOps` (5 000 derniers `opId`).

### Données

`data/sport.json` est la source de vérité en développement (hors git) ; en Docker, le volume
`dojo_data`. `scripts/seed.json` l'état initial ; `scripts/*.ops.json` des programmes rejouables
via `POST /api/ops`. La séance en cours est le dernier journal du joueur dont `endedAt` est nul
(`currentSession`) — il n'y a pas de table séparée de séances en cours. Le plan d'un journal est
figé : modifier un programme ne réécrit pas l'historique. Relations logiques :
`docs/sport-erd.mmd`.

### Client

- `src/router.ts` : routeur maison sur l'History API (`navigate`, `useRoute`), routes typées.
- `src/screens/` : Players (choix du profil) → Roster → PreFight/Arena (la séance) → Results ;
  History, Statistics, Program (bibliothèque et éditeurs, ouverte seulement depuis le profil),
  Profile (nom, thème, programme en cours, mensurations). Un écran trop gros se découpe dans
  un dossier à son nom : `arena/` (en-tête, bandeau, carte d'exercice, compteurs, actions,
  vues « séance libre » et « compléter une reprise », brouillon par joueur `scratch.ts`,
  calculs purs `figures.ts`) et `program/` (bibliothèque, éditeurs, champs).
- `src/store/session.ts` : cycle de vie de séance, briefing, remplacement/ajout ;
  `progression.ts` : double progression, détection `bloqué`, transposition Epley (le briefing et
  l'arène lisent le même `advise`) ; `volume.ts` : séries efficaces par muscle et par semaine
  (jauges `WeekVolume` du briefing et des résultats) ; `selectors.ts`, `programs.ts`,
  `statistics.ts`.
- `src/components/Buttons.tsx` : `HeaderButton` (retour, quitter, carte), `MainAction` (le
  grand bouton au pouce), `KeyButton` (touche secondaire) et `PrimaryButton` (touche qui
  engage) — les réutiliser plutôt que recopier leurs classes ; un composant ne reçoit pas de
  `className` (`react/forbid-component-props`), il expose des variantes.
- `src/fx/confirm.ts` : `confirmAction`, seul appel à `window.confirm`. `src/fx/combo.ts`,
  `elapsed.ts`, `frame.ts` : la logique et les hooks des composants vivent hors des fichiers de
  composants (rechargement à chaud, `react/only-export-components`). `src/store/players.ts` :
  le relais d'un joueur à l'autre. La file s'alimente par `queue.enqueue`.
- `src/format.ts` : seul endroit qui formate nombres et dates (`kg`, `decimal`, `formatDate`,
  `todayIso`…). `src/globals.ts` : types ajoutés à React/DOM (variables CSS, `webkitAudioContext`).
- `src/fx/` : audio, secousse, wake lock (repli vidéo), appui long ; `sprites.ts` décrit les
  combattants en texte (48 × 48, un caractère par pixel), rendus par `components/Sprite.tsx`.
  Les sprites sont générés par `scripts/pixelize.py` (voir README).
- Styles : Tailwind v4 + `src/styles/theme.css` ; CSS propre à un composant à côté du composant.

### Tests

Vitest hérite de `vite.config.ts`. Environnement Node par défaut ; les tests d'UI déclarent
`/** @vitest-environment jsdom */` en tête. `tests/support/setup.ts` complète jsdom.

- `tests/shared/`, `tests/server/`, `tests/client/store/` : logique, persistance, migrations,
  routes. `tests/server/index.test.ts` lance le vrai `node server/index.mjs` (port, fichier,
  SIGTERM). `tests/client/screens|components|fx/` : écrans et composants isolés.
- `tests/conops/` : un scénario métier par cas d'usage (01 à 23) ; monte `<App/>` sous jsdom
  contre le **vrai serveur** sur un port libre avec un `sport.json` temporaire. Utilitaires :
  `support/appareil.ts` (gestes : `clic`, `saisir`, `appuyerLong`, `appuyerBrievement`,
  `basculerAppareil`…), `support/serveur.ts` (relit le fichier), `support/fabrique.ts` (états de
  départ). `tests/fixtures/` : états figés pour les migrations.
- Un changement d'interface exige d'exécuter ou d'ajouter le scénario `conops` concerné ; un
  changement d'API, persistance, migration ou opération exige les tests `server/`, `shared/` et
  `client/store/` concernés. Un correctif arrive avec un test qui échouait sans lui.

### Qualité du code

- oxlint remplace ESLint : TypeScript 7 n'a pas d'API JavaScript, `typescript-eslint` ne peut pas
  s'y brancher. `.oxlintrc.json` active **toutes** les catégories (correctness, suspicious, perf,
  pedantic, style, restriction) et tous les plugins utiles (typescript typé, React Compiler et
  hooks, `jsx-a11y`, `import`, Vitest, unicorn, promise, node). Seules sont désactivées les
  règles contradictoires entre elles, contraires au modèle ou incompatibles avec Prettier —
  chacune avec sa raison en commentaire dans le fichier. Les tests n'assouplissent que ce qui
  leur est propre (mocks `async`, assertions sur du JSON, gestes séquentiels). Ne pas désactiver
  une règle sans écrire sa raison au même endroit. `npm run lint` échoue aussi sur une
  directive `oxlint-disable` devenue inutile (`--report-unused-disable-directives-severity`).
- `oxlint --fix` se relit : certains correctifs automatiques changent le sens (fusionner deux
  appels à une méthode `push` maison, changer un mock constructeur en flèche, mettre une
  majuscule à un identifiant dans un commentaire). Le typage et les tests l'attrapent.
- Complexité cyclomatique bornée à 20, fichiers à 400 lignes : on extrait un composant, un hook
  ou une fonction pure plutôt que de relever le seuil.
- Toute exception se justifie sur la ligne : `// oxlint-disable-next-line <règle> -- <raison>`.
  Un cast `as` vers un type plus étroit n'est admis qu'avec cette justification (données
  venues du réseau ou du disque, union corrélée) ; sinon, un garde de type.
- Pas de `!` (non-null assertion) dans le code applicatif, pas de `any`, pas de `setState`
  synchrone dans un effet ni de ref lue au rendu (utiliser `useEffectEvent`, une `key`, ou un
  calcul au rendu), tri et inversion non mutants (`toSorted`, `toReversed`, `findLast`).

## Invariants à préserver

- Aucune opération ne doit être perdue ou dupliquée hors ligne : mise à jour locale immédiate +
  file persistée ; opérations idempotentes (`opId`) ; le serveur n'accuse réception (`200`)
  qu'après écriture, et n'applique jamais une salve à moitié.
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
- Tout contrôle a un nom accessible (texte ou `aria-label`) ; un bouton-symbole (↑ ✕ +) porte un
  `aria-label` qui dit l'action.
- `Press Start 2P` uniquement pour des chaînes courtes **sans accent** ; tout le reste en
  `label-text` (Silkscreen). Tailles en multiples de 8 px (`text-p1` à `text-p5`), échelles de
  sprite entières. Aucune image binaire pour les combattants ; polices embarquées dans `public/fonts/`.
- Nouveau code en TypeScript (`.ts`/`.tsx`) ; `server/` et `shared/` restent en `.mjs` (exécutés
  par Node sans compilation), typés en JSDoc (`@import`, `@param`, `@returns`) et vérifiés par
  `tsc` (`checkJs`). Les types du modèle vivent dans `src/types.ts`.

## Revue de code — points prioritaires

1. perte ou duplication d'opérations lors d'une coupure réseau ;
2. confusion entre joueurs, ou entre séance en cours et historique ;
3. régression de reprise, abandon, remplacement, superset ou séance libre ;
4. régression mobile, accessibilité des contrôles, lisibilité des accents ;
5. tests absents pour un nouveau cas métier.
