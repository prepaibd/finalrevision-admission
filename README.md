# Last Moment — DU final revision (finalrevision.prepaibd.com)

Next.js web app + FastAPI API + PostgreSQL 17. Google sign-in; answers and bookmarks sync per account.

```
backend/   FastAPI (auth, progress, question bank), Alembic migrations, pytest
web/       Next.js 16 app (the study UI, ported from the old single-file index.html)
content/   qdata.json (question bank, baked into the api image) + media/ (figures, served by nginx)
deploy/    nginx config
build_data.py   rebuilds content/ (and legacy data.js) from the scraped exam folders
index.html + data.js   the old offline single-file site (kept for reference, not deployed)
```

## Run locally (Docker)
```
cp .env.example .env        # set POSTGRES_PASSWORD, SESSION_SECRET (openssl rand -hex 32), GOOGLE_CLIENT_ID
docker compose up -d --build
open http://localhost:8080
```
- Google sign-in needs `http://localhost:8080` in the OAuth client's **Authorized JavaScript origins**.
- Without Google: set `DEV_LOGIN=true` in `.env` for an email-only login (local only; forced off by
  `docker-compose.prod.yml` and refused whenever `ENVIRONMENT=production`).
- Logs: `docker compose logs -f api web nginx`. Reset everything: `docker compose down -v`.

## Deploy to Contabo
Traffic: Cloudflare → shared `prepai_cloudflare_tunnel` container → `finalrevision_nginx:80` → `web` / `api`.
No host ports are published.

1. Google Cloud Console → the OAuth client → **Authorized JavaScript origins**: add
   `https://finalrevision.prepaibd.com`.
2. Copy the project to the server (without `.env`, `.venv`, `node_modules`, `.next`, PDFs, raw exam folders —
   `.gitignore` lists them), then on the server:
   ```
   cp .env.example .env     # POSTGRES_PASSWORD, SESSION_SECRET (new random values!), GOOGLE_CLIENT_ID
   docker network ls | grep prepai_tunnel_network      # must already exist (created by the tunnel stack)
   docker compose -f docker-compose.prod.yml up -d --build
   ```
3. Cloudflare Zero Trust → Tunnels → the prepai tunnel → **Public hostname**:
   `finalrevision.prepaibd.com` → Service `HTTP` → `finalrevision_nginx:80`
   (the DNS record is created automatically when you add the hostname).
4. Check: `https://finalrevision.prepaibd.com` shows the sign-in card; after sign-in questions load.
   `docker compose -f docker-compose.prod.yml ps` shows db/api healthy.

Updating: copy new files, then `docker compose -f docker-compose.prod.yml up -d --build`
(migrations run on api start; the database volume `finalrevision_pgdata` is kept).

Backup: `docker compose -f docker-compose.prod.yml exec -T db pg_dump -U finalrevision finalrevision | gzip > fr-$(date +%F).sql.gz`

## Changing questions
Edit the scraped exam folders, run `python3 build_data.py` (rewrites `content/`), then rebuild:
`docker compose -f docker-compose.prod.yml up -d --build`.

## API (all under /api)
`GET health, health/db` · `GET auth/config` · `POST auth/google | auth/logout` · `GET me` ·
`GET/POST me/progress` · `GET content` (signed-in only, gzip + ETag).
State-changing requests must send header `X-FR: 1` (CSRF guard). Sessions are 30-day HttpOnly cookies.

## Tests
```
docker run -d --name fr-testdb -e POSTGRES_PASSWORD=t -e POSTGRES_DB=t -p 55432:5432 postgres:17
cd backend && uv venv .venv && uv pip install -p .venv/bin/python -r <(python3 -c "import tomllib;print('\n'.join(tomllib.load(open('pyproject.toml','rb'))['project']['dependencies']))") pytest pytest-asyncio httpx
.venv/bin/python -m pytest
cd ../web && npm run lint && npm run typecheck && npm run build
```
