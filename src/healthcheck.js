// Run by the Docker HEALTHCHECK. Healthy if there was a successful sync
// within the last (2 * INTERVAL_SECONDS + 30s). Exit 0 = healthy, exit 1 = not.

import { readStatus } from "./status.js";

const INTERVAL_SECONDS = Number(process.env.INTERVAL_SECONDS || 300);
const MAX_AGE_MS = (INTERVAL_SECONDS * 2 + 30) * 1000;

const status = await readStatus();

if (!status?.lastSuccessAt) {
  console.error("Healthcheck: no successful sync yet");
  process.exit(1);
}

const ageMs = Date.now() - new Date(status.lastSuccessAt).getTime();

if (ageMs > MAX_AGE_MS) {
  console.error(
    `Healthcheck: last successful sync is too old (${Math.round(ageMs / 1000)}s, limit ${MAX_AGE_MS / 1000}s)`,
  );
  process.exit(1);
}

console.log(
  `Healthcheck OK: last successful sync ${status.lastSuccessAt} (${Math.round(ageMs / 1000)}s ago)`,
);
process.exit(0);
