# campus-event

## Authorization & Access Control

### Roles and Permissions
The Campus Events API enforces three roles (`ADMIN`, `ORGANIZER`, and `STUDENT`):
- **ADMIN**: Can view, create, update, and manage any event, session, or event poster across the system.
- **ORGANIZER**: Can create new events (becoming the owner), view published events and their own unpublished drafts, and update events, sessions, and posters only for events they own.
- **STUDENT**: Read-only access to published events and their sessions. Students cannot create, update, or upload resources (`403 Forbidden`).

### Ownership and Denial Semantics (`403` vs `404`)
Resource ownership is determined strictly on the server by comparing the authenticated caller's ID (`req.user.id` / `x-user-id`) against `event.organizerId` (which is assigned on creation and never accepted from the request body). Sessions inherit ownership from their parent event (`session.eventId === event.id`).
- **`403 Forbidden`**: Returned when an authenticated user's role is not permitted to perform the action at all (e.g., a `STUDENT` attempting a `PATCH` or `POST` write request).
- **`404 Not Found`**: Returned when an event or session does not exist, when a session ID does not belong to the URL's event ID, or when an `ORGANIZER` attempts to view an unpublished draft or modify an event owned by another organizer. Returning `404` instead of `403` prevents leaking the existence of private or non-owned resources.

### Where the Checks Live
1. **Rate Limiting & Middleware (`AppModule` / `ThrottlerGuard`)**: Throttles abusive bursts (`100/min` global, `30/min` on writes, `10/min` on uploads, returning `429 Too Many Requests`) and logs incoming requests.
2. **Role Gate (`RolesGuard` + `@Roles()`)**: Coarse-grained route guard on write endpoints (`POST`, `PATCH`) that blocks `STUDENT` requests with `403` before hitting controller handlers.
3. **Policy Layer (`EventPolicy`)**: Pure, stateless decision methods (`canView(user, event)` and `canManage(user, event)`) reused across events, sessions, and poster uploads.
4. **Service Layer (`EventsService`)**: Performs resource lookups, verifies parent-child session relationships, calls `EventPolicy`, enforces allowed DTO field updates, cleans up unauthorized uploads, and triggers `MailService` notifications when an `ADMIN` updates an organizer's event.

### How to Run & Verify Tests
1. **Start the API (`campus-events-api`):**
   ```bash
   npm install
   npm run start:dev