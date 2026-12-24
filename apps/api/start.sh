#!/bin/sh
# Starts the API in production: database changes first, then the server.
set -e

# Migrations need a direct connection. Neon gives one next to the pooled DATABASE_URL.
DATABASE_URL="${DATABASE_URL_UNPOOLED:-$DATABASE_URL}" npx prisma migrate deploy

# The demo company has public passwords, so it is only created when asked for
if [ "$SEED_DEMO_DATA" = "true" ]; then
  node dist/seed
fi

exec node dist/main
