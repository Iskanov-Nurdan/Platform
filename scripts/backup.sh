#!/usr/bin/env bash
# PostgreSQL backup: ./scripts/backup.sh  (keeps the 14 most recent dumps in ./backups)
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p backups
file="backups/$(date +%Y-%m-%d_%H-%M).sql.gz"
docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' | gzip > "$file"
echo "Saved $file"
# rotation: only *.sql.gz files inside ./backups, oldest beyond the 14 newest
find backups -maxdepth 1 -name '*.sql.gz' -type f -printf '%T@ %p\n' | sort -rn | tail -n +15 | cut -d' ' -f2- | xargs -r rm -f --
