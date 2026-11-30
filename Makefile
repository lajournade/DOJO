# Raccourcis : une commande pour le dev, une pour le selfhost.
#   make dev      API + interface avec rechargement à chaud (sans Docker)
#   make check    ce que le hook de commit et la CI exigent
#   make up       selfhost : build et lancement de backend + frontend + proxy
.DEFAULT_GOAL := help
.PHONY: help install dev check lint test up down logs ps health backup import

# Le port publie, pour `make health` : celui de l'environnement ou de la ligne de commande
# d'abord, puis celui de .env, puis 80 — la meme priorite que Compose et le serveur. Le .env
# n'est pas inclus tel quel : il ecraserait l'environnement et serait reexporte a Compose.
ENV_FILE := $(wildcard .env)
DOJO_HTTP_PORT ?= $(or $(if $(ENV_FILE),$(shell sed -n 's/^DOJO_HTTP_PORT=//p' $(ENV_FILE))),80)
COMPOSE ?= docker compose
STAMP := $(shell date +%Y-%m-%d-%H%M%S)

help: ## cette aide
	@grep -hE '^[a-z-]+:.*## ' $(firstword $(MAKEFILE_LIST)) | awk -F':.*## ' '{printf "  make %-8s %s\n", $$1, $$2}'

install: ## dépendances npm
	npm install

dev: ## dev : API (5180, --watch) + Vite (5174, proxy /api)
	npm run dev

check: ## la porte de qualite : formatage, lint type, types, tests + couverture
	npm run check

lint: ## oxlint (regles typees)
	npm run lint

test: ## tests + couverture (seuils dans vite.config.ts)
	npm test

up: ## selfhost : build, lancement, et attente que tout soit pret
	$(COMPOSE) up -d --build --wait

down: ## selfhost : arrêt (le volume de données est conservé)
	$(COMPOSE) down

logs: ## selfhost : journaux en continu
	$(COMPOSE) logs -f --tail=100

ps: ## selfhost : état des conteneurs et des healthchecks
	$(COMPOSE) ps

health: ## selfhost : sonde /api/health à travers le proxy
	@curl -fsS --retry 10 --retry-connrefused --retry-all-errors --retry-delay 1 http://localhost:$(DOJO_HTTP_PORT)/api/health && echo

backup: ## selfhost : copie datée de sport.json et des sauvegardes vers ./backups/
	@mkdir -p backups/$(STAMP)
	$(COMPOSE) cp backend:/data/. backups/$(STAMP)/
	@echo "sauvegarde : backups/$(STAMP)"

import: backup ## selfhost : sauvegarde puis remplace l'état du volume par data/sport.json (FILE=… pour un autre)
	@test -f "$(or $(FILE),data/sport.json)" || { echo "fichier introuvable"; exit 1; }
	$(COMPOSE) stop backend
	$(COMPOSE) cp -a "$(or $(FILE),data/sport.json)" backend:/data/sport.json
	$(COMPOSE) start backend
