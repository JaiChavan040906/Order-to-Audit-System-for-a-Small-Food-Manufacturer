#!/bin/sh
# Container start-up: bring the database schema up to date, load the
# benchmark master data and opening stock (safe to run every time: it only
# adds what is missing), then start the app.
set -e

echo "Applying database migrations..."
npx prisma migrate deploy

echo "Loading seed data (users, masters, opening stock)..."
node prisma/seed.mjs

echo "Starting the app on port ${PORT:-3000}..."
exec npx next start -p "${PORT:-3000}"
