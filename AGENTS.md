# Agent instructions

## Code Review Rules

### Secrets and deploy safety
- Flag any committed secret, token, API key or .env content as P0.
- Flag changes to deploy or routing config (wrangler files, .github/workflows, redirects, DNS or route settings) that the PR description does not explain.

### Search traffic
- Flag removed or altered canonical tags, meta robots, sitemap, robots.txt, redirects or JSON-LD structured data, unless the PR says that is its purpose.
- Flag internal links or call-to-action links that no longer resolve.

### Scope
- In PRs described as visual, UI or polish work, flag any change to calculation logic, data pipelines or formulas.
- Leave formatting and lint issues to CI.

## Master AEO Contract Addendum

All existing repository-specific rules above in `AGENTS.md` take strict precedence over every general guideline below.

For Answer Engine Optimization (AEO), Agent Experience (AX), WebMCP calculator instrumentation, synchronized JSON-LD, and Markdown mirror builds across `hollywoodrideguide.com` (`universal`), `ridereadyguide.com` (`disney`), and `coasterready.com` (`coasterguide`), follow the full Master AEO Contract at `.agent/rules/aeo-contract.md`.

### Park-Guide Network AEO & Safety Invariants
- Never overwrite, suppress, or bypass overdue-review staleness banners, unofficial/non-affiliated operator disclaimers, or above-link affiliate disclosures.
- Never fabricate firsthand visit dates, unverified ride heights, or single-figure live dynamic queue-pass quotes; keep `source-check` dates separate from `firsthand-visit` dates and preserve all unverified height records visibly unverified.
- Every WebMCP-annotated calculator `<form>` must strictly omit `toolautosubmit` and respond to `SubmitEvent.agentInvoked` via `event.respondWith()` with deterministic JSON matching the visible DOM.
- Validate all three operator configs (`aeo.config.universal.json`, `aeo.config.disney.json`, `aeo.config.coasterguide.json`) via `scripts/compile_md_mirrors.py` and `scripts/aeo_build_linter.py --mode master` alongside the full Node test, validation, factcheck, Pagefind, and site audit gates.
