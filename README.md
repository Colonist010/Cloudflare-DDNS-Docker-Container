# Cloudflare DDNS Docker Container

A minimal, self-contained Cloudflare DDNS client for Docker.

It periodically checks your public IP address, compares it against a
Cloudflare DNS record, and updates the record when it drifts — useful for
keeping a domain pointed at a home server/router with a non-static IP.

Docker Hub: [`coloprope010/cloudflare-ddns-docker-container`](https://hub.docker.com/r/coloprope010/cloudflare-ddns-docker-container)

## Features

- **Single `docker-compose.yml` file to configure** — everything (token, zone,
  record, interval, timezone) is set right there with inline comments; no
  separate secrets manager needed. If you'd rather keep secrets out of that
  file, an `.env` file (or a `docker-compose.override.yml`) is also supported
  — see [Keeping secrets out of git](#keeping-secrets-out-of-git).
- **Timestamped, timezone-aware logging** (`TZ` env var) — every log line is
  stamped with the local date/time, so you can always tell exactly what
  happened and when.
- **Self-checking**: the container tracks its own health via a Docker
  `HEALTHCHECK`, backed by a persistent `status.json` file recording the last
  check, last success, last error, and last actual DNS change.
- **Configurable check interval** — how often it checks/updates the IP is set
  with `INTERVAL_SECONDS` directly in the compose file.
- IPv4 (`A`) and IPv6 (`AAAA`) support, with automatic record creation if it doesn't exist yet
- No external npm dependencies — small image, nothing to audit but the code itself
- **Kept up to date automatically**: [Dependabot](.github/dependabot.yml) watches
  the base image and GitHub Actions versions for updates, and a weekly
  scheduled rebuild picks up OS/security patches in the base image even when
  nothing in this repo has changed — see [Staying up to date](#staying-up-to-date).

## Built with

- **Node.js 20** on **Alpine Linux** (`node:20-alpine` base image)
- No external npm dependencies — uses Node's built-in `fetch`
- [Cloudflare API v4](https://developers.cloudflare.com/api/) for DNS record lookups/updates
- A Docker `HEALTHCHECK` backed by a small JSON status file
- Plain `docker compose` — no orchestration beyond a single service

## Quick start

You only need the `docker-compose.yml` file on the target machine — the
image is pulled from Docker Hub, no need to clone this repo or build anything.

1. Create a Cloudflare API token: dashboard → *My Profile* → *API Tokens* →
   *Create Token* → **"Edit zone DNS"** template, with **Zone Resources**
   restricted to the one zone you're updating. Don't use the legacy Global API Key.
2. Copy the block below into a `docker-compose.yml` file and fill in your
   values (every variable has an inline comment explaining it). At minimum
   you need to set: `TZ`, `CF_API_TOKEN`, `CF_ZONE`, `CF_RECORD`.

   ```yaml
   services:
     cloudflare-ddns:
       image: coloprope010/cloudflare-ddns-docker-container:latest
       container_name: cloudflare-ddns
       restart: unless-stopped
       environment:
         - TZ=Europe/Budapest              # timezone for log timestamps
         # Create at https://dash.cloudflare.com/profile/api-tokens > Create Token
         # > "Edit zone DNS" template, with "Zone Resources" restricted to CF_ZONE.
         - CF_API_TOKEN=your-cloudflare-api-token
         - CF_ZONE=example.com             # the domain (zone) the record belongs to
         - CF_RECORD=home.example.com      # full record name to keep updated
         - CF_RRTYPE=A                     # A = IPv4, AAAA = IPv6
         - CF_PROXIED=false                # route through Cloudflare's proxy (orange cloud)?
         - CF_TTL=1                        # TTL in seconds, 1 = automatic
         - INTERVAL_SECONDS=300            # how often (seconds) to check/update the IP
       volumes:
         - ./data:/app/data                # persists status.json across restarts
   ```

   Or, if you'd rather fetch the file as-is:

   ```bash
   curl -O https://raw.githubusercontent.com/Colonist010/Cloudflare-DDNS-Docker-Container/main/docker-compose.yml
   ```

3. Start it:

   ```bash
   docker compose up -d
   docker compose logs -f
   ```

### Keeping secrets out of git

If you clone/fork this repo, don't put real values into the tracked
`docker-compose.yml` — commit it with placeholders, and instead create a
`docker-compose.override.yml` (already gitignored) with just:

```yaml
services:
  cloudflare-ddns:
    environment:
      - CF_API_TOKEN=your-real-token
      - CF_ZONE=your-domain.com
      - CF_RECORD=home.your-domain.com
```

`docker compose` automatically merges override files on top of the base one,
so nothing else needs to change.

Alternatively, use a plain `.env` file instead: copy `.env.example` to `.env`,
fill in your values, replace the `environment:` block in `docker-compose.yml`
with `env_file: [.env]`, and `.env` (already gitignored) supplies the values
at container start.

## Building from source

If you'd rather build the image yourself instead of pulling from Docker Hub,
clone this repo and replace the `image:` line in `docker-compose.yml` with
`build: .`, then:

```bash
docker compose up --build -d
```

Every push to `main` on this repo also triggers a GitHub Actions workflow
that builds and publishes the image to Docker Hub automatically.

## Staying up to date

The published image doesn't update itself on its own — you (or your compose
tool) still have to pull a newer one. Two different things can change,
and they update differently:

- **The image** (`node:20-alpine` base, OS packages, Node.js point releases):
  every push to `main` — including a weekly scheduled rebuild every Monday —
  rebuilds and republishes the `:latest` tag on Docker Hub. [Dependabot](.github/dependabot.yml)
  also opens a pull request whenever a newer base image or GitHub Actions
  version is available, so version bumps show up as reviewable diffs instead
  of happening silently.

  To pick up a rebuilt `:latest` on your machine, pull it and recreate the
  container — plain compose:

  ```bash
  docker compose pull
  docker compose up -d
  ```

  If you manage the stack with a GUI like [Dockge](https://github.com/louislam/dockge),
  its "Update"/"Pull" button does the same thing for you.

- **The `docker-compose.yml` file itself** (e.g. a new environment variable
  added later): this is a plain text file you copied — it does **not**
  update automatically. If this README's compose block changes, re-copy it
  and re-apply your own values.

## Environment variables

| Variable           | Required | Default | Description                                  |
|---------------------|----------|-----------|----------------------------------------------|
| `TZ`                | no       | `UTC`     | Timezone used for log timestamps, e.g. `Europe/Budapest` |
| `CF_API_TOKEN`      | yes      | -         | Cloudflare API token (Zone.DNS Edit permission) |
| `CF_ZONE`           | yes      | -         | The domain (zone), e.g. `example.com`        |
| `CF_RECORD`         | yes      | -         | The record to keep updated, e.g. `home.example.com` |
| `CF_RRTYPE`         | no       | `A`       | `A` (IPv4) or `AAAA` (IPv6)                  |
| `CF_PROXIED`        | no       | `false`   | Route through Cloudflare's proxy (orange cloud) |
| `CF_TTL`            | no       | `1`       | TTL in seconds, `1` = automatic              |
| `INTERVAL_SECONDS`  | no       | `300`     | How often to check/update the IP             |

## Status file & healthcheck

The container keeps a small state file at `/app/data/status.json` (mounted to
`./data/status.json` on the host), recording the timestamps of the last
check, last success, last error, and last actual DNS change:

```json
{
  "lastCheckAt": "2026-08-26T11:47:09.518Z",
  "lastSuccessAt": "2026-08-26T11:47:10.001Z",
  "lastAction": "unchanged",
  "lastIp": "84.1.198.153",
  "lastError": null,
  "lastChangeAt": "2026-08-26T11:46:09.460Z"
}
```

The Docker `HEALTHCHECK` reads this file and reports unhealthy if there's
been no successful sync within `2 × INTERVAL_SECONDS + 30s`:

```bash
docker inspect --format='{{json .State.Health}}' cloudflare-ddns
```

## Project layout

- `src/ip.js` — fetches the public IP
- `src/cloudflare.js` — Cloudflare API client
- `src/index.js` — main loop, env var handling
- `src/logger.js` — timestamped logging (in the `TZ` timezone)
- `src/status.js` / `src/healthcheck.js` — status file and Docker healthcheck

## Local testing without Docker

```bash
cp .env.example .env   # fill in your values
export $(grep -v '^#' .env | xargs)
node src/index.js
```

## License

MIT
