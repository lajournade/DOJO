# DOJO

Suivi de musculation en remplacement de l'onglet **Suivit 2** de `Sport 2026.xlsx`.
Pensé pour le pouce sur iPhone 12 Pro, habillé en borne d'arcade pixel : la séance est
un combat dont la barre de vie descend à chaque série validée, et le combattant s'y use —
frais au départ, kimono déchiré passée la moitié, poing levé à la fin.

Plusieurs joueurs, sans compte ni mot de passe : on choisit son profil à l'ouverture et le
téléphone s'en souvient. Les données vivent sur le PC, dans un fichier JSON.

Pour s'en servir : le [manuel utilisateur](docs/manuel-utilisateur.md), illustré écran par écran
(captures dans `docs/manuel/`).

## Démarrer

Après avoir cloné le dépôt, installez les dépendances (Node 24 ou plus, voir `.node-version`) :

```bash
npm install          # installe aussi le hook git de pré-commit (.githooks/)
```

Deux usages séparés, **une commande pour chacun** :

| Usage | Commande | Ce qui tourne |
|---|---|---|
| Développement | `npm run dev` (ou `make dev`) | API Node (5180, redémarre à chaque modification) + Vite (5174, rechargement à chaud) |
| Selfhost | `make up` (= `docker compose up -d --build --wait`) | proxy Caddy (seul port publié) → backend Node + frontend statique |

`make` sans argument liste les raccourcis (`up`, `down`, `logs`, `ps`, `health`, `backup`, `import`).

### Configuration : `.env`

```bash
cp .env.example .env   # facultatif : chaque valeur a un défaut
```

`.env` n'est jamais commité (`.gitignore`, `.dockerignore`) ; `.env.example` documente chaque
variable. Il est lu par l'API (`server/index.mjs`), par Vite (la cible du proxy `/api` suit
`PORT`), et par Compose et le Makefile (domaine, ports publiés). Partout, une variable déjà posée
dans l'environnement l'emporte sur `.env` : `DOJO_HTTP_PORT=18190 make up` publie bien sur 18190.
Le conteneur backend, lui, a sa configuration figée dans `compose.yaml` : les chemins de l'hôte
n'y entrent pas. DOJO n'a aujourd'hui aucun secret ; s'il en avait un, il irait dans `.env`.

### Développement local

```bash
npm run dev
```

Un seul terminal : `scripts/dev.mjs` lance l'API (`node --watch`, qui redémarre à chaque
modification de `server/` ou `shared/`) et Vite, préfixe leurs sorties `[api]` / `[web]`, arrête
l'autre si l'un tombe, et arrête les deux sur Ctrl-C (l'API termine l'écriture en cours avant de sortir).
Sans dépendance, comme le serveur. `npm run dev:api` et `npm run dev:web` lancent chaque moitié
séparément ; `npm start` lance l'API seule, sans surveillance.

Ouvrez `http://localhost:5174` sur le PC, ou `http://<ip-du-pc>:5174` sur un téléphone du même
réseau. Le front n'appelle que des chemins relatifs `/api/...` : Vite les transmet à l'API, donc
ni CORS ni URL de backend en dur.

Les ports de développement sont figés (`strictPort`) : Comptes tient le 5173, DOJO le 5174, Vigie le
5175. Si un port est déjà pris, le démarrage échoue au lieu de choisir silencieusement une autre
adresse. Le tableau complet est dans le README de `../Vigie`, qui surveille les trois.

`npm run serve` compile l'interface puis lance le serveur complet (API + `dist/`) sur le port 5180 :
c'est la validation locale d'un déploiement, pas une étape d'itération.

### Qualité : une seule porte

```bash
npm run check        # formatage, lint typé, types, tests + couverture : tout doit être vert
```

| Commande | Rôle |
|---|---|
| `npm run format` / `format:check` | Prettier (`.prettierrc.json`) ; données, sprites et Markdown exclus (`.prettierignore`) |
| `npm run lint` / `lint:fix` | oxlint : toutes les catégories, règles typées comprises ; chaque exception est commentée dans `.oxlintrc.json` |
| `npm run typecheck` | `tsc -b` : `src/`, `tests/`, et aussi `server/`, `shared/`, `scripts/` (JSDoc, `checkJs`) |
| `npm test` | Vitest et sa couverture, rouge sous les seuils de `vite.config.ts` |

`npm run check` est exactement ce que lancent le hook de pré-commit (`.githooks/pre-commit`,
branché par `npm install`) et la CI GitHub Actions (`.github/workflows/ci.yml`), qui compile en
plus l'interface et construit les deux images Docker. Un commit qui ne passe pas la porte ne
part pas.

Le lint est oxlint et non ESLint : TypeScript 7 (le compilateur natif) n'a plus d'API JavaScript,
et oxlint est le seul à en tirer des règles typées (`no-floating-promises`, `no-unsafe-*`,
`switch-exhaustiveness-check`…), en plus des règles React Compiler, hooks, accessibilité
(`jsx-a11y`), cycles d'imports et Vitest. Toutes les catégories sont actives ; ne sont coupées
que les règles contradictoires entre elles ou contraires au projet, chacune commentée dans
`.oxlintrc.json`. Une exception ponctuelle se justifie sur place :
`// oxlint-disable-next-line <règle> -- <raison>`.

`AGENTS.md` est un lien vers `CLAUDE.md` : un seul guide pour tous les agents de code.

## Selfhost avec Docker

Guide complet d'installation, de mise à jour, de sauvegarde et de dépannage :
[docs/deploiement.md](docs/deploiement.md). Les choix tranchés, et pourquoi : [docs/decisions.md](docs/decisions.md).

```
téléphone → proxy (Caddy) :80 / :443      seul conteneur qui publie des ports
               ├── /api/*  → backend:5180   API Node, sans dépendance
               └── /*      → frontend:8080  Caddy qui sert dist/ en statique
```

```bash
cp .env.example .env    # DOJO_SITE, ports publiés
make up                 # build + lancement ; `make ps` montre les healthchecks
make health             # {"status":"ok","rev":…} à travers le proxy
```

Démarrage avec la session (utilisateur *linger*), et `systemctl --user start|stop|status sport` :

```bash
cp deploy/sport-docker.service ~/.config/systemd/user/sport.service
systemctl --user daemon-reload
systemctl --user enable --now sport
```

L'unité ne fait que `docker compose up -d --no-build --wait` / `docker compose stop` : après une
modification du code, `make up` reconstruit les images.

Sur l'iPhone, ouvrez `http://<ip-du-pc>` (ou le domaine) → *Partager* → *Sur l'écran d'accueil* :
l'application s'ouvre alors en plein écran, sans barre Safari.

- `Dockerfile` : une recette multi-étapes. `build` compile l'interface (dépendances de dev,
  jamais livrée) ; `backend` ne contient que `server/`, `shared/` et le seed (pas de
  `node_modules`, tourne en utilisateur `node`) et porte sa configuration (`PORT`, `HOST`,
  `DOJO_DATA`) et son healthcheck ; `frontend` est Caddy avec `dist/`.
- `compose.yaml` : backend et frontend n'ont que `expose`, rien n'est publié sur l'hôte en dehors
  du proxy. Le proxy attend que le backend soit *healthy* (sonde `GET /api/health`).
- `deploy/Caddyfile` (proxy) et `deploy/frontend.Caddyfile` (statique : assets immuables un an,
  un asset absent en 404, le reste revalidé, routes de l'application repliées sur `index.html`
  — la même politique que `server/app.mjs`).
- `DOJO_SITE=:80` sert en http sur le réseau local ou le VPN. Avec un nom de domaine
  (`DOJO_SITE=dojo.example.fr`, ports 80/443 joignables), Caddy obtient et renouvelle le
  certificat HTTPS tout seul : le Wake Lock natif devient disponible sur Safari.

**Données** : le volume nommé `dojo_data` (monté sur `/data`) contient `sport.json` et ses
sauvegardes quotidiennes `backups/` (14 conservées). `make down` le conserve ; seul
`docker compose down -v` l'efface.

```bash
make backup                         # copie datée du volume dans ./backups/ (hors git)
make import                         # sauvegarde, puis remplace l'état par data/sport.json
make import FILE=chemin/vers.json   # … ou par un autre fichier
```

`make import` arrête le backend avant la copie : arrêté après, il réécrirait son état en
mémoire par-dessus le fichier importé.

**Changer d'adresse sur le téléphone** : le profil choisi et la file d'opérations hors ligne
vivent dans le `localStorage` de l'origine (`http://<ip>:<port>`). Avant de passer l'icône
d'accueil à une nouvelle adresse, vérifiez que le badge `hors ligne N` (ou `sync`) a disparu, ou publiez le proxy
sur l'ancien port (`DOJO_HTTP_PORT=5180`) pour garder la même origine.

## Selfhost sans Docker

Le serveur Node sert aussi `dist/` : un seul processus suffit, sans proxy.

```bash
npm ci && npm run build
mkdir -p ~/.config/systemd/user
cp deploy/sport.service ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user enable --now sport
```

Pour que le service tourne même session fermée : `sudo loginctl enable-linger $USER`.
Le service lit `.env` à la racine du dépôt. Les données restent dans `data/`.

## Accès à distance

Le serveur écoute sur toutes les interfaces : une fois le VPN monté, l'adresse du PC
sur le réseau VPN suffit. Rien d'autre à configurer.

En `http://`, Safari refuse le *Wake Lock* (contexte non sécurisé) : l'application
fonctionne pleinement — les données sont sur le serveur, l'écran reste allumé grâce au repli
vidéo, et la file d'opérations encaisse les coupures. Pour un vrai HTTPS, `tailscale serve`
suffit, sans changer une ligne de code. L'application n'a pas de *service worker* : son
interface se charge depuis le serveur, seule la saisie survit hors ligne.

## Données

| Chemin | Rôle |
|---|---|
| `data/sport.json` | source de vérité : joueurs, programmes, journaux, séances en cours |
| `data/backups/` | une copie datée par jour, les 14 dernières conservées |
| `data/backups/sport-v1-*.json` | l'état d'avant les profils, archivé une fois pour toutes |
| `scripts/seed.json` | état initial (programme P2 + historique importé du classeur) |
| `scripts/p3-full-body.ops.json` | le programme P3, rejouable : `curl -X POST localhost:5180/api/ops --data-binary @scripts/p3-full-body.ops.json` |
| `scripts/p4-full-body-machines.ops.json` | le programme P4, rejouable de la même façon |
| `scripts/p5-sara-saffari.ops.json` | le programme P5 inspiré de Sara Saffari : deux séances full body de ~60 min, priorité fessiers/jambes ; rejouable de la même façon |

Un fichier antérieur aux profils est converti au premier démarrage : tout ce qu'il contenait
revient à un joueur nommé *Joueur 1*, et le fichier d'origine est archivé sous `sport-v1-<date>.json` avant la moindre écriture.

Le journal `logs` contient toutes les séances dès leur démarrage. La séance en cours est
le dernier journal du joueur dont `endedAt` est nul (tri par `date`, puis `startedAt`).
`cursor` conserve la position exercice/série et `resumedAt` marque une réouverture.
La clôture renseigne `endedAt` en place, sans copier ni déplacer le journal ; le curseur
et la date de reprise sont conservés. L'historique, les suggestions de progression et
le CSV ne lisent que les journaux terminés. Une séance vide clôturée est supprimée.
Abandonner une nouvelle séance la supprime ; quitter une reprise la clôture en conservant
ses saisies, comme l'indique la confirmation dans l'arène.

Les anciens `liveSessions` sont intégrés au journal au chargement, en privilégiant la
séance ouverte lorsqu'une reprise et son ancien journal partagent le même identifiant.
Les journaux anciens sans heure de fin reçoivent leur date de séance dans `endedAt` :
la précision reste le jour, sans heure inventée ni durée calculée pour les imports.
Le fichier original est archivé dans `data/backups/sport-before-unified-journal.json`
avant écriture (ou dans l'archive v1 pour un fichier antérieur aux profils).
Les fixtures historiques restent inchangées pour vérifier ces migrations.

Le [schéma ERD](docs/sport-erd.mmd) décrit les relations logiques des tableaux imbriqués ;
il ne représente pas des contraintes SQL. Les références du journal sont historiques
et le plan y reste figé, même si le programme change ensuite.

Sauvegarder revient à copier `data/sport.json` (en Docker : `make backup`, voir plus haut). Le supprimer réinitialise
l'application à partir de `scripts/seed.json` au prochain démarrage.

Export au format du tableur d'origine : bouton **exporter en csv** dans l'historique,
ou `curl localhost:5180/api/export.csv`.

Supervision : `GET /api/health` répond `200 {"status":"ok","rev":…,"uptime":…}` quand l'état est
chargé, `503` sinon. C'est la sonde du healthcheck Docker ; Vigie peut l'interroger aussi.

Pour régénérer l'état initial depuis le classeur :

```bash
python3 scripts/extract-xlsx.py ~/Downloads/"Sport 2026.xlsx"
```

## Tests

```bash
npm test                                           # tout, avec la couverture et ses seuils
npm run test:watch                                 # en continu, sans couverture
npx vitest run tests/conops/05-remplacer.test.tsx  # un fichier
npx vitest run -t "nom du test"                    # un test
```

Vitest hérite de `vite.config.ts`, sans fichier dédié. La couverture est rouge sous **98 %** des
lignes, des fonctions et des instructions et **95 %** des branches ; ces seuils ne se baissent jamais, et
rien n'est exclu pour les tenir. Sont hors mesure, et seulement eux : `src/fx/sprites.ts` (des
pixels), `src/globals.ts` (des types), `src/main.tsx` et `server/index.mjs` (l'amorçage — ce
dernier vérifié de bout en bout dans un processus fils, que v8 n'instrumente pas).

Les tests tournent sous Node ; ceux qui rendent l'interface le disent en tête de fichier
(`/** @vitest-environment jsdom */`), et `tests/support/setup.ts` fournit à jsdom ce qui lui manque
(`matchMedia` en animations réduites, `confirm`, la vidéo du repli d'écran allumé). Quatre étages :

- **la logique, sous Node** — `tests/shared/` (les dix-huit opérations, l'idempotence, le refus
  d'une salve, le parcours du plan, la migration du journal), `tests/client/store/` (montée en
  charge, sélecteurs, muscles, curseur de séance, statistiques, file et synchronisation : 422,
  course entre lecture et envoi, stockage plein), `tests/server/` (persistance transactionnelle,
  migrations, sauvegardes, routes et CSV) ;
- **le vrai processus serveur** — `tests/server/index.test.ts` lance `node server/index.mjs` comme
  systemd ou Docker : port, fichier, sauvegarde du démarrage, écriture avant accusé, arrêt sur
  SIGTERM, seed d'un volume neuf ;
- **les écrans et composants, sous jsdom** — le compteur qui accélère, l'intro VS, le son et
  l'écran allumé avec des horloges factices ; le routeur ; l'historique et le bilan (rangs, records) ;
- **un scénario par cas d'usage de cette page, dans `tests/conops/`** — premier lancement, séance
  complète, reprise et abandon, machine prise, remplacer, ajouter un exercice, superset,
  bibliothèque, montée en charge, bloqué et décharge, transposition, réseau coupé, historique et
  export, multi-joueurs, deux joueurs sur un téléphone, reprendre depuis l'historique, abandon d'un
  exercice, séance libre, statistiques, changer d'avis devant une confirmation, profil, volume de la semaine, chercher un exercice par
  muscle. Chacun monte `<App/>` dans jsdom et parle au **vrai
  serveur**, lancé sur un port libre avec un `sport.json` temporaire ; `tests/support/appareil.ts`
  fait les gestes du pouce (`clic`, `saisir`, `appuyerLong`, `appuyerBrievement`,
  `basculerAppareil`…) et `tests/support/serveur.ts` relit le fichier pour vérifier ce qui a
  atterri. Les états de départ viennent de `tests/support/fabrique.ts`.

`tests/fixtures/` tient les deux états figés qui servent à la migration ; `data/` n'est jamais lu par
un test. Un correctif arrive avec le test qui échouait sans lui.

## Structure

```
server/     serveur HTTP sans dépendance, en .mjs typé par JSDoc :
              store.mjs (le fichier, les migrations, les mises à jour transactionnelles),
              app.mjs (l'API et les fichiers statiques), index.mjs (le port, les signaux)
shared/     ce que client et serveur exécutent à l'identique :
              ops.mjs (les opérations), journal.mjs (ordre des séances, séance en cours,
              migration), plan.mjs (supersets et curseur), entries.mjs (lecture d'une série),
              muscles.mjs (les muscles et ce que chaque exercice y engage),
              machines.mjs (salles, machines, et le passage aux machines),
              programs.mjs (la famille de programme qui s'efface)
public/     icône, manifeste, et les deux polices bitmap embarquées
src/        application React
  screens/     Players (le choix du profil), Roster (sélection de la séance), Arena (la
               séance), Results, History, Statistics, Program (la bibliothèque et ses éditeurs),
               Profile (nom, thème, salle, programme en cours, mensurations)
    arena/       les morceaux de l'arène, son brouillon par joueur et ses calculs purs
    program/     la bibliothèque, l'éditeur de programme, l'éditeur de séance, leurs champs
  components/  PreFight (le briefing d'avant-combat), FightIntro, barres de vie, compteurs,
               PowerUp et Plateau (ce qui monte, ce qui piétine), Buttons (les touches communes)
  store/       état, file d'envoi, synchronisation, sélecteurs, séance, progression, statistiques
  fx/          audio, secousse d'écran, écran allumé, appui long, confirmation, combo, chrono,
               titre tenu sur une ligne, animation des sprites, sprites du combattant
  format.ts    nombres et dates à la française — le seul endroit qui formate
  types.ts     le modèle, et le contrat de chaque opération (`OpPayloads`)
scripts/    dev.mjs (npm run dev), install-hooks.mjs (npm install), import du classeur, état
            initial, programmes rejouables, transcription d'images en sprites
deploy/     Caddyfile (proxy), frontend.Caddyfile (statique), unités systemd
Dockerfile, compose.yaml, Makefile, .env.example   selfhost et raccourcis
tests/      tests partagés, client, serveur, scénarios métier, utilitaires et fixtures
.githooks/, .github/workflows/   la porte de qualité, au commit et en CI
```

### Joueurs et programmes

L'écran d'accueil est un **select player** : une grille de portraits, un par joueur, sans
mot de passe. Le profil choisi est retenu par l'appareil, pas par le serveur — deux
téléphones peuvent donc mener deux séances en même temps sans jamais se croiser. Chacun
garde son journal, sa progression et sa séance en cours ; ce qui est commun, c'est le
catalogue d'exercices et la **bibliothèque de programmes**.

Deux personnes qui s'entraînent ensemble n'ont souvent qu'un téléphone : un appui sur le
**portrait** du combattant — dans le bandeau de l'arène comme en tête du dojo — passe au joueur
suivant, sans écran intermédiaire, et mène là où il en est : son arène s'il a une séance en cours,
le choix de la séance sinon. L'arène de chacun attend son retour telle qu'elle a été laissée —
la charge réglée mais pas encore validée, le combo, la décharge consentie, les annonces déjà
faites —, et le rang s'affiche en tête, `1P` ou `2P`, comme sur une borne. La touche `changer`,
elle, ouvre toujours le *select player* ; et l'appareil retient le dernier joueur affiché. Seul dans
le dojo, le portrait n'est qu'un dessin.

Le nom du joueur, en tête du dojo, ouvre son **profil** : son nom, son thème (`bleu` ou `rose`),
sa salle (qui borne le catalogue à ses machines), son programme en cours, et ce qu'il dit de
lui — taille, poids, date de naissance (l'âge s'en déduit). Le thème ne se choisit que là ; le *select player* ne fait que désigner qui joue. La section
**programmes** ne montre que le programme en cours, dans une carte qui est elle-même le bouton :
c'est le seul accès à la bibliothèque (l'accueil n'a plus de bouton *programme*), où `choisir ce
programme` ramène au profil, comme son retour `← profil`. Tout passe par `user.upsert` (fusion
partielle), au fil de la saisie, sans bouton enregistrer. Une saisie
implausible — taille hors de 100 à 250 cm, poids hors de 20 à 300 kg, date de naissance à venir ou
d'avant 1900, nom vide — est signalée et ne s'écrit pas ; un champ vidé efface le renseignement
(`null`). Ces champs sont optionnels : un état d'avant le profil se lit sans migration. Rien dans la
progression n'en dépend encore.

L'**hypertrophie** est la seule référence du dojo : il n'y a pas de programme « force » ou
« endurance ». Un exercice ajouté à un programme part sur **8 à 12 répétitions à RIR 2** ;
rien n'y est imposé, ces valeurs se corrigent ligne à ligne dans l'éditeur.

Deux exercices voisins peuvent être **enchaînés en superset** — un bouton entre les deux
lignes de l'éditeur, et la lettre du groupe se pose toute seule. L'arène alterne alors leurs
séries au lieu de les jouer bloc par bloc : traction, dips, traction, dips. Séparer les deux
exercices défait le superset : la lettre ne survit pas à la rupture, elle ne décrit rien
d'autre que le voisinage.

Une machine prise n'arrête pas la séance : dans l'arène, `exos →` ouvre la liste des exercices de la séance —
les exercices dans l'ordre prévu, une coche sur ce qui est fini, `entamé` sur ce qu'on a
laissé en route — et un appui sur un exercice y mène. L'ordre du plan ne bouge jamais : un
exercice terminé, le combat reprend sur le premier non terminé dans l'ordre prévu, c'est ce
qui ramène de lui-même sur ce qu'on a sauté. Un superset s'entre d'un bloc, un exercice entamé
reprend à la série où on l'avait laissé, et si la machine est toujours prise en y revenant, la
liste est là pour en choisir un autre. Un exercice qu'on ne fera pas se laisse simplement de
côté : `terminer` clôt la séance avec ce qui a été joué.

Et si la machine ne se libérera pas, `remplacer` met un autre exercice à sa place — pour
cette séance seulement, le programme n'en sait rien. Le **catalogue** s'ouvre alors sur tout
l'écran (voir *Salles et machines*) : une barre de recherche, et chaque exercice avec sa machine et
ses muscles. Un exercice déjà joué ramène son nombre de séries et sa charge de l'historique ; un
exercice créé là garde ce qui était au compteur, à corriger à la main.

Et un exercice de plus se glisse en fin de séance depuis cette liste : `+ exercice` ouvre le même
catalogue, et l'arène va tout de suite à l'exercice choisi — ce qu'on quittait reste `entamé` et
revient à son tour. Là aussi le programme n'en sait rien : le rab vaut pour cette séance, et entre
au journal comme le reste. Un exercice déjà pratiqué ramène ses séries et sa charge ; un inconnu
prend les valeurs par défaut (8 à 12 répétitions, RIR 2), à corriger au compteur.

Choisir un programme, dans la bibliothèque ouverte depuis le profil, le pose comme **programme en
cours** — celui du joueur, pas celui du dojo : deux personnes peuvent suivre le même sans partager
une seule charge.

### Salles et machines

Un exercice porte un **nom aussi simple que possible** — « Curl biceps », « Extension triceps »,
« Développé incliné » — et c'est sa **machine** qui le distingue : l'extension triceps à la poulie
haute seule ne se charge pas comme à la double poulie réglable. Deux exercices peuvent donc
partager un nom ; chacun garde son historique, sa progression et ses records. Une variante qui
change le mouvement reste un autre nom (le développé incliné n'est pas le développé couché).

Trois tables dans l'état (`shared/machines.mjs`) : les **salles** (`gyms`) et les marques qui les
équipent — Basic-Fit : Technogym —, les **machines** (`machines`), chacune avec le nom
qu'on lit dessus (en anglais, pour la reconnaître en salle), ses autres noms, sa marque et sa
famille (guidées, à disques, câbles, racks et poids libres, cardio), et pour chaque exercice son
`machineId`. Le matériel banal (barres, haltères, bancs, tapis) n'a pas de marque : on le trouve
partout. Le joueur choisit sa salle dans son profil (`gymId`) ; le catalogue ne lui montre alors
que les machines de ses marques, et le matériel sans marque.

Le **catalogue** s'ouvre sur tout l'écran partout où l'on choisit un exercice (remplacer, `+
exercice`, séance libre, reprise, éditeur de programme). Chaque ligne porte le nom, l'étiquette
cyan de la machine, et une pastille par muscle — pleine pour les principaux, cerclée pour les
secondaires, une couleur fixe par famille de muscles. La recherche est floue : ni majuscules, ni accents, ni
ordre des mots ne comptent, une faute de frappe passe, et elle lit aussi la machine et ses autres
noms (« curl poulie », « lat machine »). Entrée prend le premier résultat. `+ créer « … »` crée le
nom tapé, puis demande sa machine ; l'identifiant en dérive (`curl-biceps--preacher-curl-bench`),
si bien que deux téléphones qui le créent hors ligne tombent sur le même. Un homonyme lui prête
ses muscles et sa mesure — un curl reste un curl ; sans homonyme, un exercice créé depuis le
filtre d'un muscle (voir ci-dessous) travaille ce muscle en principal.

Le passage aux machines s'est fait une fois, au chargement d'un état qui n'avait pas encore de
`machines` (le fichier d'origine est archivé dans `backups/sport-before-machines.json`) :

- les salles et les machines entrent dans l'état, et chaque joueur déjà là va à Basic-Fit ;
- un exercice que personne n'avait jamais joué quitte le catalogue, avec les lignes de programme
  qui le prescrivaient (une lettre de superset restée seule s'efface) ;
- chaque exercice joué prend son nom simple et sa machine (`LEGACY_EXERCISES`) ; ceux qui étaient
  le même mouvement sur la même machine, saisis sous deux noms (`Lat machine` et `Vertical
  traction`, `Bench presss`…), se fondent en un seul : séries, plans figés et programmes suivent ;
- un exercice que la table ne connaît pas garde son nom, sans machine.

### Séance libre

Depuis l’accueil, **Séance libre** démarre le chrono sans programme, catalogue ouvert : choisissez
un exercice ou créez-le sur sa machine, puis validez les séries une par une. La première
saisie reprend la dernière série connue du joueur (sinon 0 kg et 8 répétitions), puis
chaque série reprend les valeurs de la précédente. Aucune progression automatique ni
nombre de séries prévu. Chaque série se valide par la jauge de RIR, sans crochet `cible`,
et l'exercice continue tant qu'on valide : on passe au suivant par **Ajouter un exercice** ou
`exos →`. Comme en séance
programmée, la barre des muscles affiche toujours les six familles et leurs seize muscles, même ceux qui n’ont
encore aucun exercice.

### Les muscles

Chaque exercice du catalogue engage un ou plusieurs **muscles principaux** et, souvent, des
**muscles secondaires** (`shared/muscles.mjs`, champs `primary` et `secondary` de l'exercice). Un
polyarticulaire a souvent plusieurs principaux : le squat travaille autant les quadriceps que les
fessiers, le soulevé de terre les fessiers, les ischios et les lombaires ; le développé couché
travaille les pectoraux, et en partie les triceps et le deltoïde avant. Un secondaire reçoit un
vrai stimulus (les lombaires sous un squat barre), pas un simple maintien (la poigne d'un rowing).

Le dojo suit **seize muscles**, en six familles :

| Famille | Muscles |
|---|---|
| Pectoraux | pectoraux |
| Dos | dorsaux, trapèzes et rhomboïdes, lombaires |
| Épaules | deltoïde antérieur, latéral, postérieur |
| Tronc | abdominaux |
| Bras | biceps, triceps, avant-bras |
| Jambes | quadriceps, ischio-jambiers, fessiers, adducteurs, mollets |

La table `EXERCISE_MUSCLES` classe chaque exercice connu par son identifiant ; les variantes d'un
même geste partagent leur engagement (`BENCH`, `ROW`, `PULL_UP`, `HINGE`…). Un exercice que la
table ne connaît pas (créé à la volée) prend les muscles d'un homonyme, ou celui d'où on l'a
cherché ; sinon il n'a pas de muscle et ne compte nulle part.

Dans l'arène, la barre des muscles montre **six tuiles, une par famille** : le pictogramme, le
nom, et un **point par muscle** à la couleur de son palier de la semaine — **sans couleur** sous 6
séries efficaces, **jaune** à partir de 6 (le maintien), **vert** à partir de 12 (la progression)
— ; les points rejouent un éclat à chaque série qui compte dans la famille. La famille de
l'exercice en cours a un cadre blanc, et sous chaque tuile un segment par exercice de la séance
qui travaille l'un de ses muscles en principal (clair : fini, blanc : en cours ; un exercice
qui en travaille deux n'y compte qu'une fois). Le calcul vit dans `src/store/muscleBar.ts`.

**Toucher une tuile** ouvre le panneau de la famille (`MuscleSheet`, un `<dialog>` qui monte du
bas de l'écran ; `✕`, le fond ou Échap le referment). Chaque muscle y porte son **compteur** : ses
séries efficaces de la semaine (voir ci-dessous), du lundi jusqu'à la série qui vient d'être
validée, au demi inférieur (`7,5`) pour ne jamais montrer un palier pas encore atteint. **Toucher
un muscle** ouvre le catalogue sur les exercices qui le travaillent : en principal d'abord, puis
en secondaire (un exercice principal sur l'un des muscles n'est pas répété en secondaire) ;
`toute la famille →` cherche sur tous ses muscles. Toucher un exercice l'ajoute en fin de séance,
comme `+ exercice` ; `tous ✕` retire le filtre. Il en va de même en séance libre et quand on
complète une séance depuis l'historique. Le briefing et les résultats gardent, eux, les seize
jauges, sur deux rangées de huit colonnes rangées par famille.

Les fichiers d'avant portaient des familles de mouvements (poussée horizontale, tirage
vertical…), puis huit muscles et un seul principal (`muscle`). Au chargement, un exercice sous
l'une de ces formes reçoit ses muscles de la table revue ; un exercice qu'elle ne connaît pas
garde ses anciens muscles, traduits (« ischios et fessiers » devient les deux, « dos » les
dorsaux, « épaules » le deltoïde latéral). L'état d'origine est archivé une fois
(`backups/sport-before-muscles.json`). Un exercice déjà sous la forme courante garde ses muscles,
même si la table en dit d'autres. Face à un serveur pas encore mis à jour, le client complète et
traduit de la même façon, sans rien écrire ; une opération d'un téléphone d'avant qui porte encore
`muscle` ne défait pas les principaux déjà posés.

### Volume de la semaine

L'hypertrophie est la seule référence du dojo, et son indicateur est le nombre de **séries
efficaces** reçues par chaque muscle dans la semaine (`src/store/volume.ts`). Sous **6**, le
volume ne suffit pas à progresser ; de 6 à 12, il **maintient** ; à partir de **12**, il fait
**progresser** — jusqu'à 20, au-delà le surplus ne rapporte plus guère. Une série compte pour
une sur chacun des muscles principaux de l'exercice et pour une demie sur chacun de ses secondaires,
pondérée selon ce qu'elle a été :

| Série | Poids |
|---|---|
| non jouée, ou abandon (0 répétition) | 0 |
| RIR 4 ou plus : trop loin de l'échec (l'échauffement) | 0 |
| 1 à 5 répétitions | 0,75 |
| 6 à 30 répétitions | 1 |
| plus de 30 répétitions | 0,5 |
| chronométrée | 1 |

C'est une heuristique tirée de la tendance des études — entre 6 et 30 répétitions près de
l'échec, l'hypertrophie est à peu près la même —, pas un coefficient scientifique. Les journaux
d'avant ne portent le RIR que sur la dernière série : une série sans RIR compte comme près de
l'échec, sauf si elle est plus légère que la série la plus lourde de l'exercice dans la séance
(c'était l'échauffement).

La semaine va du lundi jusqu'au jour, séances terminées du seul joueur. Le **briefing** montre
seize jauges, une par muscle, rangées par famille comme la barre de l'arène : l'acquis de la semaine en plein, et en hachures ce que la séance
ajoutera si elle est jouée comme prévue (les séries de chaque exercice au poids du bas de sa
fourchette, la cible de RIR supposée tenue ; une cible de RIR 4 ou plus n'ajoute rien). Les
**résultats** montrent la semaine, séance comprise. Les couleurs sont celles de la barre de
l'arène : sans couleur sous 6, jaune au maintien, vert en progression (et au-delà de 20) —
jamais rouge : moins de séries est un choix, pas un retard. La bande de fond marque 12 à 20, un
trait le seuil de 6. Le rang de fin de séance reste au tonnage.

**Ajouter un exercice** poursuit la séance ; **exos →** permet de revenir à un exercice
et de continuer sa numérotation. Sélectionner à nouveau le même nom le reprend aussi.
Seul **terminer** clôt la séance : elle rejoint l’historique et le CSV sous `LIBRE`,
et nourrit l’historique de chaque exercice. Une séance vide ne crée aucun journal.
La reprise et la synchronisation fonctionnent comme pour une séance programmée ;
une séance déjà en cours est reprise au lieu d’être remplacée.

### Habillage

Tout le dessin tient sur une grille de pixels : deux polices bitmap (Press Start 2P pour
les titres, Silkscreen pour le texte), des cadres crénelés en `box-shadow`, une palette
fixe, et un combattant décrit en clair dans `src/fx/sprites.ts` — un caractère par
pixel sur 48 × 48, rendu en `<svg>` par `src/components/Sprite.tsx`. Aucune image binaire.

Le combattant est un buste, coupé à la ceinture, et a trois états que la séance enchaîne :
**frais** jusqu'à la moitié des séries, **fatigué** ensuite (œil au beurre noir, kimono en
lambeaux, sang), **vainqueur** sur l'écran de résultats. Dans l'arène il tient en portrait
— tête et épaules — dans le bandeau de combat, à côté de ses deux barres de vie — l'exercice,
puis la séance — et du chrono de la séance, minutes et secondes écoulées depuis le premier
round, comme dans les jeux dont l'app emprunte l'habit ; il apparaît en buste entier à
l'intro et aux résultats. Il y a deux combattants, choisis par le rang du joueur (`fighter`
dans `sprites.ts`) : le héros au rang 0, **Lisa** au rang 1 — chignons, robe bleue, bracelets
à pointes —, le héros à nouveau ensuite. Chaque joueur porte le sien à ses couleurs —
ceinture ou robe, cheveux — par permutation de palette (`costume`), comme les costumes
alternatifs des jeux de combat ; le sang, lui, reste rouge.

La série en cours se lit dans le bandeau, sur la barre « exercice » : un segment par série
prévue, et celui qui tombera au prochain coup bat. Rien ne la répète sous le nom de
l'exercice. Le lecteur d'écran, lui, entend « série 2 sur 3 » (« série 4 » en séance libre,
où rien n'est prévu).

Les dessins ne sont pas faits à la main pixel par pixel : ils viennent d'images générées
(un personnage sur fond vert uni, style pixel art, gros aplats, contour noir) passées par
`scripts/pixelize.py`, qui cadre le sujet, le réduit à la grille et remplace chaque pixel
par la clé de la couleur la plus proche de la palette :

```bash
python3 scripts/pixelize.py scratch/chatgpt/default.png --name HERO_FRESH --preview /tmp/fresh.png
```

Le tableau imprimé se colle dans `sprites.ts` et se retouche là, en texte ; l'aperçu sert à
juger avant de coller. Deux retouches sont attendues à chaque fois : le sang sort en `b`
(rouge) et passe en `r`, puis la ceinture, noire sur les références, se peint en `b` — c'est
elle qui prend la couleur du joueur. Une référence qui sort de la palette — la robe bleue de
Lisa — passe ses couleurs en `--add d=284c92 --add D=0b1a55`, sous des clés à renommer en
collant (`d` → `b`, `D` → `B`) ; une image en pied se recadre au buste avant. L'image source
reste dans `scratch/`, hors git.

Les polices sont **embarquées dans `public/fonts/`** (sous-ensemble latin, 28 Ko en tout,
licence dans `OFL.txt`) : l'application ne demande rien au réseau une fois chargée.

Deux règles à tenir en modifiant l'interface :

- **Press Start 2P uniquement pour des chaînes courtes et sans accent** — un cadratin par
  glyphe, et ses capitales accentuées sont dessinées à hauteur de bas de casse
  (« RÉPÉTITIONS » y devient « RePeTITIONS »). Tout le reste passe par `label-text`.
- **Les tailles sont des multiples de 8 px** (`text-p1` à `text-p5`), comme les échelles
  de sprite (entières), sinon le rendu bave.

### Montée en charge

Chaque série se valide en disant son RIR : le grand bouton de l'arène est une **jauge de
puissance** de cinq segments — `4+`, `3`, `2`, `1`, `0` répétitions en réserve, du gris au rouge
plein —, et un seul appui porte le coup et note le RIR. Un crochet `cible` couvre la réserve
visée par le programme. Seuls un exercice chronométré et un abandon (0 répétition) se valident
d'un bouton, sans RIR. Les journaux d'avant ne portent le RIR que sur la dernière série d'un
exercice.

Le RIR ne dort pas dans le journal : celui de la série de travail — la dernière à en porter un —
fixe la charge proposée la fois suivante. À chaque exercice, le dojo relit la dernière séance où
il a été pratiqué et applique une double progression, en trois cas :

| La dernière fois | Aujourd'hui |
|---|---|
| RIR au moins égal à la cible, et haut de fourchette de reps atteint | **+ 2,5 kg**, reps ramenées en bas de fourchette |
| RIR au moins égal à la cible, fourchette pas encore remplie | même charge, **une répétition de plus** |
| RIR au moins égal à la cible, **RIR 4 ou plus**, bas de fourchette atteint | **+ 2,5 kg** tout de suite : trop léger, la série ne compte pas |
| RIR sous la cible | à l'identique |
| jouée **hors de la fourchette prescrite** | charge **transposée** par le 1RM estimé |

La troisième ligne suit le volume de la semaine (ci-dessous) : une série de travail menée à
4 répétitions ou plus de l'échec n'apporte rien à l'hypertrophie, remplir la fourchette à cette
charge ne servirait à rien.

Jamais de baisse automatique — mais plus jamais en silence non plus. Quand la série de
travail passe **trois séances** à la même charge sans gagner une répétition, le dojo le
constate : l'exercice porte un `bloqué` sur le briefing, et l'arène ouvre un bandeau
`stalled` à sa première série, avec un déchargement de 2,5 kg à un appui. Il constate et
propose, il n'applique rien : décharger reste un geste manuel, et la baisse consentie ne
vaut que pour la séance en cours — elle se reporte sur les séries suivantes de l'exercice
qui portaient cette charge, jamais sur son échauffement, et rien n'en est écrit au journal.
Les séances où le RIR a été oublié ne comptent pas : sans lui, une séance ne dit rien, ni
dans un sens ni dans l'autre.

La dernière ligne est le changement de fourchette — un nouveau programme, ou une fourchette
corrigée dans l'éditeur. Il ne se règle pas d'une séance sur l'autre : la charge d'un travail à
douze répétitions ne vaut rien pour six. Le RIR déjà saisi donne les répétitions restantes, donc un 1RM estimé par la
formule d'Epley, qu'on renverse vers la nouvelle fourchette — 100 kg × 8 à RIR 2 valent un
1RM de 133 kg, donc **107,5 kg pour 5 répétitions à RIR 2**. Le rapport obtenu s'applique à
toutes les séries de l'exercice, si bien que la rampe d'échauffement garde sa forme au lieu
qu'une série lourde saute seule. Le briefing compte ces exercices comme `transposés`, l'arène
les annonce en `nouveau cycle`, et dès la séance suivante — l'historique étant rentré dans la
fourchette — la double progression reprend la main.

Trois garde-fous, parce qu'une estimation reste une estimation : rien ne se transpose sans
RIR (les séances importées du classeur n'en ont pas, elles sont reconduites telles quelles),
rien au-delà d'une douzaine de répétitions à l'échec, où la formule extrapole plus qu'elle
n'estime, et l'arrondi tombe toujours **en dessous** — le compteur de l'arène monte d'un appui.

Le verdict ne touche que les séries qui portaient le poids de travail — l'échauffement
40 / 60 / 80 du squat garde ses valeurs, seule la série lourde monte. Et rien n'est imposé :
un appui sur le compteur suffit à revenir sur la proposition, qui s'efface alors du bandeau.

Rien de tout cela n'attend le premier coup pour se dire. Entre le choix de la séance
et la première série, le **briefing** annonce le combat : les exercices dans l'ordre, la
charge que l'arène proposera pour chacun — les deux bouts de la rampe quand il y en a
une (« 40 à 72,5 kg ») —, les montées du jour, et la durée. On sait quoi charger sur la
barre avant d'y être. L'écran ne fait que lire le même `advise` que l'arène : ce qui est
annoncé est ce qui sera servi, et l'ouvrir n'engage aucune séance. La durée vient des
séances déjà chronométrées quand il y en a, et du programme sinon — c'est le `min env.`
du bandeau.

### Synchronisation

Valider une série met l'état local à jour immédiatement, puis dépose une opération
dans une file persistée en `localStorage`. La file part vers `POST /api/ops` ; chaque
opération porte un identifiant, et le serveur ignore celles qu'il a déjà appliquées (il en
retient les 5 000 dernières : des mois de séances). Si le VPN tombe en pleine séance, la saisie
continue, un badge `hors ligne N` s'affiche, et tout remonte au retour du réseau.

Le serveur applique chaque salve à une copie de l'état, l'écrit sur le disque, puis seulement la
sert : sa réponse `200` vaut accusé d'écriture, et c'est alors seulement que le téléphone oublie
la salve. Un disque qui refuse d'écrire répond `500` — rien n'est appliqué, le téléphone renverra.
Une opération qu'un serveur ne sait pas appliquer (un téléphone resté sur une version plus
récente après un retour arrière, par exemple) est refusée avec son identifiant (`422`) : rien de
la salve n'est appliqué, le téléphone la met de côté dans `dojo.rejected.v1` au lieu de la
renvoyer indéfiniment, renvoie le reste, puis relit l'état du serveur. Si `localStorage` refuse
d'écrire (stockage plein), la file continue en mémoire le temps de la session.

Chaque opération porte le joueur qui l'a émise et ne touche que son sous-arbre : deux séances
menées en parallèle ne se marchent jamais dessus. La bibliothèque de programmes, elle, est
partagée — deux personnes qui éditent le même programme au même instant s'écrasent l'une
l'autre, dernier arrivé gagnant. Sur un dojo familial, c'est le compromis raisonnable.
