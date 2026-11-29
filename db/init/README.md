# db/init

PostgreSQL initialisation files run once when the `db` container is first
created (the `/docker-entrypoint-initdb.d/` Docker mechanism). Files execute
in alphabetical order.

## Populating this folder

You have two options:

### Option A — Use the schema only (clean start, no data)

```bash
cp backend/schema.sql db/init/01-schema.sql
```

The dev database will start with the correct table structure but no data.
You can then seed it with:

```bash
docker compose -f docker-compose.dev.yml exec api python seed_products.py
docker compose -f docker-compose.dev.yml exec api python seed_services.py
```

### Option B — Pull a sanitised dump from prod (schema + data, no PII)

```bash
./scripts/pull-dev-db.sh
```

This SSH-dumps the prod database (schema + non-PII data) into
`db/init/01-dump.sql`. It strips the `users` table rows and other PII.

> **Never commit any `.sql` files in this directory** — they are in .gitignore
> because they may contain sensitive data.

## Important

`.sql` files in this directory are gitignored. Each developer must generate
their own local dump or copy the schema before first run.
