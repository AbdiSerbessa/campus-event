# Campus Events API (NestJS + TypeScript)

Backend REST API for the Campus Fair / Campus Events application. Built with NestJS and TypeScript, it provides event discovery, session browsing, filtering, sorting, pagination, request lifecycle instrumentation, and role-based + resource-level ownership authorization.

---

## Project Structure

```text
campus-events-api/
├── src/
│   ├── common/
│   │   ├── api-key.guard.ts         # Validates x-api-key header (401 Unauthorized)
│   │   ├── logger.middleware.ts     # Logs incoming HTTP method & URL
│   │   └── timing.interceptor.ts    # Logs handler execution duration (ms)
│   ├── events/
│   │   ├── dto/
│   │   │   ├── create-event.dto.ts
│   │   │   ├── create-session.dto.ts
│   │   │   └── find-events-query.dto.ts
│   │   ├── entities/
│   │   │   └── event.entity.ts
│   │   ├── events.controller.ts     # Route handlers, role parsing & guards
│   │   ├── events.module.ts
│   │   └── events.service.ts        # In-memory storage, filtering, sorting, pagination & ownership policies
│   ├── app.module.ts
│   └── main.ts                      # Global /api prefix, CORS & global ValidationPipe
├── requests.http                    # End-to-end HTTP test suite (REST Client)
├── package.json
└── README.md
```

---

## Installation & Running Locally

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Environment configuration (optional `.env`):**
   ```env
   PORT=3000
   CLASSROOM_API_KEY=campus-secret
   ```
   *(If `CLASSROOM_API_KEY` is omitted, `ApiKeyGuard` defaults to `campus-secret`.)*

3. **Start the development server:**
   ```bash
   npm run start:dev
   ```
   The API listens on `http://localhost:3000/api`.

---

## Roles & Resource-Level Authorization

The API enforces both **role-based access control (RBAC)** and **resource-level ownership (`ownerId`)** using request identity headers (`x-user-id` and `x-user-role`):

| Role | Visibility (`GET`) | Create Events (`POST /events`) | Manage Sessions (`POST /events/:id/sessions`) |
| :--- | :--- | :--- | :--- |
| **`student`** *(default)* | Published events (`isPublished: true`) and their sessions only (`403` on drafts) | `403 Forbidden` | `403 Forbidden` |
| **`organizer`** | Published events + **own** unpublished drafts (`event.ownerId === x-user-id`) | `201 Created` (`ownerId` assigned to `x-user-id`) | `201 Created` **only if** `event.ownerId === x-user-id`; otherwise `403 Forbidden` |
| **`admin`** | **All** events (published and unpublished drafts) | `201 Created` | `201 Created` on **any** event regardless of `ownerId` |

### Seeded Accounts & Ownership Mapping
* `evt-101` (*Intro to Cloud Computing*, published) — owned by `org-1`
* `evt-102` (*Full-Stack TypeScript & NestJS Bootcamp*, published) — owned by `org-1`
* `evt-103` (*Tech Career & Internship Fair*, published) — owned by `org-2`
* `evt-104` (*Cybersecurity & Network Defense Seminar*, published) — owned by `admin-1`
* `evt-105` (*Spring Hackathon & Innovation Showcase*, unpublished draft) — owned by `org-1`

---

## API Endpoints

| Method | Endpoint | Access / Guards | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/events` | Public / Role-filtered | List visible events with filtering, sorting, and pagination. Sets `X-Total-Count` response header. |
| `GET` | `/api/events/upcoming` | Public / Role-filtered | Return visible events dated today (UTC) or later. |
| `GET` | `/api/events/published` | Public | Return all published events sorted by `eventDate`. |
| `GET` | `/api/events/example` | Public (`ParseIntPipe`) | Demonstrates query parameter transformation (`?page=2` -> `200`, `?page=hello` -> `400`). |
| `GET` | `/api/events/:id` | Public / Role-checked | Get a single event (`404` if missing, `403` if unauthorized draft). |
| `GET` | `/api/events/:id/sessions` | Public / Role-checked | Get all sessions belonging to an event (`404` if event missing). |
| `GET` | `/api/events/:id/sessions/:sessionId` | Public / Role-checked | Get a single session under its parent event (`404` if missing or mismatched). |
| `POST` | `/api/events` | `ApiKeyGuard` + `organizer` / `admin` | Create a new event (`201 Created`, `400` on invalid body, `401` on bad API key, `403` for `student`). |
| `POST` | `/api/events/:id/sessions` | `ApiKeyGuard` + Owner `organizer` / `admin` | Add a session to an event (`201 Created`, `400` on invalid dates/body, `401` on bad API key, `403` if non-owner). |

### Query Parameters for `GET /api/events`
* `category` — Case-insensitive exact match (e.g., `?category=technology`)
* `location` — Case-insensitive partial match (e.g., `?location=Engineering`)
* `isPublished` — Boolean filter (`?isPublished=true` or `?isPublished=false`)
* `search` — Case-insensitive title substring search (e.g., `?search=cloud`)
* `dateFrom` / `dateTo` — ISO date range boundaries
* `sortBy` — `eventDate` (default) or `title`
* `order` — `asc` (default) or `desc`
* `page` — 1-based page number (default `1`)
* `limit` — Items per page (default `5`)

---

## NestJS Request Lifecycle & Data Storage

1. **Middleware (`LoggerMiddleware`):** Runs first for every incoming route (`*`), logging the HTTP method and `originalUrl` before calling `next()`.
2. **Guard (`ApiKeyGuard`):** Runs before protected `POST` handlers, verifying `x-api-key` and throwing `401 Unauthorized` when missing or invalid.
3. **Interceptor (`TimingInterceptor`):** Wraps handler execution via RxJS `tap()`, logging request start and total processing duration in milliseconds.
4. **Pipes (`ValidationPipe`, `ParseIntPipe`):** Validates and transforms incoming DTO payloads (`whitelist: true`, `transform: true`, `enableImplicitConversion: true`) and route/query parameters, rejecting invalid input with `400 Bad Request`.
5. **In-Memory Storage (`Map`):** `EventsService` seeds initial events and sessions into `Map<string, CampusEvent>` and `Map<string, EventSession>` stores on startup and sorts shallow copies so seed data order is never mutated.

---

## Testing Guide (`requests.http`)

Open `requests.http` in VS Code (with the **REST Client** extension) and run the numbered test cases against `http://localhost:3000/api`:

* **Visibility & Filtering (`### 1` – `### 9`):** Verify `student` sees only published events while `org-1` and `admin-1` can view draft `evt-105`, and `org-2` receives `403 Forbidden` on `evt-105`.
* **Nested Sessions & 404 Checks (`### 10` – `### 13`):** Verify missing event IDs and cross-event session IDs return `404 Not Found`.
* **Creation & Ownership Enforcement (`### 14` – `### 18`):**
  * `org-1` creates an event (`201 Created`) and adds a session to its own event `evt-101` (`201 Created`).
  * `student-1` attempts to create an event (`403 Forbidden`).
  * `org-2` attempts to add a session to `org-1`'s event `evt-101` (`403 Forbidden`).
  * `admin-1` adds a session to `evt-101` (`201 Created`).
* **Guards & Pipes (`### 19` – `### 22`):** Verify invalid `x-api-key` returns `401 Unauthorized` and invalid query/body inputs return `400 Bad Request`.