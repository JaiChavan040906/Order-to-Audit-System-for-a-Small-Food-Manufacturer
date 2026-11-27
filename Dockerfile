# One image for the app. Used by docker-compose.yml together with PostgreSQL.
#
#   docker compose up --build      then open http://localhost:3000
#
# Stage 1 installs packages and builds; stage 2 runs it. All packages are
# kept (including the Prisma CLI) because the container applies database
# migrations and loads the seed data when it starts.

FROM node:22-bookworm-slim AS build
WORKDIR /app
# openssl is needed by Prisma's engines.
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*

# Install packages first (cached unless package files change). `npm ci` runs
# `prisma generate` (postinstall), which needs the schema and config.
COPY package.json package-lock.json prisma.config.mjs ./
COPY prisma ./prisma
# Placeholder only so Prisma's config loads at build time; the real URL comes
# from docker-compose.yml when the container runs.
ENV DATABASE_URL="postgresql://build:build@localhost:5432/build"
RUN npm ci --ignore-scripts=false

COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npx prisma generate && npm run build

FROM node:22-bookworm-slim AS run
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000

COPY --from=build /app /app
RUN chmod +x scripts/docker-entrypoint.sh

EXPOSE 3000
ENTRYPOINT ["scripts/docker-entrypoint.sh"]
