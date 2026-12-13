# Décisions

Ce qui a été tranché, et pourquoi — pour ne pas le rejouer. Le détail est dans les messages de
commit cités ; les règles qui en découlent sont dans `CLAUDE.md`.

## Données et synchronisation

- **Un accusé `200` vaut écriture sur le disque.** Le serveur applique chaque salve à une copie,
  l'écrit, puis la sert (`store.update`). Avant, un disque en échec répondait quand même `200` et
  le téléphone oubliait des séries jamais écrites. (`a439c09`)
- **Une opération refusée ne bloque pas la file.** Le serveur répond `422 { opId }` sans rien
  appliquer de la salve ; le client met l'opération de côté (`dojo.rejected.v1`), envoie le reste
  et relit l'état. C'est le cas d'un téléphone resté sur une version plus récente après un retour
  arrière. (`a439c09`)
- **5 000 identifiants d'opérations retenus** pour l'idempotence (400 auparavant) : des mois de
  séances, pour qu'une file renvoyée après une longue coupure ne se rejoue pas. (`a439c09`)
- **`session.reorder` garde son handler** alors que plus rien ne l'émet : une file d'avant peut
  encore en porter une, et une opération inconnue serait refusée.
- **Le filtre `pastOnly` de la progression reste**, bien que la vue d'un joueur ne contienne que
  des séances terminées : défense en profondeur, documentée par un test.

## Code et outillage

- **oxlint, pas ESLint.** TypeScript 7 (le compilateur natif) n'a pas d'API JavaScript :
  `typescript-eslint` ne peut pas s'y brancher, oxlint donne les règles typées. Toutes les
  catégories sont actives ; chaque exception est justifiée dans `.oxlintrc.json`, et une
  directive devenue inutile fait échouer le lint. (`a439c09`, `2dd57a0`, `f27361b`)
- **`server/` et `shared/` restent en `.mjs`**, exécutés par Node sans compilation, typés en JSDoc
  et vérifiés par `tsc` (`checkJs`). Les anciens `.d.ts` n'étaient lus par aucun import et
  divergeaient du code : supprimés. (`a439c09`)
- **Les grands écrans se découpent en dossier** (`screens/arena/`, `screens/program/`) plutôt que
  de relever les seuils de complexité (20) ou de taille de fichier (400 lignes). (`2dd57a0`)
- **Tailwind ne lit que `src/`.** Sans cette borne, le CSS dépendait des fichiers présents là où
  l'on compile (tests, docs, CI) : le build n'était pas reproductible. (`3007be6`)
- **La confirmation native** (`confirmAction`) protège chaque geste destructeur : accessible,
  toujours au premier plan, impossible à valider par mégarde au pouce.
- **Les seuils de couverture ne se baissent jamais** ; ils suivent ce qui est atteint (98 % des
  lignes, fonctions et instructions, 95 % des branches). Les branches restantes sont des gardes
  d'interface (animations, menus contextuels) ; une garde que le typage rend inutile se supprime
  plutôt que de se tester (`referenceSet` rend un `WorkSet`).

## Interface de séance

- **La barre des muscles compte les séries efficaces de la semaine.** Elle portait une pastille
  (grise : travaillé plus tôt dans la semaine, verte : validé dans la séance, jaune : en cours),
  qui disait *si* un muscle avait travaillé, pas *assez*. Chaque muscle porte désormais son
  compteur de séries efficaces, séance comprise, qui monte à chaque série validée ; sa couleur
  ne dit que le palier (sans couleur sous 6, jaune au maintien, vert à 12). Le muscle en cours
  perd son jaune pour un cadre blanc, et les segments des exercices passent au clair et au
  blanc : le jaune et le vert sont réservés aux paliers. (`5eea524`, puis ce changement)
  Depuis le passage aux familles, le compteur se lit dans le panneau de la famille ; la barre
  n'en garde que la couleur, un point par muscle.
- **L'arène calcule ce volume une fois** (`useMemo` sur le journal et la séance) et le passe à
  `MuscleProgress`, qui ne fait qu'afficher : l'arène se redessine 2,5 fois par seconde et le
  React Compiler n'est pas branché sur Vite.
- **La courbe d'un exercice part toujours de 0.** Partir du minimum faisait d'un passage de 25 à
  30 kg un saut sur toute la hauteur du graphique. Le haut de l'axe garde une marge pour
  l'étiquette du dernier point, et le repère du milieu s'arrondit à son ordre de grandeur
  (0 / 20 / 40 pour 30 kg, 0 / 70 / 140 pour 100 kg).
- **La série en cours est un round, montré par des voyants.** L'étiquette rouge `série 1/3` se
  perdait dans la rangée d'étiquettes, y changeait de place (deuxième ligne sous un superset),
  prenait le rouge réservé à l'action et à l'alerte, et répétait la barre « exercice » sous un
  autre chiffre (`série 1/3` contre `0/3`). Elle cède la place à `ROUND 2` et à ses voyants, à
  une place fixe au bout de la ligne de l'historique ; le segment de la barre qui tombera au
  prochain coup bat. Le voyant en cours est blanc, pas seulement battant : sans mouvement
  (réglage système), il se distingue encore des séries passées.
- **Le round et ses voyants quittent la carte d'exercice.** `ROUND 2` et ses voyants
  redisaient ce que montre déjà la barre « exercice » du bandeau (un segment par série prévue,
  celui en cours battant). La touche `historique ↗`, seule sur sa ligne, rejoint la rangée
  d'étiquettes, en tête. Le lecteur d'écran entend toujours « série 2 sur 3 », désormais porté
  par le bandeau.
- **Le titre de l'exercice tient sur une ligne, seul.** Le compteur `good hits` à sa droite lui
  volait de la largeur et le renvoyait à la ligne sur les noms longs (« Extension triceps corde
  nuque poulie haute »). Il disparaît de la carte : le combo reste annoncé par le libellé qui
  s'envole à chaque coup (`good`, `great`, `perfect`) et par le son. Le titre prend la plus
  grande taille de l'échelle (24, 16 puis 8 px) où il tient, mesurée à l'écran
  (`src/fx/fit.ts`), sans taille intermédiaire : Silkscreen n'est nette qu'à ses multiples de
  8 px. Ce qui déborde encore à 8 px finit en points de suspension. La hauteur de ligne reste
  celle de 24 px, pour que rien ne bouge en dessous d'un exercice à l'autre, et l'ombre suit la
  taille (`fight-shadow-fit`, 1/8 d'em) : fixe à 3 px, elle doublait chaque lettre à 8 px.
- **Toutes les touches de l'arène sous les compteurs, de la même hauteur.** `historique ↗` et
  `conseil` vivaient dans la rangée d'étiquettes, au-dessus des compteurs, en 8 px sur 20 px de
  haut, quand `+ série`, `remplacer` et `terminer` étaient dessous, en 16 px sur 40 : deux
  endroits et deux tailles pour un même genre de geste. Elles rejoignent la grille sous les
  compteurs, toutes à 48 px (la hauteur des touches d'en-tête) : l'exercice deux par rangée
  (`+ série`, `remplacer`, `historique ↗`, `conseil`), une touche seule prenant sa rangée
  entière, puis la séance sur toute la largeur (`annuler la dernière`, `terminer`) — à deux par
  rangée, `annuler la dernière` ne tient pas en 16 px. Le conseil s'ouvre entre les deux
  groupes, sous sa touche : sous `terminer`, il tombait hors de l'écran dans Safari. Les
  étiquettes (record, superset, montée, bloqué) perdent leur relief : à plat, elles se lisent
  et ne se prennent plus pour des touches. Leur rangée garde sa hauteur vide, pour que les
  compteurs ne sautent pas d'un exercice à l'autre.
- **Le titre monte jusqu'à 32 px.** Plafonné à 24 px, « Squat barre » n'occupait que la moitié
  de la largeur. Le palier 32 px (`p4`) s'ajoute en tête de `FIT_SIZES` ; la hauteur de ligne
  suit le plus grand palier (40 px). 48 px aurait rendu les noms courts démesurés et coûté
  16 px de hauteur de plus.
- **Le chrono a la hauteur du portrait.** Fixe à 56 px, la boîte flottait à côté d'un portrait
  de 78 px ; dans le bandeau, elle s'étire sur la rangée (`RoundClock fill`). Ailleurs (séance
  libre vide), elle garde sa hauteur propre.
- **`carte →` devient `exos →`.** « Carte » ne disait pas qu'on y trouve la liste des exercices
  de la séance. `exercices →` le disait, mais, hors ligne et à deux joueurs, ne laissait plus la
  place au nom à côté du badge `hors ligne` ; `exos` reprend le `EXO 1/7` du bandeau, juste
  dessous.
- **Le RIR se dit à chaque série, et c'est lui qui valide.** Saisi sur la seule dernière série,
  il ne disait rien des autres : impossible de savoir lesquelles étaient assez proches de
  l'échec pour compter dans le volume. Un sélecteur de plus à chaque série aurait ajouté un
  geste ; le bouton de validation devient donc une **jauge de puissance** à cinq segments
  (`4+` à `0`, du gris au rouge plein), dont un seul appui porte le coup et note le RIR. `4`
  vaut « 4 et plus » : au-delà, tout est trop léger. L'étiquette `rir 2` de la carte disparaît,
  le crochet `cible` de la jauge la remplace. Chronométré ou abandon : le bouton reste, sans RIR.
  En séance libre, le RIR ne clôt plus l'exercice (il le faisait quand il était facultatif) : on
  passe au suivant par `Ajouter un exercice` ou la carte.
- **La fourchette de répétitions se lit dans l'intitulé du compteur.** Elle apparaissait deux
  fois : en étiquette `8–12 reps` sous le titre, et en `cible 8–12` au coin du compteur.
  L'étiquette disparaît, l'indication `cible` aussi (et avec elle la prop `hint` de
  `BigStepper`) : le compteur s'intitule `répétitions (8–12)`, là où le pouce règle la valeur.
  En séance libre, sur un exercice chronométré ou sans fourchette, il reste `répétitions` ou
  `durée`.
- **La barre des muscles est toujours bord à bord.** Elle porte sa propre marge (zone sûre
  comprise) ; posée dans le `pad-x` de la séance libre et de « compléter la séance », elle
  perdait 2 × 16 px et les huit libellés se touchaient (`DELTSBICEPSTRICEP`).
- **Les jauges de la semaine défilent avec la liste du briefing.** Fixes sous les plaques, elles
  ne laissaient qu'un exercice et demi visible dans la zone utile de Safari (664 px sur un
  iPhone 12 Pro) ; en tête de la liste, elles se lisent en arrivant et cèdent la place au
  défilement.

- **La complétion d'un nom d'exercice est maison, et floue** (`src/store/search.ts`, d'abord dans
  `ExerciseNameField`, aujourd'hui dans le catalogue plein écran). Le `<datalist>` natif ne retrouvait pas « Développé » tapé « developpe » :
  sa comparaison dépend du navigateur et ignore au mieux la casse, jamais les accents. La recherche
  replie casse et accents (la forme de `slug`), accepte les mots dans le désordre, place un début de
  mot avant un milieu de mot, et tolère une faute (deux au-delà de six lettres, aucune sous quatre :
  au-dessous, tout ressemblerait à tout). Un choix remplit le champ sans valider : `✓` reste le geste
  qui engage.

## Conseils et volume

- **L'hypertrophie est la seule référence.** Les familles de programme (force, hypertrophie,
  endurance) ne faisaient que pré-remplir les fourchettes d'un exercice neuf, et un indicateur
  unique ne peut pas servir trois objectifs. Elles disparaissent : un exercice neuf part sur
  8–12 répétitions à RIR 2, et `goal` s'efface des fichiers et des files d'appareil
  (`withoutGoal`). La transposition reste : elle suit un changement de fourchette, quel qu'en soit
  le motif.
- **Des muscles, plus des schémas de mouvement.** Les huit familles (poussée horizontale, tirage
  vertical…) ne disaient pas quel muscle reçoit le travail, et c'est par muscle que se compte
  le volume d'hypertrophie. Chaque exercice a un muscle principal (une série y compte pour une)
  et des secondaires (une demie). Huit muscles, pour que la barre de l'arène garde ses huit
  tuiles et ses pictogrammes ; les mollets, absents du catalogue, n'y sont pas (revu depuis :
  seize muscles, voir plus bas). Les champs
  `muscle` et `secondary` sont plats sur l'exercice, pour que la fusion partielle
  d'`exercise.upsert` reste simple. Les pictogrammes s'écrivent en clair (`#` et `.`), comme
  les combattants, plutôt qu'en masques hexadécimaux.
- **Seize muscles en six familles, plusieurs principaux par exercice.** Les huit muscles
  confondaient ce qu'un programme doit distinguer : un dos travaillé en largeur (dorsaux) ou en
  épaisseur (trapèzes), l'avant de l'épaule (sollicité par chaque développé) et son côté ou son
  arrière (qu'il faut isoler), les fessiers et les ischios. Un muscle principal unique comptait
  le squat pour les seuls quadriceps. Un exercice porte désormais `primary` et `secondary`, deux
  listes ; une série compte pour une sur chaque principal. La table a été revue exercice par
  exercice ; un secondaire n'y figure que s'il reçoit un vrai stimulus (lombaires sous un squat
  barre, oui ; poigne d'un rowing, non), pour ne pas gonfler les compteurs. Les obliques restent
  dans les abdominaux : aucun exercice du catalogue ne les isole. Adducteurs et mollets entrent,
  faute de quoi leurs machines (Hip Adductor, Calf Raise) n'auraient nulle part où compter.
- **Dans l'arène, des familles, et leurs muscles dans un panneau.** Choix de l'utilisateur, après
  un premier essai à seize cases sur deux rangées : la barre montre six tuiles, une par famille,
  et toucher une tuile ouvre un panneau avec ses muscles. La tuile ne cumule pas les séries de
  ses muscles (huit séries de dorsaux et zéro de lombaires ne font pas « un dos à 8 ») : elle
  porte un point par muscle, à la couleur de son palier. Le compteur exact, qui montait dans la
  barre à chaque série, passe dans le panneau ; dans la barre, les points rejouent un éclat à
  chaque série qui compte dans la famille. Le panneau monte du bas, sous le pouce, et c'est un
  `<dialog>` ouvert sans `showModal` : le fond et Échap sont gérés à la main, comme le reste de
  l'arène. La barre reprend à peu près sa hauteur d'avant.
- **Le briefing et les résultats gardent les seize jauges.** Rien ne s'y touche, et la lecture
  d'un coup d'œil de toute la semaine y prime : deux rangées de huit colonnes, chaque famille sous
  un en-tête (pictogramme et nom) qui couvre ses colonnes ; une famille d'un seul muscle n'y garde
  que le pictogramme. Les pictogrammes passent aux familles (six) : à l'échelle 2 dans les tuiles
  de l'arène, à l'échelle 1 dans les en-têtes des jauges.
- **Une couleur par famille dans le catalogue, plus par muscle.** Seize couleurs ne se
  distingueraient plus ; la pastille dit la famille, son libellé (`DELT AV`, `TRAPÈZES`) le muscle.
- **Toucher un muscle cherche ses exercices, et les ajoute.** C'est la demande de l'utilisateur :
  le panneau d'une famille devient une entrée du catalogue, filtré sur le muscle (ou toute la
  famille), en principal puis en secondaire. Le geste ajoute en fin de séance, comme `+ exercice` — pas de
  remplacement, qui garde sa touche. Un exercice créé depuis un seul muscle le travaille en
  principal ; depuis une famille, il ne prend rien (une famille ne dit pas quel muscle).
- **Le reclassement écrase l'ancien muscle, pas les muscles déjà fins.** Un exercice sous l'ancienne
  forme (`muscle`) prend la table revue — c'est le but de la passe ; sous la forme courante, ses
  muscles priment sur la table, comme avant. L'état d'origine est archivé une fois
  (`sport-before-muscles.json`).
- **Le volume se compte en séries efficaces, pas en tonnage ni en densité.** Le tonnage
  avantage les charges lourdes et les exercices polyarticulaires, alors que l'hypertrophie est à
  peu près la même entre 6 et 30 répétitions près de l'échec. Les poids (0,75 / 1 / 0,5, 0 à
  RIR 4 et plus) sont une heuristique assumée. Pas de densité (séries par minute) : il aurait
  fallu horodater chaque série, pour un indicateur qui ne dit rien du stimulus.
- **Trois paliers par muscle : 6 pour maintenir, 12 pour progresser.** Sous 6 séries efficaces
  par semaine, le volume ne suffit pas à progresser ; de 6 à 10 il maintient ; de 10 à 20 la
  progression est réelle. Le vert ne s'allume pourtant qu'à **12**, choix explicite : il garde
  une marge sur le début de la progression. Une seule échelle pour la barre de l'arène, le
  briefing et les résultats ; au-delà de 20, le vert reste (la bande 12–20 montre le dépassement).
- **Le client pose lui-même les muscles d'un état qui n'en a pas.** L'interface de dev,
  branchée sur la prod par `.env`, recevait d'un serveur pas encore mis à jour des exercices
  sans muscles : tous les compteurs restaient à 0 quoi qu'on valide. `fetchState` les complète
  par `withExerciseMuscles`, la table de la migration ; rien n'est écrit ni envoyé, le serveur
  reste maître de ses données.
- **Les séries efficaces s'affichent au demi inférieur.** Une série de 1 à 5 répétitions vaut
  0,375 sur un muscle secondaire ; arrondi au plus proche, 11,75 s'affichait « 12 » sur un
  muscle encore jaune. Le chiffre ne dépasse jamais le palier atteint.
- **Les jauges de la semaine ne sont jamais rouges.** Sans couleur, jaune, vert : un muscle peu
  travaillé est un choix de programme, pas une faute, et le rouge est réservé à l'action et à
  l'alerte dans le dojo.
- **Le rang de fin de séance reste au tonnage.** Il compare la séance à la précédente du même
  programme, ce que les séries efficaces font mal (deux séances identiques font le même compte) ;
  le volume de la semaine a ses propres jauges, sous le bilan.
- **Une série de travail à RIR 4 et plus fait monter la charge tout de suite**, dès le bas de
  la fourchette : elle ne compte pas dans le volume, la répéter ne sert à rien. Comme les autres
  conseils, c'est une proposition au bandeau, jamais écrite au journal.

## Salles et machines

- **Un nom simple, la machine pour distinguer.** « Extension triceps à la poulie haute » et
  « Overhead extension » mêlaient le mouvement, l'accessoire et la machine dans le nom, et la même
  machine se retrouvait sous deux noms (`Lat machine`, `Vertical traction`). Un exercice porte
  désormais le nom le plus basique possible et un `machineId` ; deux exercices peuvent partager un
  nom. La charge se compare par exercice, donc par machine : 20 kg à la poulie seule et 25 kg à la
  double poulie ne se confondent plus. Une variante de mouvement (incliné, inversé, nuque) reste
  dans le nom.
- **Trois tables dans l'état, sans opération pour les éditer.** `gyms` (salle → marques),
  `machines` (nom, marque, famille) et `Exercise.machineId`, comme l'a demandé l'utilisateur. Le parc
  vient de `shared/machines.mjs` à la migration ; aucune opération ne l'édite encore (une seule salle
  connue). Le joueur choisit sa salle par `user.upsert` (`gymId`), sans nouvelle opération.
- **Le matériel banal n'a pas de marque.** Barres, haltères, bancs, racks et tapis portent
  `brand: null` : présents dans toute salle, ils restent proposés quelle que soit la marque. Les
  machines de la liste Basic-Fit sont des Technogym, la seule marque que déclare Basic-Fit.
- **Les noms des machines restent ceux qu'on lit dessus, en anglais**, avec leurs autres noms en
  recherche (`aka` : « Lat Machine », « haltères », « poulie »). C'est ce qui permet de reconnaître
  la machine en salle.
- **Le passage aux machines supprime ce qui n'a jamais été joué, programmes compris.** Choix de
  l'utilisateur, prévenu que P4 et P5 perdaient ainsi leurs lignes jamais jouées : un catalogue
  ne garde que des exercices qui ont un historique. Les identifiants des exercices gardés ne
  changent pas (la progression, les tables de muscles et les files d'appareil s'y réfèrent) ; seuls
  les doublons fondus disparaissent au profit de celui qui reste. Les correspondances de l'ancien
  catalogue sont des choix (le développé incliné « 30º » fondu dans celui aux haltères, l'extension
  triceps sur la poulie seule, les tractions assistées sur l'Assisted Chin / Dip) : elles se
  corrigent dans `LEGACY_EXERCISES` avant le déploiement, pas après.
- **Un exercice neuf a un identifiant dérivé de son nom et de sa machine**
  (`curl-biceps--preacher-curl-bench`) : deux téléphones hors ligne qui le créent convergent. Il
  emprunte muscles et mesure à un homonyme.
- **Le catalogue s'ouvre sur tout l'écran.** La cellule du titre et sa liste déroulante n'avaient
  pas la place d'afficher machine et muscles ; une page entière, recherche en tête, sert partout où
  l'on choisit un exercice. Chaque muscle a sa couleur fixe (le thème ne la change pas) : pastille
  pleine pour le principal, cerclée pour les secondaires. Le catalogue n'est pas en portail : il
  se rend au niveau de l'écran, hors de tout parent animé (`transform` casserait `fixed`).

## Profil

- **Thème et programme en cours se règlent depuis le profil, et nulle part ailleurs.** Les
  touches `bleu`/`rose` quittent le *select player* : un réglage personnel a une seule place,
  l'écran du joueur.
- **La bibliothèque ne s'ouvre que depuis le profil.** Le bouton *programme* de l'accueil
  disparaît ; la section **programmes** du profil montre le seul programme en cours, dans une carte
  qui ouvre la bibliothèque (pas de touche `changer` à côté : la carte suffit, et `changer` désigne
  déjà le *select player* sur l'accueil). Une première version listait toute la bibliothèque dans le profil et
  retirait `choisir ce programme` de la bibliothèque : trop long sur un téléphone, et deux écrans
  pour un même catalogue. `choisir ce programme` (carte et éditeur) y revient donc, et ramène au
  profil, comme le retour `← profil`.
- **Le nom ouvre le profil, `changer` devient une touche à part.** Le bandeau du dojo menait au
  *select player* ; le nom mène désormais au profil, et `changer` garde son libellé et sa cible.
- **Pas de nouvelle opération** : taille (`heightCm`), poids (`weightKg`) et date de naissance
  (`birthDate`) sont des champs optionnels de `User`, écrits par `user.upsert`. Absents ou `null` :
  inconnus — pas de migration.
- **Enregistré au fil de la saisie, sans bouton**, comme l'éditeur de programme. Une saisie qu'on
  ne retient pas (hors bornes, nom vide) reste affichée et signalée, sans rien écrire ; vider un
  champ efface la mesure. Le poids est un renseignement unique, pas encore un suivi dans le temps.

## Accueil

- **Les touches du bas passent à 8 px** (`KeyButton smallText`). En Press Start 2P à 16 px,
  `statistiques` débordait de sa demi-largeur sur un iPhone 12 Pro ; 8 px est le cran suivant de
  l'échelle, la police n'étant nette qu'à ses multiples de 8.

## Déploiement

- **La prod est la pile Compose du dépôt** (projet `dojo`, proxy publié sur 5180), démarrée par
  l'unité `deploy/sport-docker.service`. L'ancienne pile `dojo-prod` (SQLite) est arrêtée depuis le
  2026-11-28 ; ses données ont été vérifiées identiques à la prod le 2026-11-30.
- **L'environnement l'emporte sur `.env`** partout : serveur, Compose et Makefile. Le Makefile
  l'écrasait et le réexportait à Compose. (`e532e12`)
- **On répète avant de toucher la prod** : `deploy/repetition.yaml` lance une copie complète
  (projet, images, volumes, ports à part). Déploiement, retour arrière et commandes systemd y ont
  été répétés, puis l'aller-retour a été fait sur la prod. (`e532e12`, `bd3e4db`)
- **Pas de service worker** : l'interface se charge depuis le serveur ; seule la saisie survit
  hors ligne, par la file d'opérations.
