# Déployer et maintenir DOJO en production

Ce guide couvre l'installation en production sur le PC qui héberge DOJO, puis son entretien au
quotidien : mises à jour, sauvegardes, restauration, supervision et dépannage. Le développement
(`npm run dev`) est décrit dans le [README](../README.md).

## Vue d'ensemble

```
iPhone / navigateur ──► http://<ip-du-pc>:5180   (ou https://votre-domaine)
                              │
                     ┌────────▼────────┐   seul conteneur qui publie des ports
                     │  proxy (Caddy)  │   deploy/Caddyfile
                     └───┬─────────┬───┘
               /api/*    │         │   /*
            ┌────────────▼──┐  ┌───▼──────────────┐
            │ backend :5180 │  │ frontend :8080   │
            │ Node, sans    │  │ Caddy, dist/     │
            │ dépendance    │  │ en statique      │
            └──────┬────────┘  └──────────────────┘
                   │
           volume dojo_data → /data/sport.json + /data/backups/
```

| Élément | Fichier | Rôle |
|---|---|---|
| Images | `Dockerfile` | `build` compile l'interface ; `backend` = `server/` + `shared/` ; `frontend` = Caddy + `dist/` |
| Pile | `compose.yaml` | trois services, volumes nommés ; le healthcheck du backend vient de l'image |
| Proxy | `deploy/Caddyfile` | route `/api/*` vers le backend, le reste vers le frontend ; HTTPS automatique avec un domaine |
| Configuration | `.env` (modèle `.env.example`) | adresse servie, ports publiés ; jamais commité |
| Démarrage | `deploy/sport-docker.service` | unité systemd utilisateur qui lance et arrête la pile |
| Raccourcis | `Makefile` | `make` seul affiche l'aide |

Les données sont **uniquement** dans le volume Docker `dojo_data`. Le dossier `data/` du dépôt
sert au développement et n'est pas lu par la production.

## 1. Première installation

### Prérequis

- Docker et le plugin Compose (`docker compose version`), et le service Docker activé au
  démarrage : `sudo systemctl enable --now docker`.
- L'utilisateur dans le groupe `docker` (`groups` doit l'afficher), sinon l'unité systemd
  utilisateur ne peut pas piloter Docker.
- Le mode *linger*, pour que DOJO tourne même sans session ouverte :
  `sudo loginctl enable-linger $USER`.
- `make` et `git`. Node n'est pas nécessaire sur l'hôte : la compilation se fait dans Docker.

### Étapes

```bash
git clone <dépôt> ~/Projects/Sport && cd ~/Projects/Sport

cp .env.example .env
#   DOJO_HTTP_PORT=5180    l'adresse que le téléphone connaît déjà (http://<ip>:5180)
#   DOJO_SITE=:80          http sur le réseau local ou le VPN (voir « Accès » plus bas)

make up        # build, lancement, et attente que tout soit prêt ; une à deux minutes la première fois
make ps        # backend doit être « healthy »
make health    # {"status":"ok","rev":…}
```

Au premier démarrage, le volume est vide : le backend part de `scripts/seed.json`. Pour reprendre
des données existantes (un `sport.json` d'une autre installation ou une sauvegarde) :

```bash
make import FILE=/chemin/vers/sport.json
```

`make import` sauvegarde d'abord le volume dans `./backups/`, arrête le backend, copie le fichier,
puis relance le backend. Le fichier est migré automatiquement au chargement s'il vient d'une
version plus ancienne.

Pour que la pile démarre et s'arrête avec systemd :

```bash
cp deploy/sport-docker.service ~/.config/systemd/user/sport.service
systemctl --user daemon-reload
systemctl --user enable --now sport
```

L'unité ne fait que `docker compose up -d --no-build --wait` et `docker compose stop`. Elle ne
reconstruit jamais les images : c'est le rôle de `make up`.

### Sur le téléphone

Ouvrez `http://<ip-du-pc>:5180` dans Safari → *Partager* → *Sur l'écran d'accueil*. Choisissez son
profil : le téléphone s'en souvient.

> Le profil choisi et la file des opérations faites hors ligne sont rangés dans le navigateur,
> **par adresse** (`http://<ip>:<port>`). Changer de port, d'IP ou passer à un domaine revient à
> repartir d'un navigateur vierge. Avant un tel changement, vérifiez que le badge `hors ligne N` est absent
> ou à zéro sur chaque téléphone, puis recréez l'icône d'accueil avec la nouvelle adresse.

## 2. Accès

| Cas | `.env` | Remarques |
|---|---|---|
| Réseau local ou VPN, en http | `DOJO_SITE=:80`, `DOJO_HTTP_PORT=5180` | configuration actuelle ; Wake Lock remplacé par le repli vidéo |
| Domaine public, en HTTPS | `DOJO_SITE=dojo.example.fr`, `DOJO_HTTP_PORT=80`, `DOJO_HTTPS_PORT=443` | les ports 80 et 443 doivent être joignables depuis Internet ; Caddy obtient et renouvelle le certificat |
| HTTPS via Tailscale | inchangé | `tailscale serve --bg 5180` publie `https://<machine>.<tailnet>.ts.net` sur le tailnet seulement |

Ne publiez jamais le backend ou le frontend directement : seul le proxy expose des ports.
DOJO n'a pas de comptes ni de mots de passe ; une exposition sur Internet donne l'accès à
toutes les données à quiconque connaît l'adresse. Préférez le VPN ou Tailscale.

Après une modification de `.env` : `make up` (Compose recrée le proxy avec les nouveaux ports).

## 3. Mettre à jour l'application

Ce qui arrive sur `main` a passé la même porte que chaque commit (`npm run check` : formatage,
lint typé, types, tests et couverture), puis la CI GitHub Actions a compilé l'interface et
construit les deux images. Sur l'hôte, il ne reste qu'à récupérer et reconstruire :

```bash
cd ~/Projects/Sport
make backup            # filet de sécurité avant toute mise à jour
git pull
make check             # facultatif sur l'hôte (Node et npm install) : la CI l'a déjà passé
make up                # reconstruit les images et recrée les conteneurs modifiés
make health
```

- La coupure dure quelques secondes. Les téléphones n'en souffrent pas : chaque série validée est
  enregistrée localement, mise en file, et renvoyée dès que le serveur répond (nouvel essai
  automatique, et au retour du réseau). Les opérations sont idempotentes : un renvoi ne crée
  jamais de doublon.
- Chaque salve est écrite sur le disque avant d'être confirmée au téléphone : à l'arrêt, le
  backend reçoit `SIGTERM`, termine l'écriture et les requêtes en cours, puis sort
  (`stop_grace_period: 15s` ; au-delà de 10 s, il s'arrête de lui-même).
- Si la mise à jour change le format des données, la migration s'applique au premier
  démarrage et archive l'ancien fichier dans `/data/backups/`.
- Les images sont étiquetées `dojo-backend` et `dojo-frontend` : `make up` remplace les
  précédentes. Faites le ménage de temps en temps : `docker image prune`.

### Revenir en arrière

```bash
git log --oneline              # repérer le dernier commit sain
git checkout <commit>
make up
```

Un téléphone qui a gardé la version récente peut envoyer une opération que l'ancienne ne
connaît pas : le serveur la refuse (`422`) sans rien appliquer de la salve, et le téléphone la
met de côté (`dojo.rejected.v1` dans son navigateur) pour envoyer le reste — rien ne se bloque.

Les migrations ne vont que dans un sens. Si la version récente a migré les données, l'ancienne
version peut ne pas les relire : restaurez alors la sauvegarde faite avant la mise à jour
(`make import FILE=backups/<date>/sport.json`). Revenez ensuite sur la branche :
`git checkout main`.

### Répéter avant de toucher la prod

Une mise à jour ou un retour arrière se répète d'abord sur une copie des données, dans une pile
à part : projet `dojo-rep` (ses propres conteneurs et volumes), images `dojo-rep-*` (les images
de la prod ne bougent pas) et ports libres. Rien n'y touche `dojo_data` ni le port de la prod.

```bash
export DOJO_HTTP_PORT=18190 DOJO_HTTPS_PORT=18443      # l'environnement l'emporte sur .env
C="docker compose -p dojo-rep -f compose.yaml -f deploy/repetition.yaml"
make up COMPOSE="$C"                                    # la version à essayer
$C cp backups/<date-heure>/sport.json backend:/data/sport.json && $C restart backend
make health COMPOSE="$C"                                # puis comparer /api/state à la prod
# Retour arrière : la même chose depuis un `git worktree add <dossier> <commit>`.
$C down -v && docker rmi dojo-rep-backend dojo-rep-frontend   # démontage (volumes dojo-rep_* seulement)
```

Répété le 2026-11-30 sur une copie de la prod : nouvelle version, retour à `c7ebc5e`, retour à
`main`, puis les commandes de l'unité systemd (`stop`, puis `up -d --no-build --wait`). Les
données sont restées identiques à chaque étape.

Le même aller-retour a ensuite été fait sur la prod elle-même (2026-11-30, `make backup`,
`git checkout c7ebc5e && make up`, puis `git checkout main && make up`) : état identique avant et
après, et fichiers servis identiques octet pour octet à un build de `HEAD`. Pour le vérifier
soi-même après un déploiement :

```bash
npx vite build --outDir /tmp/dist-head && docker cp dojo-frontend-1:/srv /tmp/srv-prod
diff -r /tmp/dist-head /tmp/srv-prod && echo "frontend servi = HEAD"
```

Le build est reproductible : Tailwind ne cherche ses classes que dans `src/`.

## 4. Sauvegardes

### Ce qui se fait tout seul

Le backend copie `sport.json` dans `/data/backups/sport-AAAA-MM-JJ.json` au démarrage, puis
vérifie toutes les 6 heures : une copie par jour, les 14 dernières conservées. Ces copies restent
**dans le volume, sur la même machine** : elles protègent d'une erreur de saisie, pas d'une
panne de disque.

### Ce qu'il faut faire

```bash
make backup     # copie tout /data dans ./backups/<date-heure>/ (hors git)
```

Copiez ensuite `./backups/` hors de la machine (disque externe, NAS, autre PC). Pour automatiser
la copie quotidienne, un timer systemd utilisateur suffit :

```ini
# ~/.config/systemd/user/sport-backup.service
[Unit]
Description=DOJO — sauvegarde du volume

[Service]
Type=oneshot
WorkingDirectory=%h/Projects/Sport
ExecStart=/usr/bin/make backup
```

```ini
# ~/.config/systemd/user/sport-backup.timer
[Unit]
Description=DOJO — sauvegarde quotidienne

[Timer]
OnCalendar=*-*-* 03:30
Persistent=true

[Install]
WantedBy=timers.target
```

```bash
systemctl --user daemon-reload
systemctl --user enable --now sport-backup.timer
```

Chaque `make backup` copie `sport.json` et les copies quotidiennes du volume : quelques centaines
de Ko au début, jusqu'à 4 Mo environ quand les 14 copies existent. Supprimez de temps en temps
les dossiers anciens de `./backups/`.

### Restaurer

```bash
make import FILE=backups/<date-heure>/sport.json                # depuis une sauvegarde make backup
make import FILE=backups/<date-heure>/backups/sport-<jour>.json # une copie quotidienne du volume
```

Les opérations envoyées par les téléphones après la date de la sauvegarde sont perdues, sauf
celles encore en file sur un téléphone : elles seront renvoyées et appliquées.

### Export lisible

`http://<ip>:5180/api/export.csv` (ou le bouton **exporter en csv** de l'historique) produit le
journal au format du tableur d'origine. C'est un complément, pas une sauvegarde : il ne contient
ni programmes ni séances en cours.

## 5. Supervision

| Question | Commande |
|---|---|
| Tout tourne ? | `make ps` (backend « healthy ») et `systemctl --user status sport` |
| L'API répond ? | `make health` → `{"status":"ok","rev":…,"uptime":…}` ; 503 si l'état n'est pas chargé |
| Que s'est-il passé ? | `make logs` (les trois conteneurs) ou `docker compose logs backend` |
| Démarrage au boot ? | `journalctl --user -u sport` |
| Place disque ? | `docker system df` |

`GET /api/health` peut être interrogé par Vigie ou tout autre outil de supervision. `rev`
augmente à chaque opération appliquée : une valeur qui progresse prouve que les écritures
passent.

## 6. Dépannage

| Symptôme | Cause probable | Remède |
|---|---|---|
| Rien sur `:5180` | `.env` absent : le proxy est publié sur le port 80 par défaut | vérifier `DOJO_HTTP_PORT=5180` dans `.env`, puis `make up` ; `make ps` montre le port publié |
| `make up` : *port is already allocated* | un autre programme ou un autre conteneur tient le port | `docker ps` et `ss -ltnp \| grep 5180` ; arrêter l'intrus ou changer le port |
| Le proxy ne démarre pas, backend *unhealthy* | erreur au chargement de l'état (JSON invalide, migration) | `docker compose logs backend` ; restaurer une sauvegarde avec `make import` |
| Le téléphone affiche `hors ligne N` qui ne baisse pas | serveur injoignable depuis le téléphone | `make health` sur le PC, puis l'IP depuis le téléphone ; VPN, Wi-Fi, pare-feu |
| Le téléphone a « perdu » son profil | l'adresse a changé (autre port, autre IP, domaine) | revenir à l'ancienne adresse pour vider la file, puis recréer l'icône avec la nouvelle |
| Le service systemd est *failed* | Docker pas encore prêt au boot, ou images absentes | `journalctl --user -u sport` ; `make up` pour reconstruire, puis `systemctl --user restart sport` |
| Les données sont revenues à l'état initial | le volume a été supprimé (`docker compose down -v`, `docker volume prune`) | `make import` de la dernière sauvegarde |

**Ne jamais lancer** `docker compose down -v` ni `docker volume prune` sur cette machine : ce sont
les deux seules commandes qui effacent `dojo_data`. `make down` conserve le volume.

## 7. Variante sans Docker

Le serveur Node sert aussi l'interface compilée : un seul processus suffit, sans proxy. Les
données sont alors dans `data/` du dépôt.

```bash
npm ci && npm run build
cp deploy/sport.service ~/.config/systemd/user/sport.service
systemctl --user daemon-reload
systemctl --user enable --now sport
```

Mise à jour : `git pull && npm ci && npm run build && systemctl --user restart sport`.
Sauvegarde : copier `data/sport.json` et `data/backups/`. Les deux variantes partagent le nom
d'unité `sport` : n'en installer qu'une à la fois.

## 8. Aide-mémoire

```bash
make up                       # installer ou mettre à jour
make ps && make health        # vérifier
make logs                     # comprendre
make backup                   # sauvegarder (puis copier ./backups/ ailleurs)
make import FILE=…            # restaurer
make down                     # arrêter (données conservées)
systemctl --user status sport # état du démarrage automatique
```
