#!/bin/sh
set -e

python - <<'PY'
import os, time
import psycopg
url = os.environ.get("DATABASE_URL", "")
if url.startswith("postgres"):
    for i in range(60):
        try:
            psycopg.connect(url.replace("postgres://", "postgresql://", 1)).close()
            break
        except Exception:
            time.sleep(1)
    else:
        raise SystemExit("database is not reachable")
PY

if [ "${RUN_MIGRATIONS:-1}" = "1" ]; then
  python manage.py migrate --noinput
  python manage.py collectstatic --noinput -v0
  python manage.py seed_demo
fi

exec "$@"
