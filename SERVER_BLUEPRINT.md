# Server Blueprint — mayday @ 100.96.139.83

> Generated: 29 November 2026  
> Purpose: Complete map of every project, service, port, and resource on this server.

---

## Hardware

| Resource | Spec |
|---|---|
| Machine | Lenovo ThinkPad Yoga 11e 4th Gen |
| OS | Ubuntu 26.04.1 LTS, Kernel 7.0.0-43 |
| CPU | Intel Pentium N4200 @ 1.10GHz — 4 cores, 1 thread/core |
| RAM | 7.1 GB total — 3.1 GB used, 4.0 GB available (+ 4 GB swap, 1.7 GB in use) |
| Disk | 114 GB LVM — 59 GB used, 50 GB free (55%) |
| Network | Tailscale (100.96.139.83) + public internet via two Cloudflare Tunnels |
| Access | SSH :22, RDP :3389, Tailscale VPN |

### Capacity

- **CPU:** 4-core Pentium N4200 (2018). Adequate for running multiple small services. Not suited for concurrent heavy builds and live traffic — schedule `docker build` during off-peak hours.
- **RAM:** ~200 MB genuinely free after the dev stack was added. Swap is active (1.7 GB used). The server will page under memory spikes. If RAM becomes a consistent problem, reduce gunicorn/celery worker counts for the FlavorFind services first.
- **Disk:** 50 GB free — plenty for more containers, images, and databases.
- **Can it host more?** Yes, 2–3 more small containerised apps before RAM becomes a hard limit. Avoid adding any more always-on gunicorn multi-worker services without first profiling memory.

---

## Network Architecture

### Tunnel 1 — `laptop-server` (systemd `cloudflared.service`)
Tunnel ID: `73302ab1-b462-4a58-99de-26b24db9f289`  
Config: `/etc/cloudflared/config.yml`  
Handles: FlavorFind, Dallah, **BlueTech DEV subdomains**

| Hostname | Routes to |
|---|---|
| `engine.flavorfind.co.ke` | `localhost:8000` (ff-engine gunicorn) |
| `consumer.flavorfind.co.ke` | `localhost:8001` (ff-consumer gunicorn) |
| `control.flavorfind.co.ke` | `localhost:8002` (ff-control-center gunicorn) |
| `flavorfind.co.ke` / `www` | `localhost:80` (host nginx) |
| `habari-pulse.dallah.co.ke` | `localhost:8100` (habari-pulse docker) |
| `api.dallah.co.ke` | `localhost:8300` (bot-app docker) |
| `admin.dallah.co.ke` | `localhost:8301` (bot-admin docker) |
| `*.dallah.co.ke` | `localhost:8302` (bot-tenant docker) |
| **`dev.fixit-bluetechnology.co.ke`** | **`localhost:8091` (bluetech-dev-proxy)** |
| **`dev.admin.fixit-bluetechnology.co.ke`** | **`localhost:8091`** |
| **`dev.api.fixit-bluetechnology.co.ke`** | **`localhost:8091`** |
| **`dev.pay.fixit-bluetechnology.co.ke`** | **`localhost:8091`** |

### Tunnel 2 — `bluetech server` (docker container `bluetech-tunnel`)
Tunnel ID: `988cce28-61e3-4143-a365-d7054d139523`  
Routing configured in Cloudflare Zero Trust dashboard.  
Handles: BlueTech production only.

| Hostname | Routes to |
|---|---|
| `fixit-bluetechnology.co.ke` / `www` | bluetech-proxy → bluetech-client |
| `admin.fixit-bluetechnology.co.ke` | bluetech-proxy → bluetech-admin |
| `api.fixit-bluetechnology.co.ke` | bluetech-proxy → bluetech-api |
| `pay.fixit-bluetechnology.co.ke` | bluetech-proxy → payments-api |

### Host nginx (`/etc/nginx/sites-enabled/`)
Serves:
- `flavorfind.co.ke` → static at `/var/www/flavorfind.co.ke` + `/v1/` → `:8001`
- `control.flavorfind.co.ke` → `:8002`
- `bot.dallah.app` → `:8300`

---

## All Running Projects

### 1. BlueTech PROD (`~/bluetech/`) — `docker-compose.yml`
**Domains:** `fixit-bluetechnology.co.ke`, `api.*`, `admin.*`, `pay.*`  
**Network:** `bluetech-net` (172.18.0.0/16)

| Container | Purpose | Port |
|---|---|---|
| `bluetech-db` | Main PostgreSQL | internal |
| `payments-db` | Payments PostgreSQL | internal |
| `bluetech-api` | FastAPI backend | internal :8000 |
| `payments-api` | FastAPI payments | internal :8001 |
| `bluetech-client` | React SPA (nginx static) | internal :80 |
| `bluetech-admin` | Next.js admin (nginx static) | internal :80 |
| `bluetech-proxy` | nginx router | `127.0.0.1:8090→80` |
| `bluetech-tunnel` | Cloudflare Tunnel | — |

### 2. BlueTech DEV (`~/bluetech/`) — `docker-compose.dev.yml` ← NEW
**Domains:** `dev.fixit-bluetechnology.co.ke`, `dev.api.*`, `dev.admin.*`, `dev.pay.*`  
**Network:** `bluetech-dev-net` (isolated, separate from prod)

| Container | Purpose | Port |
|---|---|---|
| `bluetech-dev-db` | Dev PostgreSQL (isolated) | internal |
| `bluetech-dev-payments-db` | Dev payments PostgreSQL (isolated) | internal |
| `bluetech-dev-api` | FastAPI + `--reload` | internal :8000 |
| `bluetech-dev-payments-api` | Payments API + `--reload` | internal :8001 |
| `bluetech-dev-client` | React SPA (built, nginx static) | internal :80 |
| `bluetech-dev-admin` | Next.js admin (built, nginx static) | internal :80 |
| `bluetech-dev-proxy` | nginx dev router | `127.0.0.1:8091→80` |

### 3. Dallah Bot (`~/dallah/bot/`) — `docker-compose.prod.yml`
**Domains:** `api.dallah.co.ke`, `admin.dallah.co.ke`, `*.dallah.co.ke`  
**Network:** `bot-net` (172.20.0.0/16)

| Container | Port |
|---|---|
| `bot-db` | `127.0.0.1:5444` |
| `bot-redis` | `127.0.0.1:6380` |
| `bot-app` | `127.0.0.1:8300` |
| `bot-worker` | — |
| `bot-admin` | `127.0.0.1:8301` |
| `bot-tenant` | `127.0.0.1:8302` |

### 4. Habari Pulse (`~/dallah/habari-pulse/`) — `docker-compose.prod.yml`
**Domain:** `habari-pulse.dallah.co.ke`

| Container | Port |
|---|---|
| `habari-pulse-backend-1` | `127.0.0.1:8100` |
| `habari-pulse-db-1` | internal |

### 5. FlavorFind Engine (`~/ff-engine/`) — systemd `ff-engine.service`
**Domain:** `engine.flavorfind.co.ke`  
Gunicorn on `127.0.0.1:8000`, 3 workers, DB: `flavorfind_engine_db` (host PG18)

### 6. FlavorFind Consumer (`~/ff-consumer/`) — systemd `ff-consumer.service`
**Domain:** `consumer.flavorfind.co.ke`  
Gunicorn on `127.0.0.1:8001`, 9 workers, DB: `flavorfind_consumer_db` (host PG18)  
+ Celery (`ff-celery.service`) + Celery Beat (`ff-celery-beat.service`)

### 7. FlavorFind Control Center (`~/ff-control-center/`) — systemd `ffcc.service`
**Domain:** `control.flavorfind.co.ke`  
Gunicorn on `127.0.0.1:8002`, 4 workers, DB: `ffcc_db` (host PG18)

### 8. FlavorFind Web Consumer (`~/ff-web-consumer/`) — static files
**Domain:** `flavorfind.co.ke`  
Vite build at `/var/www/flavorfind.co.ke`, served by host nginx

---

## Full Port Map

| Port | Bound to | What |
|---|---|---|
| 22 | 0.0.0.0 | SSH |
| 80 | 0.0.0.0 | Host nginx |
| 443 | 0.0.0.0 | Host nginx (TLS) |
| 3389 | * | xrdp |
| 5432 | 127.0.0.1 | Host PostgreSQL 18 |
| 5444 | 127.0.0.1 | bot-db (docker) |
| 6379 | 127.0.0.1 | Host Redis |
| 6380 | 127.0.0.1 | bot-redis (docker) |
| 8000 | 127.0.0.1 | ff-engine gunicorn |
| 8001 | 127.0.0.1 | ff-consumer gunicorn |
| 8002 | 127.0.0.1 | ff-control-center gunicorn |
| 8090 | 127.0.0.1 | bluetech-proxy (prod) |
| **8091** | **127.0.0.1** | **bluetech-dev-proxy (dev) ← NEW** |
| 8100 | 127.0.0.1 | habari-pulse-backend |
| 8300 | 127.0.0.1 | bot-app |
| 8301 | 127.0.0.1 | bot-admin |
| 8302 | 127.0.0.1 | bot-tenant |

**Free for future use:** 8092–8099, 8200–8299, 8400–8499

---

## ⚠️ One Manual Step Required — DNS Records

The 4 dev subdomains need CNAME records added in the **Cloudflare dashboard** under the `fixit-bluetechnology.co.ke` zone, pointing to the `laptop-server` tunnel.

**Add these 4 DNS records in Cloudflare → fixit-bluetechnology.co.ke → DNS:**

| Type | Name | Target | Proxy |
|---|---|---|---|
| CNAME | `dev` | `73302ab1-b462-4a58-99de-26b24db9f289.cfargotunnel.com` | ✅ Proxied |
| CNAME | `dev.admin` | `73302ab1-b462-4a58-99de-26b24db9f289.cfargotunnel.com` | ✅ Proxied |
| CNAME | `dev.api` | `73302ab1-b462-4a58-99de-26b24db9f289.cfargotunnel.com` | ✅ Proxied |
| CNAME | `dev.pay` | `73302ab1-b462-4a58-99de-26b24db9f289.cfargotunnel.com` | ✅ Proxied |

Once added, the dev environment is live at:
- https://dev.fixit-bluetechnology.co.ke
- https://dev.admin.fixit-bluetechnology.co.ke
- https://dev.api.fixit-bluetechnology.co.ke/docs
- https://dev.pay.fixit-bluetechnology.co.ke

---

## Dev Stack Management (on the server)

```bash
ssh mayday@100.96.139.83
cd ~/bluetech

# Start
./scripts/server-dev.sh up

# Stop
./scripts/server-dev.sh down

# Rebuild after code changes
./scripts/server-dev.sh rebuild

# Follow logs
./scripts/server-dev.sh logs
./scripts/server-dev.sh logs dev-api

# Shell into container
./scripts/server-dev.sh shell dev-api
```

---

## Recommended Maintenance

```bash
# Free ~12 GB of dangling images + build cache (safe — no data loss)
docker system prune -f
# → Recovers ~6.9 GB build cache + ~5.5 GB dangling images
```
