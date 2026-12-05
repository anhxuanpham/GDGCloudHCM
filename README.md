# OVERCLOCK // Procedural Roguelike Deckbuilder

A tactical cyber-deck roguelike built with React 19, TypeScript, Vite, and Tailwind CSS v4, powered by a pure, deterministic TypeScript game engine and verified with a 1,000-run Monte Carlo balance simulator.

---

## Game Overview

- **30 Cards across 4 Archetypes:** Starter, Common, Uncommon, and Rare attacks, skills, powers, and status cards spanning **Overclock Aggro**, **Memory Leak DoT**, **Firewall Fortress**, and **Combo / Utility** strategies.
- **10 Passive Relics:** Run-defining hardware modifiers earned from Elites, Hardware Caches, and Dark Terminal events (e.g., combat-start Overclock/Block, draw bonuses, healing, and Memory Leak amplification).
- **Signature Combat Subsystems:**
  - **Overclock:** `+2` Attack damage per stack; ending a turn at `>= 4` stacks deals `2` thermal self-damage (high-risk, high-reward scaling).
  - **Memory Leak:** Corrosive DoT that bypasses Block at turn end, then decays by 1.
  - **Firewall:** Retains Block across turns and generates `2x` stacks Block at turn start, decaying by 1 each turn.
- **Adaptive Enemy Intent AI:** Normal, Elite, and multi-phase Boss encounters (`Kernel Overlord`) telegraph next-turn intents and adapt to player state (e.g., punishing high Block or Overclock stacks).
- **8-Floor Procedural DAG Map:** Deterministic seeded PRNG generates branching 8-floor sector graphs (`Hostile Node`, `Elite Firewall`, `Data Terminal`, `Hardware Cache`, `Maintenance Bay`, and `Ring-0 Core` Boss).
- **Built-In Balance Telemetry:** Inspect the live 1,000-run simulation metrics, archetype win rates, and card nerf history directly in-game via the **Balance Telemetry** modal.

---

## Monte Carlo Balance Summary

The headless simulator (`scripts/simulate.ts`) executes **1,000 deterministic full runs** (`seeds 1..1000`, 250 runs across each of 4 AI archetypes) to detect infinite loops, broken synergies, and difficulty spikes. Full breakdown in [BALANCE_REPORT.md](./BALANCE_REPORT.md).

| Metric | Pass 1 (Baseline) | Pass 2 (Post-Nerf) | Final (Pass 3) |
| :--- | ---: | ---: | ---: |
| **Runs Simulated** | 1,000 | 1,000 | **1,000** |
| **Overall Win Rate** | 88.5% | 38.0% | **42.4%** |
| **Avg Floor Reached** | 7.85 / 8.00 | 7.38 / 8.00 | **7.38 / 8.00** |
| **Avg Combat Turns** | 4.53 | 6.31 | **6.29** |
| **Infinite Loops Detected** | 5 combats | 0 combats | **0 combats** |
| **Max Cards Single Turn** | 30 (guard hit) | 8 | **8** |

**Final Archetype Convergence (250 runs each):**
- **Overclock Aggro:** `41.6%` WR (0 infinite loops)
- **Memory Leak DoT:** `45.6%` WR (0 infinite loops)
- **Firewall Fortress:** `43.6%` WR (0 infinite loops)
- **Combo Hunter:** `38.8%` WR (0 infinite loops)

**Key Fixes:** Added `Exhaust` to `prefetch_cache` and `turbo_bus` (and removed draw from `turbo_bus`) to eliminate the Pass 1 infinite draw/energy cycle, tuned 9 additional outlier cards, and scaled enemy/elite/boss HP and intents to land all 4 archetypes within a 6.8pp spread.

---

## Local Development

```bash
# Install dependencies
npm install

# Start Vite dev server (http://localhost:5173)
npm run dev

# Run 1,000-run headless Monte Carlo balance simulation (~2s)
# Updates src/data/balanceTelemetry.json and prints full audit tables
npm run simulate

# Type-check, lint, and build production bundle
npm run lint
npm run build
```

---

## Google Cloud Run Deployment

This repository includes a production multi-stage `Dockerfile` (`node:22-alpine` -> `nginx:alpine`) and `nginx.conf.template` configured for Cloud Run:
- Listens dynamically on `$PORT` (default `8080`, substituted via `NGINX_ENVSUBST_FILTER=^PORT$`).
- Exposes a `/healthz` health check endpoint (`200 ok`).
- Serves hashed static assets with immutable caching, gzip compression, and SPA fallback (`try_files $uri $uri/ /index.html`).

Deploy directly from source with the Google Cloud CLI:

```bash
gcloud run deploy overclock-deckbuilder \
  --source . \
  --region asia-southeast1 \
  --allow-unauthenticated
```
