# CareHub Hospital Management

CareHub is a React/Vite frontend with a Node.js/Express API and MongoDB. The patient portal supports doctor and specialty discovery, appointment availability, and booking. Doctors manage their own 30-minute availability. Receptionists register directly and provision doctor accounts with one-time temporary passwords.

## Project layout

- `frontend/` - React application, Vite configuration, and client assets
- `backend/` - Express API, Mongoose models, middleware, and API tests
- Root `package.json` - shared dependencies and frontend/backend scripts

## Requirements

- Node.js 20.19+
- MongoDB 6+ running locally or a MongoDB connection URI

## Run locally

1. Install dependencies from the project root:

   ```sh
   npm install
   ```

2. Copy `.env.example` to `.env`. Set `MONGODB_URI` and a random `JWT_SECRET` of at least 32 characters. Add your MSG91 AuthKey to `MSG_91_AUTH_KEY` in the root `.env` (or `backend/.env`).
3. Copy `frontend/.env.example` to `frontend/.env` and set `VITE_MSG91_WIDGET_ID` to your MSG91 widget ID. The AuthKey must remain server-side; the frontend does not need an MSG91 token.
4. Configure the MSG91 widget for a 4-digit OTP with invisible OTP and CAPTCHA turned off, then start MongoDB.
5. Start both frontend and API from the root:

   ```sh
   npm run dev
   ```

5. Open <http://localhost:5173>.

The API listens on <http://localhost:3001>; Vite proxies `/api` requests to it. To run them in separate terminals, use `npm run dev:client` and `npm run dev:server`. Build the frontend with `npm run build`, run API tests with `npm test`, and start the API with `npm start`.

## Accounts and access

- Patients and receptionists can register and sign in immediately.
- Doctor accounts are created by an authenticated receptionist, not through public signup.
- Doctor provisioning generates a temporary password shown only once. The doctor must replace it at first sign-in before accessing portal features.
- A receptionist can view doctors' open availability. Each doctor manages their own availability in 30-minute slots.
- A patient can filter doctors by specialty, view open slots, and book an available slot. Booking atomically claims the slot so only one patient can book it.
- Login uses a signed JWT in an HTTP-only, same-site cookie. Logout invalidates the account's existing sessions by advancing its token version.
- The legacy static screens are retained under `frontend/`; authenticated application workflows use the React app and role-protected API.

## API endpoints

| Method | Endpoint | Access |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Public; accepts `patient` or `receptionist` |
| `POST` | `/api/auth/send-otp` | Public; sends signup phone verification |
| `POST` | `/api/auth/verify-otp` | Public; verifies the 4-digit signup code |
| `POST` | `/api/auth/login` | Public; requires email, password, and selected role |
| `POST` | `/api/auth/change-password` | Authenticated account with a temporary password |
| `GET` | `/api/auth/me` | Authenticated |
| `POST` | `/api/auth/logout` | Authenticated |
| `POST` | `/api/receptionist/doctors` | Receptionist; creates a doctor and returns a one-time temporary password |
| `GET` | `/api/doctors` | Patient or receptionist; optional `specialty` filter |
| `GET` | `/api/doctors/:doctorId/availability` | Patient or receptionist; lists future open slots |
| `GET` | `/api/doctors/me/availability` | Doctor; lists their slots |
| `POST` | `/api/doctors/me/availability` | Doctor; adds a future 30-minute slot |
| `DELETE` | `/api/doctors/me/availability/:slotId` | Doctor; removes an unbooked slot |
| `GET` | `/api/appointments` | Patient or doctor; lists their upcoming bookings |
| `POST` | `/api/appointments/:slotId` | Patient; atomically books an open slot |
| `GET` | `/api/portal/patient` | Patient |
| `GET` | `/api/portal/doctor` | Doctor |
| `GET` | `/api/portal/receptionist` | Receptionist |
| `GET` | `/api/health` | Public health check |

Errors use JSON with a stable `code` and a user-safe `message`. Invalid credentials return `401`; role restrictions and required password changes return `403`; unavailable slots and duplicate emails return `409`.

## Postman

Import [`postman/CareHub.postman_collection.json`](./postman/CareHub.postman_collection.json), set the collection variables, and run requests against a local API. Postman stores the HTTP-only session cookie for authenticated requests.

## Security notes

- Passwords are hashed with bcrypt; password hashes are excluded from normal user queries.
- Temporary doctor passwords are generated server-side and must be changed before accessing portal APIs.
- JWTs expire (one hour by default), are kept in HTTP-only cookies, and can be invalidated at logout or password change.
- API authorization is enforced server-side; frontend route guards are only a UX layer.
- Signup requires a verified phone number. MSG91 requests are proxied by the API, and the AuthKey is never sent to the browser.
- Use HTTPS in production so session cookies are sent only over secure connections. Configure `CLIENT_ORIGIN` to the exact deployed frontend origin.
