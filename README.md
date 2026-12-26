# EventHive API

Event & ticket booking backend built with Express 5, TypeScript, and PostgreSQL (`pg`). Supports JWT auth, role-based access control (`attendee` / `organizer`), event management with dynamic seat recalculation, and ticket bookings.

## Links

- **Live Deployment:** https://eventhive-nlb8a2-aminul.vercel.app
- **Interview Video:** https://drive.google.com/file/d/1tXy3pERlKmqjWTe-aJul3SEUkxWVkfua/view?usp=sharing

## Tech Stack

- **Runtime:** Node.js + TypeScript (`strict: true`)
- **Framework:** Express 5
- **Database:** PostgreSQL with native `pg` (`Pool`) and parameterized raw SQL
- **Auth & Security:** `bcrypt`, `jsonwebtoken` (JWT via `Authorization` header)
- **Validation:** Zod v4

## Project Structure

```text
src/
├── app.ts
├── server.ts
├── config/
│   └── env.ts
├── db/
│   └── index.ts
├── errors/
│   └── AppError.ts
├── middleware/
│   ├── auth.middleware.ts
│   ├── error.middleware.ts
│   ├── notFound.middleware.ts
│   └── validate.middleware.ts
├── types/
│   ├── express.d.ts
│   └── index.ts
├── utils/
│   └── sendResponse.ts
└── modules/
    ├── auth/
    ├── event/
    └── booking/
```

## Setup

1. Install dependencies:
    ```bash
    npm install
    ```
2. Copy `.env.example` to `.env` and fill in your values:
    ```env
    PORT=5000
    DATABASE_URL=postgresql://<user>:<password>@<host>/<db>?sslmode=require
    JWT_SECRET=your_super_secret_key
    JWT_EXPIRES_IN=7d
    ```
3. Run in development:
    ```bash
    npm run dev
    ```
    Tables (`users`, `events`, `bookings`) are created automatically on startup via `initDB()`.
4. Build and run for production:
    ```bash
    npm run build
    npm start
    ```

## Authentication

Protected routes accept either header format:

- `Authorization: Bearer <JWT_TOKEN>`
- `Authorization: <JWT_TOKEN>`

JWT payload: `{ "id": <user_id>, "role": "attendee" | "organizer" }`.

## API Endpoints

Base path: `/api/v1`

### Auth

| Method | Endpoint       | Access | Description                                               |
| :----- | :------------- | :----- | :-------------------------------------------------------- |
| `POST` | `/auth/signup` | Public | Register a user (`role` optional, defaults to `attendee`) |
| `POST` | `/auth/login`  | Public | Log in and receive JWT + user object                      |

### Events

| Method   | Endpoint      | Access    | Description                                                                    |
| :------- | :------------ | :-------- | :----------------------------------------------------------------------------- |
| `POST`   | `/events`     | Organizer | Create an event (`available_seats` initialized to `total_seats`)               |
| `GET`    | `/events`     | Public    | List events (newest first); supports `?search=` (`ILIKE` on title/description) |
| `GET`    | `/events/:id` | Public    | Get single event with nested `organizer` object                                |
| `PATCH`  | `/events/:id` | Owner     | Partial update; recalculates `available_seats` if `total_seats` changes        |
| `DELETE` | `/events/:id` | Owner     | Delete event (blocked if confirmed bookings exist; cascades cancelled ones)    |

### Bookings

| Method  | Endpoint               | Access        | Description                                                                    |
| :------ | :--------------------- | :------------ | :----------------------------------------------------------------------------- |
| `POST`  | `/bookings`            | Authenticated | Book tickets and decrement available seats (organizers cannot book own events) |
| `GET`   | `/bookings`            | Authenticated | List current user's bookings with nested `event` details (newest first)        |
| `PATCH` | `/bookings/:id/cancel` | Owner         | Cancel booking and restore event `available_seats`                             |

## Response Format

Success:

```json
{
	"success": true,
	"message": "Operation description",
	"data": {}
}
```

Error:

```json
{
	"success": false,
	"message": "Validation Error",
	"errors": [{ "field": "tickets_booked", "message": "Must be at least 1" }]
}
```

