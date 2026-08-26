// Fetch the current public IP address from external services.
// Multiple providers are listed so there's a fallback if one is unreachable.

const IPV4_SERVICES = [
  "https://api.ipify.org",
  "https://ifconfig.co/ip",
  "https://icanhazip.com",
];

const IPV6_SERVICES = [
  "https://api6.ipify.org",
  "https://ifconfig.co/ip", // returns an IPv4 address if the host has no IPv6
];

async function fetchFirstWorking(urls) {
  let lastError;
  for (const url of urls) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
      if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
      const text = (await res.text()).trim();
      if (!text) throw new Error(`${url} -> empty response`);
      return text;
    } catch (err) {
      lastError = err;
    }
  }
  throw new Error(`None of the IP services responded: ${lastError?.message}`);
}

export async function getPublicIp(rrtype) {
  const services = rrtype === "AAAA" ? IPV6_SERVICES : IPV4_SERVICES;
  return fetchFirstWorking(services);
}
