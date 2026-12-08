# Codveda Tasks

Full-stack task manager: **Angular 22** (static SPA) + **Spring Boot 4** GraphQL API + **PostgreSQL**,
with JWT auth, role-based access (USER / ADMIN) and real-time updates over WebSocket (STOMP).

| Part | Where | Notes |
|------|-------|-------|
| API | `codveda-web-application-backend` | `POST /graphql`, WebSocket `/ws`, GraphiQL `/graphiql` (dev) |
| UI | `codveda-web-application-frontend` | Login, tasks, chat/notifications, admin users |

## Run locally

1. Postgres with a database `codveda_db`.
2. Backend: `DB_PASSWORD=... JWT_SECRET=<32+ chars> ADMIN_USERNAME=admin ADMIN_PASSWORD=<8+ chars> ./mvnw spring-boot:run`
3. Frontend: `npm install && npm start` (dev server on :4200 proxies `/graphql` and `/ws` to :8080, see `proxy.conf.json`).

Tests: `./mvnw test` (uses in-memory H2, no Postgres needed).

## Deploy

`cp .env.example .env`, edit the secrets, then `docker compose up --build` -> http://localhost:8081.
nginx serves the SPA and proxies `/graphql` and `/ws` to the backend on the same origin.
For a hosted deploy, build the two Dockerfiles on your platform of choice (e.g. Render, Railway, Fly.io),
give the backend the env vars listed in `docker-compose.yml`, and set `CORS_ORIGINS` to the public frontend URL.
If the frontend and API are on different hosts, change `nginx.conf` (or the `/graphql` and `/ws` URLs in the client).

## Real-time design

- The JWT is verified once, on the STOMP CONNECT frame. SUBSCRIBE is limited to `/topic/chat` and `/user/queue/*`.
- Task changes push a tiny event (id + type) to the owner's `/user/queue/notifications`, after the DB commit.
  The UI debounces events and refetches through GraphQL, so bursts cost one request.
- Chat: public room `/topic/chat`; private messages go to `/user/queue/messages` of the recipient only.
