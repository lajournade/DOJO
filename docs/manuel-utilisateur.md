# DOJO — manuel utilisateur

DOJO suit vos séances de musculation comme une borne d'arcade : chaque séance est un combat, chaque
série validée un coup porté. L'application se tient au pouce, sur téléphone, et note pour vous les
charges, les répétitions et le ressenti de chaque série ; elle en déduit ce qu'il faudra soulever
la fois suivante.

Ce manuel suit les cas d'usage vérifiés par les scénarios de `tests/conops/` (numérotés entre
crochets, par exemple **[02]**). Les captures ont été prises au format iPhone 12 Pro sur un jeu de
données de démonstration : deux joueurs, Ludo et Marie, qui suivent le programme *Full body*.

## Sommaire

1. [Installer l'application sur le téléphone](#1-installer-lapplication-sur-le-téléphone)
2. [Choisir son joueur](#2-choisir-son-joueur)
3. [Le dojo : choisir son combat](#3-le-dojo--choisir-son-combat)
4. [Le briefing](#4-le-briefing)
5. [L'arène : mener une séance](#5-larène--mener-une-séance)
6. [La progression : montée, blocage, nouveau cycle](#6-la-progression--montée-blocage-nouveau-cycle)
7. [Les imprévus en salle](#7-les-imprévus-en-salle)
8. [Le superset](#8-le-superset)
9. [Terminer, reprendre, abandonner](#9-terminer-reprendre-abandonner)
10. [La séance libre](#10-la-séance-libre)
11. [S'entraîner à deux](#11-sentraîner-à-deux)
12. [L'historique et l'export](#12-lhistorique-et-lexport)
13. [Les statistiques](#13-les-statistiques)
14. [Les programmes](#14-les-programmes)
15. [Sans réseau](#15-sans-réseau)
16. [Les gestes définitifs et leur confirmation](#16-les-gestes-définitifs-et-leur-confirmation)
17. [Lexique](#17-lexique)

---

## 1. Installer l'application sur le téléphone

Ouvrez l'adresse du dojo dans Safari (celle que vous a donnée la personne qui l'héberge), puis
**Partager → Sur l'écran d'accueil**. DOJO s'ouvre alors en plein écran, sans barre Safari, comme
une application.

Pendant une séance, l'écran reste allumé tout seul : inutile de toucher le téléphone entre deux
séries.

## 2. Choisir son joueur

**[01]** Au premier lancement, DOJO affiche le **select player** : un portrait par joueur, sans
compte ni mot de passe.

<p>
  <img src="manuel/01-select-player.png" width="260" alt="L'écran select player : les portraits de Ludo et Marie, et le bouton nouveau joueur">
  <img src="manuel/02-nouveau-joueur.png" width="260" alt="La saisie du nom d'un nouveau joueur, avec les boutons annuler et entrer">
</p>

- **Entrer** : touchez votre portrait. Le téléphone retient ce choix : aux ouvertures suivantes, le
  dojo s'ouvre directement sur votre profil.
- **Créer un joueur** : `+ nouveau joueur`, tapez un nom, puis `entrer`. `annuler` referme la
  saisie ; un nom vide n'est pas accepté.
- **Supprimer un joueur** : appui long sur son portrait, puis confirmation. Son journal est supprimé
  avec lui.

Le son est coupé au premier lancement ; l'icône de haut-parleur du dojo le rallume (et le recoupe).

### Votre profil [21]

Depuis le dojo, touchez le bandeau à votre nom (`profil`). C'est le **seul endroit** où se
choisissent le thème, la salle et le programme en cours, et le seul chemin vers la bibliothèque de
programmes.

<p>
  <img src="manuel/31-profil.png" width="260" alt="Le profil de Ludo : nom, thème bleu choisi, section programmes avec la carte Full body, taille 178 cm, poids 76,5 kg, date de naissance et âge">
</p>

- **Nom** : tapez le nouveau nom, il est enregistré au fil de la frappe. Un nom vide n'est pas
  accepté (`un nom est requis`) : l'ancien reste en place tant que le champ est vide.
- **Thème** : `bleu` ou `rose` change les couleurs de l'application pour vous seul. Le choix vous
  suit d'un téléphone à l'autre.
- **Salle** : `Basic-Fit` ou `aucune`. Les marques qui équipent la salle s'affichent dessous
  (Technogym) ; le catalogue ne vous propose alors que leurs machines, et le matériel
  sans marque (barres, haltères, bancs, tapis). Sans salle, toutes les machines.
- **Programmes** : votre programme en cours, seul. Touchez sa carte (`›`) pour ouvrir la
  bibliothèque ([§ 14](#14-les-programmes)) et en changer. Choisir un programme là-bas vous ramène ici ; le dojo
  affiche alors ses séances. Les autres joueurs gardent le leur.
- **Mensurations** : taille (cm), poids (kg, virgule acceptée) et date de naissance, dont l'âge se
  déduit à côté. Une valeur hors de portée (taille hors de 100 à 250 cm, poids hors de 20 à 300 kg,
  date à venir) est signalée en jaune et n'est pas enregistrée ; vider un champ efface le
  renseignement.

`← dojo` ramène au dojo : il n'y a rien à valider.

## 3. Le dojo : choisir son combat

Le dojo affiche votre **programme en cours** et ses séances.

<p>
  <img src="manuel/03-dojo.png" width="260" alt="Le dojo de Ludo : programme Full body, séance libre, tuiles des séances A et B, boutons historique, statistiques et programme">
</p>

- Chaque **tuile** (A, B…) indique le nombre d'exercices et de séries, la date de la dernière fois
  (`il y a 4 j`, `jamais joué`) et le tonnage soulevé ce jour-là. La tuile encadrée (elle clignote) est
  la séance jouée le moins récemment : la suggestion du jour, pas une obligation.
- **Séance libre** démarre une séance sans programme (voir [§ 10](#10-la-séance-libre)).
- Le bandeau à votre nom ouvre votre **profil** ; la touche `changer`, à côté, ramène au
  *select player*.
- En bas : **historique** et **statistiques**, en petits caractères pour tenir à deux par rangée.
  Les programmes s'ouvrent depuis votre profil.

Sans programme en cours, le dojo affiche `aucun programme` et invite à lancer une séance libre ou
à en choisir un depuis votre profil **[08]**.

## 4. Le briefing

**[02] [09] [10]** Toucher une tuile ouvre le **briefing** : l'annonce du combat. L'ouvrir n'engage
rien, `← retour` ramène au dojo sans avoir commencé de séance.

<p>
  <img src="manuel/04-briefing.png" width="260" alt="Le briefing de la séance A : 9 séries, 55 minutes, 2 montées, les jauges de la semaine par muscle ; squat +2,5 kg, développé couché bloqué">
</p>

On y lit :

- le nombre de **séries**, la **durée** estimée (mesurée sur vos séances précédentes, ou déduite du
  programme) et le nombre de **montées** du jour ;
- pour chaque exercice, dans l'ordre : séries, fourchette de répétitions et RIR visé, et la charge
  que l'arène vous proposera. Quand il y a un échauffement, les deux bouts de la rampe s'affichent
  (`60 à 100 kg`) : vous savez quoi charger sur la barre avant d'y être ;
- les étiquettes de progression : `+2,5 kg`, `+1 rep`, `bloqué`, `transposé`, `première fois`
  (expliquées au [§ 6](#6-la-progression--montée-blocage-nouveau-cycle)), et `superset A` quand
  deux exercices s'enchaînent ;
- **[22]** en tête de la liste, la **semaine** de chaque muscle : seize jauges rangées par famille
  sur deux rangées — pectoraux ; dos (dorsaux, trapèzes, lombaires) ; épaules (deltoïde avant,
  latéral, arrière) ; tronc (abdominaux) ; bras (biceps, triceps, avant-bras) ; jambes
  (quadriceps, ischios, fessiers, adducteurs, mollets) —, avec la bande de la
  progression 12–20 et un trait à 6. Le plein est ce que vous avez déjà fait cette semaine, les
  hachures ce que cette séance ajoutera ; `8` puis `+3` sous une jauge se lit « 8 séries
  efficaces, 3 de plus aujourd'hui ». Sans couleur : pas assez pour progresser ; jaune : le
  maintien ; vert : la progression. Le détail du calcul est au
  [§ 9](#9-terminer-reprendre-abandonner).

**FIGHT** lance la séance.

## 5. L'arène : mener une séance

**[02]** Après l'intro (« Round 1… FIGHT! »), vous entrez dans l'**arène**.

<p>
  <img src="manuel/05-intro.png" width="260" alt="L'intro du combat : le combattant face à la séance A, Round 1, FIGHT!">
  <img src="manuel/06-arene.png" width="260" alt="L'arène sur le squat barre : barres de vie, chrono, muscles, compteurs de charge et de répétitions, jauge IMPACT du RIR">
</p>

De haut en bas :

| Zone | Ce qu'elle montre |
|---|---|
| En-tête | `← quitter`, votre nom (et `1P`/`2P` quand vous êtes plusieurs), `exos →` (la liste des exercices de la séance) |
| Bandeau de combat | votre portrait, deux barres de vie — l'exercice (`EXO 1/3`), un segment par série, puis la séance (`P1-A`) — et le **chrono** de la séance, aussi haut que le portrait |
| Muscles | six tuiles, une par famille (`PECS`, `DOS`, `ÉPAULES`, `TRONC`, `BRAS`, `JAMBES`), avec un **point par muscle** à la couleur de son palier de la semaine : sans couleur sous 6 séries efficaces, **jaune** à partir de 6 (maintien), **vert** à partir de 12 (progression). La famille de l'exercice en cours est encadrée de blanc ; dessous, un segment par exercice de la séance qui la travaille. Toucher une tuile ouvre le panneau de ses muscles ([23]) |
| Exercice | le nom, en grand, puis des étiquettes à lire (votre record, `superset`, `montée`, `bloqué`) |
| Compteurs | **charge** (pas de 2,5 kg) et **répétitions**, avec la fourchette prescrite dans l'intitulé (`répétitions (8–12)`) |
| Touches | toutes sous les compteurs et de la même hauteur : `+ série`, `remplacer`, `historique ↗`, `conseil`, deux par rangée, puis `annuler la dernière` et `terminer` sur toute la largeur. Cette zone défile ; la jauge reste en place |
| Jauge de puissance | **IMPACT** : cinq segments, de `4+` à `0` répétitions en réserve ; en toucher un valide la série avec ce RIR. Le crochet `cible` marque le RIR visé |

### Valider une série

1. Réglez la charge et les répétitions réellement faites avec `−` et `+`. Un appui long accélère ;
   toucher le chiffre permet de le taper directement.
2. Touchez, dans la jauge **IMPACT**, le nombre de répétitions qui vous restaient en réserve (voir
   ci-dessous). La série est enregistrée, les barres de vie descendent, et l'arène passe à la
   série suivante avec les mêmes valeurs.

La série en cours se lit sur la barre de vie de l'exercice, dans le bandeau : un segment par
série prévue, et celui qui tombera au prochain coup bat.

Les séries enchaînées font monter un **combo**, annoncé par le libellé qui s'envole à chaque
coup (`good`, `great`, `perfect`), pour le plaisir. Le nom de l'exercice tient toujours sur une
ligne, à la plus grande taille possible : plus il est long, plus il est écrit petit.

### Le conseil et l'historique de l'exercice

<p>
  <img src="manuel/07-conseil.png" width="260" alt="Le conseil d'exécution du squat ouvert sous les touches de l'exercice, avant terminer : dos droit, talons au sol">
  <img src="manuel/08-historique-exercice.png" width="260" alt="L'historique du squat ouvert pendant la séance : courbe de charge maximale et séances précédentes">
</p>

- `conseil` affiche, juste sous sa touche, la consigne d'exécution saisie dans le programme ;
  `masquer` la referme.
- `historique ↗` ouvre la courbe et les séances précédentes de l'exercice, par-dessus l'arène ;
  `← retour` vous ramène exactement où vous en étiez.

### Le RIR, à chaque série

**[02]** Le bas de l'arène est une **jauge de puissance** : chaque série se valide en disant son
**RIR** (*reps in reserve*), combien de répétitions vous auriez encore pu faire. De gauche à
droite, `4+` (léger), `3` (facile), `2` (solide), `1` (limite) et `0` (échec) : plus il en restait
peu, plus la jauge est pleine et rouge. Un seul appui valide la série. Le crochet `cible` couvre
le RIR que vise le programme. Une série d'échauffement se dit `4+` : trop loin de l'échec, elle
ne compte pas dans le volume de la semaine. C'est le RIR de la série de travail qui décide de la
charge de la prochaine fois.

Un exercice chronométré, ou une série à 0 répétition (l'abandon), se valide d'un grand bouton.

<p>
  <img src="manuel/10-rir.png" width="260" alt="La jauge de puissance : cinq segments de 4+ à 0, le crochet cible sur le 2">
  <img src="manuel/15-finish-him.png" width="260" alt="La toute dernière série de la séance : la jauge devient FINISH HIM">
</p>

Sur la toute dernière série de la séance, **IMPACT** devient **FINISH HIM**.

### Les autres touches de l'arène

- **+ série** ajoute une série à l'exercice en cours, pour cette séance seulement.
- **annuler la dernière** retire la dernière série validée et y ramène, pour la refaire.
- **remplacer**, **exos →** : voir [§ 7](#7-les-imprévus-en-salle).
- **terminer** clôt la séance avec ce qui a été fait (voir [§ 9](#9-terminer-reprendre-abandonner)).

## 6. La progression : montée, blocage, nouveau cycle

DOJO relit la dernière séance où chaque exercice a été pratiqué et propose la charge du jour. Ce
n'est **toujours qu'une proposition** : il suffit de toucher un compteur pour l'écarter, et rien
n'est jamais baissé automatiquement.

### La double progression [09]

| La dernière fois | Aujourd'hui |
|---|---|
| RIR au moins égal à la cible **et** haut de la fourchette atteint | **+2,5 kg**, répétitions ramenées en bas de fourchette |
| RIR au moins égal à la cible, fourchette pas encore remplie | même charge, **une répétition de plus** |
| RIR 4 ou plus, bas de la fourchette atteint | **+2,5 kg** tout de suite : `trop léger, la série ne compte pas` |
| RIR sous la cible | à l'identique |

<p>
  <img src="manuel/09-power-up.png" width="260" alt="Le bandeau POWER UP +2,5 kg sur la série de travail du squat : RIR 2 ≥ cible 2, 12 reps atteintes">
</p>

Dans l'arène, la montée s'annonce par un bandeau **POWER UP** sur la série de travail (les séries
d'échauffement gardent leurs valeurs), puis par une étiquette `montée +2,5 kg` ou `montée +1 rep`
sur les séries suivantes. Toucher `−` ou `+` efface la proposition.

Une séance où le RIR n'a pas été saisi ne compte pas : elle est reconduite telle quelle.

### Bloqué, et la décharge [10]

Quand la série de travail reste **trois séances** à la même charge sans gagner une répétition, le
briefing marque l'exercice `bloqué` et l'arène ouvre un bandeau **STALLED** à sa première série.

<p>
  <img src="manuel/11-stalled.png" width="260" alt="Le bandeau STALLED sur le développé couché : même charge depuis 4 séances, bouton décharger à 67,5 kg">
</p>

**décharger à … kg** baisse de 2,5 kg les séries qui portaient cette charge, pour cette séance
seulement ; l'échauffement n'est pas touché. Sans rien toucher, le bandeau se referme de lui-même à
la série suivante et la charge reste la même.

### Le nouveau cycle [11]

Quand la fourchette de répétitions d'un exercice change (un nouveau programme, ou une fourchette
corrigée dans l'éditeur), la charge d'un travail à 8 répétitions ne vaut rien pour 5. DOJO **transpose** alors la charge à partir de votre dernier
RIR : 100 kg × 8 à RIR 2 donnent un maximum estimé de 133 kg, donc 107,5 kg pour 5 répétitions à
RIR 2. Le briefing compte ces exercices comme `transposés` et l'arène les annonce par
`nouveau cycle`. Toute la rampe d'échauffement est ajustée dans la même proportion. Dès la séance
suivante, la double progression reprend la main.

Sans RIR, rien n'est transposé ; l'arrondi se fait toujours vers le bas.

## 7. Les imprévus en salle

### La machine est prise : la liste des exercices [04]

`exos →` montre la séance entière : les exercices dans l'ordre prévu, une coche sur ce qui est
fini, `en cours`, `entamé` sur ce qu'on a laissé en route, et le compte des exercices restants.

<p>
  <img src="manuel/12-carte.png" width="260" alt="La liste des exercices de la séance : squat fini, développé couché en cours, rowing barre à faire, bouton + exercice">
</p>

- Touchez un exercice pour y aller. Un exercice entamé reprend à la série où vous l'aviez laissé.
- L'ordre du plan ne bouge jamais : un exercice terminé, l'arène revient d'elle-même sur le premier
  exercice non terminé, donc sur ce que vous avez sauté.
- Un exercice que vous ne ferez pas se laisse simplement de côté : `terminer` clôt la séance avec ce
  qui a été joué.

### La machine ne se libérera pas : remplacer [05]

**remplacer** ouvre le **catalogue** sur tout l'écran : une barre de recherche, puis chaque
exercice de votre salle avec l'étiquette cyan de sa **machine** et ses **muscles** — pastille
pleine pour les muscles principaux (un polyarticulaire en a souvent plusieurs : le squat travaille
quadriceps et fessiers), cerclée pour les secondaires ; une couleur par famille. Deux exercices peuvent porter le
même nom (« Curl biceps ») : la machine les distingue, et chacun a sa propre progression. Touchez
une ligne pour la choisir ; Entrée prend la première. `← retour` ou Échap referme sans rien
changer. Inutile de soigner la saisie : « developpe », « COUCHE dev » ou « devlope » retrouvent
« Développé couché », et la machine se cherche aussi (« curl poulie », « lat machine »). C'est le
même catalogue partout où l'on choisit un exercice (`+ exercice`, séance libre, reprise, éditeur
de programme).

Un exercice absent du catalogue se crée : tapez son nom, `+ créer « … »`, puis choisissez sa
machine dans la liste (rangée par famille : machines guidées, à disques, câbles, racks et poids
libres, cardio ; elle se filtre aussi). S'il existe déjà sous ce nom sur une autre machine, il en
reprend les muscles.

<p>
  <img src="manuel/13-remplacer.png" width="260" alt="Le catalogue plein écran ouvert par remplacer : recherche curl, trois Curl biceps sur Biceps Curl, Cable Tower et Dumbbells, chacun avec sa pastille biceps">
  <img src="manuel/32-choix-machine.png" width="260" alt="Le choix de la machine pour créer Curl biceps : les bancs filtrés par la recherche bench">
</p>

- Un exercice **déjà pratiqué** ramène son nombre de séries et sa charge de votre historique.
- Un exercice **créé** garde ce qui était au compteur (à corriger à la main) et entre au catalogue
  pour la prochaine fois.
- Le remplacement ne vaut que pour cette séance : le programme n'est pas modifié.

### Un exercice de plus [06]

Dans la liste des exercices (`exos →`), `+ exercice` ouvre le catalogue et ajoute l'exercice choisi en fin de séance (la touche **Ajouter un exercice** de l'arène fait de même), et l'arène y va tout de suite ; ce
que vous quittiez reste `entamé` et reviendra à son tour. Un exercice inconnu prend les valeurs par
défaut : 8 à 12 répétitions, RIR 2. Là encore, le programme n'est pas
modifié, mais le rab entre au journal comme le reste.

### Les muscles d'une famille, et leurs exercices [23]

Touchez une tuile de la barre des muscles (`DOS`, `JAMBES`…) : un **panneau** monte du bas de
l'écran avec ses muscles — pour le dos, dorsaux, trapèzes et rhomboïdes, lombaires. Chacun
porte son **compteur** de séries efficaces de la semaine, en grand, à la couleur de son palier
(`sous 6`, `maintien`, `progression`) ; les muscles de l'exercice en cours sont encadrés de
blanc. `✕`, le fond assombri ou Échap le referment.

Un muscle reste sans couleur et vous voulez le travailler ? Touchez-le dans le panneau : le
catalogue s'ouvre sur les seuls exercices qui le travaillent, **en principal** d'abord, puis
**en secondaire**. Touchez-en un : il s'ajoute en fin de séance et l'arène y va, comme avec
`+ exercice`. `toute la famille →`, en bas du panneau, cherche sur tous ses muscles ; `tous ✕`
retire le filtre pour revenir au catalogue entier, et la recherche reste possible dans la liste
filtrée. Si aucun exercice ne travaille ce muscle, tapez un nom pour le créer : il travaillera ce
muscle en principal. La barre fait de même en séance libre et quand vous complétez une séance.

<p>
  <img src="manuel/34-muscles-famille.png" width="260" alt="Le panneau du dos ouvert depuis la barre : dorsaux 6,5 en jaune (maintien), trapèzes et rhomboïdes 3, lombaires 0,5, puis toute la famille">
  <img src="manuel/33-par-muscle.png" width="260" alt="Le catalogue ouvert depuis les triceps : en principal, les dips et deux extensions triceps ; en secondaire, les développés couché, incliné et militaire">
</p>

### Abandonner un exercice [17]

Une douleur, un exercice impossible ? Mettez les **répétitions à 0** (touchez le chiffre et tapez
`0`) : le bouton principal devient **ABANDONNER L'EXERCICE**.

<p>
  <img src="manuel/30-abandon-exercice.png" width="260" alt="Répétitions à zéro : le bouton principal devient ABANDONNER L'EXERCICE">
</p>

L'exercice est marqué `abandonné` dans la liste des exercices, l'arène passe au suivant, et le bilan de fin de
séance compte les exercices abandonnés à part. `annuler la dernière` revient sur l'abandon.

## 8. Le superset

**[07]** Deux exercices voisins peuvent s'enchaîner en **superset** : l'arène alterne alors leurs
séries (traction, dips, traction, dips…) au lieu de les jouer bloc par bloc.

<p>
  <img src="manuel/17-superset.png" width="260" alt="L'arène sur la traction : étiquettes superset A et puis Dips">
  <img src="manuel/27-editeur-seance.png" width="260" alt="L'éditeur de la séance B : la barre jaune superset A relie traction et dips">
</p>

- Dans l'arène, l'étiquette `superset A` et `puis Dips` annoncent l'exercice suivant.
- **+ série** ajoute une série aux deux exercices de la paire ; **annuler la dernière** revient sur
  le partenaire si c'est lui qui vient d'être validé.
- La dernière série de la séance n'est pas forcément celle du dernier exercice de la liste.

Pour créer un superset, voir l'éditeur de séance au [§ 14](#14-les-programmes).

## 9. Terminer, reprendre, abandonner

### Le bilan

**[02]** La dernière série validée (ou **terminer**) mène à l'écran **YOU WIN** : tonnage,
répétitions, durée, les nouveaux records et un **rang** qui compare votre volume à la dernière fois
sur la même séance (S au-delà de +6 %, A à partir de +1 %, B jusqu'à −4 %, C en dessous).
Dessous, les jauges de la **semaine**, cette séance comprise. `continue` ramène au dojo.

**[22] Les séries efficaces.** Une série compte pour une sur chacun des muscles principaux de
l'exercice, pour une demie sur chacun de ses secondaires (le développé couché nourrit aussi
triceps et deltoïde avant ; le squat compte pour une sur les quadriceps **et** les fessiers). Encore faut-il qu'elle ait été menée près de l'échec : à **RIR 4 ou plus**
elle ne compte pas — c'est le cas de l'échauffement. Entre 6 et 30 répétitions, elle compte
pour une ; de 1 à 5 répétitions, pour trois quarts ; au-delà de 30, pour une demie. Par muscle
et par semaine, du lundi au dimanche : sous **6** séries efficaces, pas assez pour progresser ;
de 6 à 12, vous **maintenez** ; à partir de **12**, et jusqu'à 20, vous **progressez**.

<p>
  <img src="manuel/16-resultats.png" width="260" alt="L'écran YOU WIN : tonnage 5 840 kg, 84 répétitions, rang B, puis les jauges de la semaine, pectoraux et dos en vert">
</p>

### Reprendre une séance laissée en route [03]

Une séance interrompue (téléphone verrouillé, application fermée, page rechargée) n'est jamais
perdue. Au retour, le dojo affiche **CONTINUE ?** avec le nombre de séries déjà faites ; un appui
vous ramène à la série exacte où vous en étiez.

<p>
  <img src="manuel/18-continuer.png" width="260" alt="Le dojo avec le bandeau CONTINUE ? P1 · 1 série en cours">
</p>

### Abandonner une séance [03]

`← quitter` dans l'arène, puis confirmation : la séance est abandonnée et **rien n'entre au
journal**. Si vous répondez « Annuler », vous restez dans l'arène.

## 10. La séance libre

**[18]** **Séance libre**, depuis le dojo, démarre le chrono sans programme : vous ajoutez les
exercices au fur et à mesure.

<p>
  <img src="manuel/28-seance-libre.png" width="260" alt="La séance libre vide : ajoutez votre premier exercice, compteurs de la semaine sur les muscles, dos en vert, pectoraux, épaules et ischios en jaune">
  <img src="manuel/29-libre-exercice.png" width="260" alt="Une série de soulevé de terre roumain en séance libre, jauge VALIDER LA SÉRIE">
</p>

- Le catalogue s'ouvre de lui-même sur une séance vide : choisissez un exercice, ou créez-le sur
  sa machine. Refermé, il se rouvre par `+ exercice`.
- La première série reprend la dernière série connue de cet exercice (sinon 0 kg et 8
  répétitions) ; les suivantes reprennent les valeurs de la précédente.
- La jauge **valider la série** enregistre avec son RIR, comme en séance programmée, mais sans
  crochet `cible` ; il n'y a ni nombre de séries prévu ni proposition de charge.
- L'exercice continue tant que vous validez : pour passer au suivant, **Ajouter un exercice** ou
  **exos →**.
- **Ajouter un exercice** poursuit la séance ; **exos →** ou la liste des exercices déjà joués
  permettent d'y revenir (la numérotation des séries continue). Choisir à nouveau le même exercice
  le reprend aussi, sans doublon.
- **terminer** clôt la séance : elle rejoint l'historique et l'export sous le code `LIBRE`. Une
  séance libre terminée sans aucune série ne laisse aucune trace.

La barre des muscles est aussi précieuse ici : ses compteurs montrent ce que vous avez déjà
travaillé cette semaine, pour équilibrer la séance vers les muscles restés sans couleur — et
de son panneau, un muscle ouvre le catalogue sur ses exercices ([23]).

## 11. S'entraîner à deux

### Deux téléphones [14]

Chacun choisit son profil sur son téléphone. Les deux séances se mènent en parallèle sans jamais se
croiser : chacun garde son journal, ses charges et sa séance en cours. La **bibliothèque de
programmes** et le **catalogue d'exercices**, eux, sont communs : deux personnes peuvent suivre le
même programme avec leurs propres charges.

### Un seul téléphone [15]

Quand au moins deux joueurs existent, le **portrait** (en tête du dojo et dans le bandeau de
l'arène) devient un bouton : un appui passe au joueur suivant, sans écran intermédiaire.

<p>
  <img src="manuel/19-relais-marie.png" width="260" alt="Le dojo de Marie, en thème rose, après un appui sur le portrait">
  <img src="manuel/20-arene-2p.png" width="260" alt="L'arène de Marie, marquée 2P">
</p>

- Il mène là où en est l'autre joueur : son arène s'il a une séance en cours, sinon son dojo.
- Chaque arène se retrouve telle qu'on l'a laissée : la charge réglée mais pas encore validée, le
  combo, la série en cours.
- L'en-tête affiche `1P` ou `2P`, comme sur une borne.
- La touche `changer`, elle, ouvre toujours le *select player*. Le téléphone retient le dernier joueur
  affiché.

Seul dans le dojo, le portrait n'est qu'un dessin.

## 12. L'historique et l'export

**[13]** **historique**, depuis le dojo, a deux onglets.

<p>
  <img src="manuel/21-journal.png" width="260" alt="Le journal : séance P1-A du jour dépliée, tableau des séries par exercice, bouton reprendre la séance">
  <img src="manuel/22-par-exercice.png" width="260" alt="L'onglet par exercice : courbe de la charge maximale du squat sur cinq séances">
</p>

- **journal** : vos séances, de la plus récente à la plus ancienne, avec le tonnage et le nombre de
  séries. Un appui déplie ou replie une séance (série, valeur, charge, RIR). Un **appui long** la
  supprime, après confirmation ; un appui trop bref ne supprime rien.
- **par exercice** : choisissez un exercice (liste ou flèches) pour voir la courbe de la charge
  maximale par séance et le détail de chaque séance. Toucher la courbe affiche la valeur d'un point.
  Il faut au moins deux séances pour tracer une courbe.
- **exporter en csv**, en bas du journal, télécharge vos séries au format du tableur d'origine
  (utilisateur, programme, date, exercice, série, répétitions, durée, charge, RIR).

Seul votre journal apparaît : celui des autres joueurs n'est pas visible.

### Compléter la séance du jour [16]

La dernière séance du jour porte **REPRENDRE LA SÉANCE**. Si elle avait été menée à son terme,
l'arène s'ouvre sur **Compléter la séance** :

<p>
  <img src="manuel/23-completer.png" width="260" alt="L'écran Compléter la séance : + série par exercice, + exercice, terminer, clôturer la reprise">
</p>

- `+ série · <exercice>` ajoute une série à un exercice, `+ exercice` en ajoute un nouveau ;
- `annuler la dernière` retire la dernière série et la fait rejouer ;
- `terminer` ou `clôturer la reprise` referme la séance en gardant toutes ses séries : il n'y a
  toujours qu'une séance au journal, complétée.

Si elle avait été laissée en route, la reprise vous ramène à la série où vous en étiez. Quitter une
reprise la clôture en conservant ses saisies (la confirmation le rappelle).

## 13. Les statistiques

**[19]** **statistiques** compare, pour chaque exercice, la première et la dernière séance de la
période : par défaut les trente derniers jours.

<p>
  <img src="manuel/24-statistiques.png" width="260" alt="Les statistiques des trente derniers jours : gainage 45 s → 1:30, presse 140 → 150 kg, squat 92,5 → 100 kg">
</p>

- Les exercices qui **progressent** viennent en premier (flèche verte et gain), puis ceux qui
  **reculent**, puis ceux qui stagnent (`pas de progression`) ou n'ont qu'une séance
  (`pas assez de données`).
- Les exercices en durée (gainage) se lisent en secondes, puis en minutes et secondes au-delà d'une
  minute.
- Les champs **début** et **fin** changent la période. Une période à l'envers est refusée avec un
  message.

## 14. Les programmes

**[08]** La carte du programme, dans la section **programmes** de votre profil, ouvre la
**bibliothèque**
(`← profil` y ramène) : la liste des programmes. L'hypertrophie est la seule référence du dojo, il
n'y a pas de famille de programme à choisir.

<p>
  <img src="manuel/25-bibliotheque.png" width="260" alt="La bibliothèque : P2 Force 5x5 avec choisir ce programme, P1 Full body en cours, bouton créer un programme">
  <img src="manuel/26-editeur-programme.png" width="260" alt="L'éditeur du programme Full body : nom, code, séances A et B, ajouter une séance, dupliquer">
</p>

- **Créer** : `+ créer un programme`. Chaque exercice qu'on y ajoute part sur 8 à 12 répétitions à
  RIR 2 ; tout se corrige ensuite ligne à ligne.
- **choisir ce programme** en fait votre programme en cours (celui du joueur, pas celui des autres)
  et vous ramène au profil. Le programme suivi porte `en cours`.
- **Éditer** : touchez un programme pour changer son nom et son code, ajouter une
  séance (`+ ajouter une séance`) ou le **dupliquer**.
- **Supprimer** : appui long sur un programme, puis confirmation.

### L'éditeur de séance

Touchez une séance (A, B…) pour la composer :

- `+ ajouter un exercice` ouvre le catalogue pour la nouvelle ligne ; le nom d'une ligne (et sa
  machine, dessous) le rouvre pour changer d'exercice. Une ligne restée sans exercice ne
  s'enregistre pas ;
- pour chaque exercice : la **mesure** (répétitions ou durée en secondes), le nombre de **séries**,
  la fourchette **rep min / rep max**, le **RIR min / max** visé et un **conseil d'exécution**
  (affiché par `conseil` dans l'arène) ;
- `↑` `↓` changent l'ordre, `✕` retire l'exercice ;
- **⛓ enchaîner en superset**, entre deux exercices, les lie ; la lettre se pose seule
  (`⛓ superset A`). Toucher à nouveau la barre les sépare ;
- **enregistrer** valide ; revenir sans enregistrer ne change rien. **supprimer la séance**
  demande confirmation.

Modifier un programme ne réécrit jamais l'historique, ni une séance déjà commencée.

La bibliothèque est partagée : si deux personnes éditent le même programme en même temps, la
dernière à enregistrer l'emporte.

## 15. Sans réseau

**[12]** Une coupure (Wi-Fi, VPN, sous-sol de la salle) n'interrompt pas la séance : chaque série
est enregistrée sur le téléphone, et un badge **HORS LIGNE N** indique combien d'opérations
attendent d'être envoyées.

<p>
  <img src="manuel/14-hors-ligne.png" width="260" alt="L'arène avec le badge HORS LIGNE 2 dans l'en-tête">
</p>

- Tout part au serveur dès le retour du réseau, dans l'ordre, sans doublon. Toucher le badge relance
  l'envoi à la main.
- La file d'attente survit à un rechargement de la page ou à la fermeture de l'application.
- Avant de changer l'adresse du dojo sur le téléphone, attendez que le badge ait disparu.

## 16. Les gestes définitifs et leur confirmation

**[20]** Chaque geste qui efface quelque chose demande confirmation ; répondre « Annuler » ne
supprime et ne clôt rien :

| Geste | Où |
|---|---|
| Supprimer un joueur et son journal | appui long sur son portrait, *select player* |
| Supprimer une séance du journal | appui long sur la séance, historique |
| Supprimer un programme | appui long sur le programme, bibliothèque |
| Supprimer une séance du programme | `supprimer la séance`, éditeur de séance |
| Abandonner la séance en cours | `← quitter`, arène |
| Clôturer une reprise | `clôturer la reprise` ou `← quitter`, arène |

Supprimer un autre joueur que soi ne change pas le profil retenu par le téléphone.

## 17. Lexique

| Terme | Sens |
|---|---|
| **RIR** | *Reps in reserve* : les répétitions qui restaient en réserve à la fin de la série |
| **Fourchette** | le nombre de répétitions visé, par exemple 8–12 |
| **Série de travail** | la série la plus lourde, après l'échauffement ; c'est elle qui monte |
| **Série efficace** | une série menée près de l'échec (RIR 3 ou moins), comptée par muscle ; 6 par semaine pour maintenir, 12 pour progresser |
| **IMPACT** / **FINISH HIM** | la jauge qui valide une série / la toute dernière série de la séance |
| **POWER UP** | la charge proposée monte aujourd'hui |
| **STALLED** / `bloqué` | trois séances à la même charge sans gagner une répétition |
| **Décharger** | baisser la charge de 2,5 kg pour la séance en cours |
| `nouveau cycle` / `transposé` | charge recalculée pour la nouvelle fourchette de répétitions |
| `entamé` | exercice commencé puis laissé de côté |
| **Superset** | deux exercices dont les séries alternent |
| **Séance libre** | séance sans programme, code `LIBRE` au journal |
| `1P` / `2P` | le rang du joueur quand on se relaie sur un téléphone |
| **HORS LIGNE N** | N opérations attendent le retour du réseau |
