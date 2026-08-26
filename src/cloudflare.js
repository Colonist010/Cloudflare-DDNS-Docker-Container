// Thin client for the Cloudflare API's DNS-related endpoints.
// Docs: https://developers.cloudflare.com/api/operations/dns-records-for-a-zone-list-dns-records

const API_BASE = "https://api.cloudflare.com/client/v4";

class CloudflareApiError extends Error {
  constructor(message, errors) {
    super(message);
    this.name = "CloudflareApiError";
    this.errors = errors;
  }
}

export class CloudflareClient {
  constructor(apiToken) {
    this.apiToken = apiToken;
  }

  async #request(path, options = {}) {
    const res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${this.apiToken}`,
        "Content-Type": "application/json",
        ...options.headers,
      },
    });
    const body = await res.json();
    if (!res.ok || body.success === false) {
      throw new CloudflareApiError(
        `Cloudflare API error (${path}): HTTP ${res.status}`,
        body.errors,
      );
    }
    return body.result;
  }

  async getZoneId(zoneName) {
    const zones = await this.#request(
      `/zones?name=${encodeURIComponent(zoneName)}`,
    );
    if (zones.length === 0) {
      throw new Error(`No zone found with this name: ${zoneName}`);
    }
    return zones[0].id;
  }

  async findDnsRecord(zoneId, recordName, rrtype) {
    const records = await this.#request(
      `/zones/${zoneId}/dns_records?type=${rrtype}&name=${encodeURIComponent(recordName)}`,
    );
    return records[0] ?? null;
  }

  async createDnsRecord(zoneId, { type, name, content, ttl, proxied }) {
    return this.#request(`/zones/${zoneId}/dns_records`, {
      method: "POST",
      body: JSON.stringify({ type, name, content, ttl, proxied }),
    });
  }

  async updateDnsRecord(zoneId, recordId, { type, name, content, ttl, proxied }) {
    return this.#request(`/zones/${zoneId}/dns_records/${recordId}`, {
      method: "PATCH",
      body: JSON.stringify({ type, name, content, ttl, proxied }),
    });
  }
}
