# civi

`civi` is a Cloudflare-native civic resource directory and reliability lab. Visitors can choose Austin, San Francisco, or San Diego, open official local election, emergency, transit, and library resources, and run controlled scenarios that demonstrate how a future monitoring system could respond to slow or unavailable public websites.
https://civi.kaylasantiesteban04.workers.dev/

## What it demonstrates

- A working city selector with verified official resource links
- Controlled demo checks for election information, emergency alerts, transit, and library services
- Healthy, degraded-latency, and critical-outage scenarios
- A resident-facing public status page
- A clearly labeled sample emergency-information fallback
- D1 demo history with timestamps, cities, and affected services
- A scheduled Worker handler for recurring checks
- Plain-language status communication for nontechnical residents

## Safety and accuracy

The directory links point to official public sources, but the availability indicators and outage scenarios are simulations. `civi` does not currently monitor government websites automatically, publish official alerts, or represent any agency. The fallback contains fixed sample content and does not generate emergency instructions.

## Stack

React 19, TypeScript, vinext, Cloudflare Workers, D1, Drizzle ORM, scheduled Workers, Python 3.

## Launch locally

```bash
cd civi
pwd
ls
npm install --cache .npm-cache
npm run dev
```

Open the local URL printed in Terminal, normally `http://localhost:3000`. If another project is already running, it may use `http://localhost:3001`.

Keep that Terminal open. From a second Terminal you can run:

```bash
cd civi
python3 scripts/run_sweep.py healthy
python3 scripts/run_sweep.py degraded
python3 scripts/run_sweep.py outage
```

## Verify

```bash
npm run lint
npm test
```

## Project structure

```text
app/Civi.tsx            Operator and public status experiences
worker/index.ts         Sweep API, history, scheduled checks
db/schema.ts            Indexed reliability history
scripts/run_sweep.py    Terminal health-sweep client
```

## Honest demo boundary

The city selector, official links, Worker API, and D1 request path are real. Service failures, latency, status colors, and the fallback bulletin are controlled demonstration data—not live government information.
