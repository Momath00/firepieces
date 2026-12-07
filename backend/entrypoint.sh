#!/bin/sh
set -e

if [ -n "$POSTGRES_HOST" ]; then
  echo "Attente de PostgreSQL ($POSTGRES_HOST:${POSTGRES_PORT:-5432})..."
  python - <<'PY'
import os, socket, time
host, port = os.environ["POSTGRES_HOST"], int(os.environ.get("POSTGRES_PORT", 5432))
for _ in range(60):
    try:
        socket.create_connection((host, port), timeout=2).close()
        break
    except OSError:
        time.sleep(1)
else:
    raise SystemExit("PostgreSQL injoignable")
PY
fi

python manage.py migrate --noinput
python manage.py createcachetable  # compteurs anti force brute partagés entre workers
python manage.py import_locations --if-empty  # villes et quartiers du Canada (pages locales SEO)
python manage.py collectstatic --noinput >/dev/null

if [ "${SEED_DEMO_DATA:-0}" = "1" ]; then
  python manage.py seed_demo
fi

exec "$@"
