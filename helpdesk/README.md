# HelpDesk – Support Ticket System (MERN + Socket.IO)

Customers raise tickets, an admin assigns them to agents, and the two talk in a live thread until resolved.

## Stack
- **Backend:** express, mongoose, dotenv, bcrypt, jsonwebtoken, socket.io
- **Frontend:** React (Vite), react-router-dom, Fetch API, Context API (Auth + Socket), socket.io-client

## Setup (Node 18+, MongoDB running)
```bash
cd server && npm install && npm run seed && npm run dev   # API on :5000, admin = admin@example.com / Admin@123
cd client && npm install && npm run dev                   # UI on :5173
```

## Roles
| Role | Can do |
|---|---|
| customer | sign up, create tickets (category + priority), reply on own tickets, close/reopen a resolved ticket |
| agent | created by admin; sees tickets assigned to them, replies, moves in_progress → resolved |
| admin | seeded; sees everything, assigns tickets, creates agents, views performance stats |

## Status flow
`open → in_progress → resolved → closed` (resolved can be reopened to in_progress). Assigning an open ticket moves it to in_progress. Rules live in `server/utils/access.js`.

## Socket.IO
- Sockets authenticate with the JWT (`io.use` in `server.js`).
- Each ticket has a room `ticket:<id>`; joining is permission-checked. Events: `reply:new`, `typing`, `ticket:updated`.
- Personal rooms `user:<id>` and `admins` keep ticket lists and the admin dashboard live.

## Aggregation (`server/routes/stats.js`)
- `GET /api/stats/agents` – per agent: assigned, active, resolved, resolution rate, **average resolution time** (resolvedAt − createdAt), reply count (`$group`, `$lookup`, `$project`).
- `GET /api/stats/overview` – `$facet` for totals, by status / priority / category, overall average resolution time.

## API
```
POST /api/auth/register | /login   GET /api/auth/me
GET  /api/tickets[?status=&priority=]   POST /api/tickets (customer)   GET /api/tickets/:id
PATCH /api/tickets/:id/assign (admin)   PATCH /api/tickets/:id/status
GET/POST /api/tickets/:id/replies
GET /api/users/agents   POST /api/users/agents (admin)
GET /api/stats/agents   GET /api/stats/overview (admin)
```
