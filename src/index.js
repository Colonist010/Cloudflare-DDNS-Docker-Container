import { getPublicIp } from "./ip.js";
import { CloudflareClient } from "./cloudflare.js";
import { logInfo, logError } from "./logger.js";
import { writeStatus } from "./status.js";

function requireEnv(name) {
  const value = process.env[name];
  if (!value) {
    logError(`Missing required env variable: ${name}`);
    process.exit(1);
  }
  return value;
}

const CF_API_TOKEN = requireEnv("CF_API_TOKEN");
const CF_ZONE = requireEnv("CF_ZONE");
const CF_RECORD = requireEnv("CF_RECORD");
const CF_RRTYPE = process.env.CF_RRTYPE || "A";
const CF_TTL = Number(process.env.CF_TTL || 1); // 1 = "automatic" on Cloudflare
const CF_PROXIED = (process.env.CF_PROXIED || "false").toLowerCase() === "true";
const INTERVAL_SECONDS = Number(process.env.INTERVAL_SECONDS || 300);

const cf = new CloudflareClient(CF_API_TOKEN);
let zoneId;

async function syncOnce() {
  const startedAt = new Date().toISOString();
  logInfo(`Check starting (${CF_RECORD}, ${CF_RRTYPE})`);

  const currentIp = await getPublicIp(CF_RRTYPE);
  logInfo(`Public IP: ${currentIp}`);

  if (!zoneId) {
    zoneId = await cf.getZoneId(CF_ZONE);
    logInfo(`Resolved zone ID: ${CF_ZONE} -> ${zoneId}`);
  }

  const existing = await cf.findDnsRecord(zoneId, CF_RECORD, CF_RRTYPE);
  const desired = {
    type: CF_RRTYPE,
    name: CF_RECORD,
    content: currentIp,
    ttl: CF_TTL,
    proxied: CF_PROXIED,
  };

  if (!existing) {
    await cf.createDnsRecord(zoneId, desired);
    const finishedAt = new Date().toISOString();
    logInfo(`Created: ${CF_RECORD} -> ${currentIp}`);
    await writeStatus({
      lastCheckAt: startedAt,
      lastSuccessAt: finishedAt,
      lastChangeAt: finishedAt,
      lastAction: "created",
      lastIp: currentIp,
      lastError: null,
    });
    return;
  }

  if (existing.content === currentIp) {
    const finishedAt = new Date().toISOString();
    logInfo(`No change: ${CF_RECORD} -> ${currentIp}`);
    await writeStatus({
      lastCheckAt: startedAt,
      lastSuccessAt: finishedAt,
      lastAction: "unchanged",
      lastIp: currentIp,
      lastError: null,
    });
    return;
  }

  await cf.updateDnsRecord(zoneId, existing.id, desired);
  const finishedAt = new Date().toISOString();
  logInfo(`Updated: ${CF_RECORD} ${existing.content} -> ${currentIp}`);
  await writeStatus({
    lastCheckAt: startedAt,
    lastSuccessAt: finishedAt,
    lastChangeAt: finishedAt,
    lastAction: "updated",
    lastIp: currentIp,
    lastError: null,
  });
}

async function loop() {
  const checkedAt = new Date().toISOString();
  try {
    await syncOnce();
  } catch (err) {
    logError(`Error during sync: ${err.message}`);
    await writeStatus({
      lastCheckAt: checkedAt,
      lastError: { message: err.message, at: new Date().toISOString() },
    });
  }
  logInfo(`Next check in ${INTERVAL_SECONDS} seconds`);
  setTimeout(loop, INTERVAL_SECONDS * 1000);
}

logInfo(
  `Cloudflare DDNS starting. Zone: ${CF_ZONE}, record: ${CF_RECORD} (${CF_RRTYPE}), interval: ${INTERVAL_SECONDS}s`,
);
loop();
