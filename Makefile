# Plain `make` builds the site into dist/, and `make dev` serves it as you edit; `make help` lists the rest.
# The targets run on this machine's Node and mirror CI (.github/workflows/site.yml). The docker- ones need only a container
# engine.

SHELL       := bash
.DEFAULT_GOAL := build
PORT        ?= 4321
# docker if it is installed, else nerdctl. ENGINE=nerdctl picks one.
ENGINE      ?= $(shell command -v docker || command -v nerdctl || echo docker)
IMAGE       ?= sineferro.dev
# SITE=https://example.org builds for another address than astro.config.mjs's own.
SITE        ?=
# CF_ANALYTICS=<token> has the built pages report to Cloudflare Web Analytics.
CF_ANALYTICS ?=
# SENTRY_DSN=<dsn> has the built pages report their errors to Sentry.
SENTRY_DSN  ?=
export SITE CF_ANALYTICS SENTRY_DSN
# GITHUB_TOKEN=<token> has the build fetch the data of the flame graphs. A container build gets it as a secret.
comma := ,
SECRETS      = $(if $(GITHUB_TOKEN),--secret id=github_token$(comma)env=GITHUB_TOKEN)
SITEARGS     = --build-arg SITE='$(SITE)' --build-arg CF_ANALYTICS='$(CF_ANALYTICS)' --build-arg SENTRY_DSN='$(SENTRY_DSN)'
# On Linux the servers share the host's network and listen on loopback, because firewalld can refuse rootless nerdctl a
# bridge. Elsewhere containers run in a VM, so the port is published instead.
ifeq ($(shell uname -s),Linux)
NET         ?= --network host
LISTEN      ?= 127.0.0.1
else
ifeq ($(origin NET),undefined)
# The port is published to this machine alone, so the editor may be on.
EDITOR_ENV   = -e EDITOR_HOST=container
endif
NET         ?= -p 127.0.0.1:$(PORT):$(PORT)
LISTEN      ?= 0.0.0.0
endif
RUN          = $(ENGINE) run --rm $(shell test -t 0 && echo -it) $(NET)
SERVER       = --host $(LISTEN) --port $(PORT)
# What docker-dev follows as you edit. The rest, node_modules above all, stays the image's own.
MOUNTS       = $(foreach f,copy docs lib projects public releases scripts src astro.config.mjs keystatic.config.ts,-v '$(CURDIR)/$(f):/site/$(f)')

.PHONY: help
help: ## list the targets
	@awk -F ':.*## ' '/^[a-z-]+:.*## / {printf "  %-14s %s\n", $$1, $$2}' $(MAKEFILE_LIST)

node_modules/.package-lock.json: package.json package-lock.json
	npm ci
	@touch $@

.PHONY: dev test check build preview ci clean
dev: node_modules/.package-lock.json ## serve the site and follow edits
	npm run dev -- --port $(PORT)

test: node_modules/.package-lock.json ## run the tests
	npm test

check: node_modules/.package-lock.json ## check types
	npm run check

build: node_modules/.package-lock.json ## build the site into dist/, as plain make does; a broken internal link fails it
	npm run build

preview: build ## build the site and serve it
	npm run preview -- --port $(PORT)

ci: ## everything CI runs
	$(MAKE) test
	$(MAKE) check
	$(MAKE) build

clean: ## remove what the targets here write, but for node_modules
	rm -rf dist .astro .cache src/content/docs

.PHONY: docker-dev docker-build docker-serve docker-stop
docker-dev: ## dev, in a container
	$(ENGINE) build $(SECRETS) --target dev -t $(IMAGE):dev .
	$(RUN) --name sineferro-dev $(EDITOR_ENV) $(MOUNTS) $(IMAGE):dev $(SERVER)

docker-build: ## everything CI runs, in a container; the site goes into dist/
	rm -rf dist
	$(ENGINE) build $(SECRETS) --target dist $(SITEARGS) --output type=local,dest=dist .

docker-serve: ## preview, in a container
	$(ENGINE) build $(SECRETS) --target serve $(SITEARGS) -t $(IMAGE):serve .
	$(RUN) --name sineferro-serve $(IMAGE):serve $(SERVER)

docker-stop: ## stop the servers that docker-dev and docker-serve started
	-$(ENGINE) stop sineferro-dev
	-$(ENGINE) stop sineferro-serve
