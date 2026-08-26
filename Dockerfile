FROM node:20-alpine

# Alpine has no timezone database by default; without it the TZ env var
# would have no effect (Date would always report UTC).
RUN apk add --no-cache tzdata

WORKDIR /app

COPY package.json ./
COPY src ./src

# No external npm dependencies (uses the built-in fetch), but package.json
# is still kept so the image follows the standard COPY/npm ci pattern.

RUN mkdir -p /app/data
ENV STATUS_FILE=/app/data/status.json
ENV TZ=UTC

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node src/healthcheck.js || exit 1

CMD ["node", "src/index.js"]
