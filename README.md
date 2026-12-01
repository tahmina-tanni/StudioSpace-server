# StudioSpace Server

Express.js + MongoDB Native Driver + Better Auth REST API powering the **StudioSpace** creative studio sharing platform.

- **Live Backend API:** https://studiospace-server-two-sigma.vercel.app
- **Live Frontend App:** https://studiospace-client-sable.vercel.app
- **Frontend Repository:** https://github.com/tahmina-tanni/StudioSpace-client

---

## Key Features

- **Authentication & Sessions:** Better Auth (`1.7.28`) with email/password login, optional Google OAuth, JWT plugin (`EdDSA`/`Ed25519`), and HTTPOnly cookie session protection (`requireAuth` + `requireFreshAuth` with `disableCookieCache: true`).
- **Studio CRUD & Ownership Enforcement:** Create, list, filter (`category`, `search`, `minPrice`, `maxPrice`, `limit`), view, update, and delete studios with strict server-side `hostId === req.user.id` ownership checks.
- **Gallery Support:** Validates optional `galleryImages` arrays (HTTP/HTTPS URLs, deduplicated, up to 8 images) alongside primary `imageUrl`.
- **Booking & Overlap Protection:** Creates bookings with server-calculated `durationHours`/`totalAmount` and forced `Pending` status; supports guest cancellation (`Pending` → `Cancelled`), host booking retrieval, and host confirmation (`Pending` → `Confirmed`) with `409 Conflict` overlap prevention.
- **Serverless Ready:** Async lazy MongoDB connection pooling (`getDB()` with mutex) and `VERCEL !== "1"` startup guard configured via `vercel.json`.

---

## Technology Stack

- **Runtime & Framework:** Node.js (ESM), Express `5.3.0`
- **Database:** MongoDB Native Driver `7.9.1` (Atlas)
- **Authentication:** Better Auth `1.7.28` (`mongodbAdapter`, `jwt`)
- **Middleware & Utilities:** `cors`, `dotenv`
- **Deployment:** Vercel Serverless Functions (`@vercel/node`)

---

## API Endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/health` | Public | Health check & uptime status |
| `ALL` | `/api/auth/*` | Better Auth | Sign up, sign in, sign out, session, OAuth |
| `GET` | `/api/studios` | Public | List studios (`category`, `search`, `minPrice`, `maxPrice`, `limit`) |
| `GET` | `/api/studios/my-listings` | `requireAuth` | List studios owned by current user |
| `GET` | `/api/studios/:id` | Public | Get single studio by ObjectId |
| `POST` | `/api/studios` | `requireFreshAuth` | Create studio listing |
| `PATCH` | `/api/studios/:id` | `requireFreshAuth` | Update studio (owner only, `403` otherwise) |
| `DELETE` | `/api/studios/:id` | `requireFreshAuth` | Delete studio (owner only, `403` otherwise) |
| `GET` | `/api/bookings/my-bookings` | `requireAuth` | List bookings for current guest |
| `GET` | `/api/bookings/host-bookings` | `requireAuth` | List bookings for studios owned by current host |
| `POST` | `/api/bookings` | `requireFreshAuth` | Create `Pending` booking (checks `Confirmed` overlap) |
| `PATCH` | `/api/bookings/:id/cancel` | `requireFreshAuth` | Cancel `Pending` booking (guest only) |
| `PATCH` | `/api/bookings/:id/confirm` | `requireFreshAuth` | Confirm `Pending` booking (host only, checks overlap) |

---

## Environment Variable Names

Configure these in `.env` locally (see `.env.example`) and in Vercel Production Environment Variables:

- `PORT` *(local development only, e.g. `5000`)*
- `NODE_ENV` *(`development` locally, `production` on Vercel)*
- `CLIENT_URL` *(frontend origin for CORS & `trustedOrigins`)*
- `MONGODB_URI` *(MongoDB Atlas connection string)*
- `DB_NAME` *(e.g. `studiospace`)*
- `BETTER_AUTH_SECRET` *(cryptographically random ≥32-char secret)*
- `BETTER_AUTH_URL` *(backend base URL)*
- `GOOGLE_CLIENT_ID` *(optional — required to enable Google OAuth)*
- `GOOGLE_CLIENT_SECRET` *(optional — required to enable Google OAuth)*

---

## Local Setup

```bash
git clone https://github.com/tahmina-tanni/StudioSpace-server.git
cd StudioSpace-server
npm install
cp .env.example .env
# Fill in your local environment values in .env
npm run dev
```

### Optional Database Seed (Idempotent)

Inserts 6 sample studios across all 5 categories (`Photo Studios`, `Sound Stages`, `Podcast Rooms`, `Music Suites`, `Art Workshops`) without duplicating existing records:

```bash
npm run seed
```
