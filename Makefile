# `make tools` runs every tool and opens each in the browser; `make <tool>` runs just one.
# Both install dependencies if needed. Ctrl+C stops everything.

# Any top-level directory with a package.json is a tool. See CLAUDE.md for what it must provide.
TOOLS := $(patsubst %/package.json,%,$(wildcard */package.json))
OPEN ?= open

# The web UI's port, read from the tool's Vite config.
port = $(shell sed -n 's/^ *port: *\([0-9][0-9]*\).*/\1/p' $(1)/vite.config.ts | head -1)

.PHONY: help tools $(TOOLS)

help:
	@echo "make tools   run everything and open it in the browser"
	@$(foreach t,$(TOOLS),echo "make $(t)   http://localhost:$(call port,$(t))";)

# Each background loop waits for its tool to respond, then opens it.
tools:
	@$(foreach t,$(TOOLS),(for i in $$(seq 120); do \
		curl -sfo /dev/null http://localhost:$(call port,$(t))/ && { $(OPEN) http://localhost:$(call port,$(t)); break; }; \
		sleep 1; done) & ) \
	$(MAKE) -j$(words $(TOOLS)) $(TOOLS)

$(TOOLS): %: %/node_modules/.package-lock.json %/.env
	cd $@ && npm run dev

# Reinstalls only when the lockfile changes.
%/node_modules/.package-lock.json: %/package-lock.json
	cd $* && npm ci
	@touch $@

# Only runs when .env is missing, so an existing one is never overwritten.
%/.env:
	cp $*/.env.example $@
	@echo ">> Created $@: add your OPENROUTER_API_KEY to it, then restart."
