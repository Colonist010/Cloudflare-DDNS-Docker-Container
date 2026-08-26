// Status file handling. The healthcheck uses this to decide whether the
// container is healthy (was there a recent successful sync?), and it's also
// where you can look back afterwards to see what happened and when.

import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";

export const STATUS_FILE = process.env.STATUS_FILE || "/app/data/status.json";

export async function readStatus() {
  try {
    return JSON.parse(await readFile(STATUS_FILE, "utf8"));
  } catch {
    return null;
  }
}

export async function writeStatus(patch) {
  const current = (await readStatus()) || {};
  const next = { ...current, ...patch };
  await mkdir(path.dirname(STATUS_FILE), { recursive: true });
  await writeFile(STATUS_FILE, JSON.stringify(next, null, 2));
  return next;
}
