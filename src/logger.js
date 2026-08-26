// Unified, timestamped logging. Prints local time based on the TZ env
// variable (e.g. "Europe/Budapest") so you don't have to convert from UTC.

function formatTimestamp(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  );
}

function log(level, target, ...args) {
  const line = `[${formatTimestamp(new Date())}] [${level}]`;
  target(line, ...args);
}

export const logInfo = (...args) => log("INFO", console.log, ...args);
export const logWarn = (...args) => log("WARN", console.warn, ...args);
export const logError = (...args) => log("ERROR", console.error, ...args);
