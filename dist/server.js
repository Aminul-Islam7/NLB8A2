import { createRequire } from 'module';
const require = createRequire(import.meta.url);

// src/app.ts
import cors from "cors";
import express from "express";

// src/utils/sendResponse.ts
var sendResponse = (res, { statusCode, message, data }) => {
  res.status(statusCode).json({
    success: true,
    message,
    data
  });
};

// src/errors/AppError.ts
var AppError = class extends Error {
  statusCode;
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
};

// src/middleware/notFound.middleware.ts
var notFound = () => {
  throw new AppError(404, "Route not found");
};
var notFound_middleware_default = notFound;

// src/middleware/error.middleware.ts
import { ZodError } from "zod";
var globalErrorHandler = (err, _req, res, _next) => {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      message: err.message
    });
    return;
  }
  if (err instanceof ZodError) {
    res.status(400).json({
      success: false,
      message: "Validation Error",
      errors: err.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message
      }))
    });
    return;
  }
  res.status(500).json({
    success: false,
    message: "Internal Server Error"
  });
};
var error_middleware_default = globalErrorHandler;

// src/types/index.ts
var USER_ROLE = {
  attendee: "attendee",
  organizer: "organizer"
};

// src/modules/auth/auth.validation.ts
import { z } from "zod";
var signupSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  email: z.email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  role: z.enum(USER_ROLE).default("attendee")
});
var loginSchema = z.object({
  email: z.email("Invalid email address"),
  password: z.string().min(1, "Password is required")
});

// src/modules/auth/auth.route.ts
import { Router } from "express";

// src/modules/auth/auth.service.ts
import bcrypt from "bcrypt";

// src/config/env.ts
import dotenv from "dotenv";
import path from "path";
dotenv.config({
  path: path.join(process.cwd(), ".env")
});
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is missing");
if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET is missing");
var env = {
  port: Number(process.env.PORT) || 5e3,
  database_url: process.env.DATABASE_URL,
  jwt_secret: process.env.JWT_SECRET,
  jwt_expires_in: process.env.JWT_EXPIRES_IN || "7d"
};
var env_default = env;

// src/modules/auth/auth.service.ts
import jwt from "jsonwebtoken";

// src/db/index.ts
import { Pool } from "pg";
var pool = new Pool({
  connectionString: env_default.database_url
});
var initDB = async () => {
  await pool.query(`--sql
		CREATE TABLE IF NOT EXISTS users(
			id SERIAL PRIMARY KEY,
			
			name VARCHAR(255) NOT NULL,
			email VARCHAR(255) UNIQUE NOT NULL,
			password TEXT NOT NULL,
			role VARCHAR(20)  NOT NULL DEFAULT 'attendee' CHECK (role IN ('attendee', 'organizer')),

			created_at TIMESTAMPTZ DEFAULT NOW(),
			updated_at TIMESTAMPTZ DEFAULT NOW()
		)
	`);
  await pool.query(`--sql
		CREATE TABLE IF NOT EXISTS events (
			id SERIAL PRIMARY KEY,
			
			title VARCHAR(255) NOT NULL,
			description TEXT NOT NULL,
			category VARCHAR(100) NOT NULL,
			date TIMESTAMPTZ NOT NULL,
			location VARCHAR(255) NOT NULL,
			price NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
			
			total_seats INTEGER NOT NULL CHECK (total_seats > 0),
			available_seats INTEGER NOT NULL CHECK (available_seats >= 0 AND available_seats <= total_seats),

			organizer_id INTEGER NOT NULL REFERENCES users(id),
			
			created_at TIMESTAMPTZ DEFAULT NOW(),
			updated_at TIMESTAMPTZ DEFAULT NOW()
		)
	`);
  await pool.query(`--sql
		CREATE TABLE IF NOT EXISTS bookings (
			id SERIAL PRIMARY KEY,

			event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
			attendee_id INTEGER NOT NULL REFERENCES users(id),

			tickets_booked INTEGER NOT NULL CHECK (tickets_booked > 0),
			total_price NUMERIC(10, 2) NOT NULL CHECK (total_price >= 0),

			status VARCHAR(20) NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
			
			created_at TIMESTAMPTZ DEFAULT NOW(),
			updated_at TIMESTAMPTZ DEFAULT NOW()
		)

	`);
};

// src/modules/auth/auth.service.ts
var insertUserIntoDb = async ({ name, email, password, role }) => {
  const existingUser = await pool.query(
    `--sql
		SELECT id FROM users WHERE email=$1
	`,
    [email]
  );
  if (existingUser.rows.length) throw new AppError(409, "Email already registered");
  const hashedPassword = await bcrypt.hash(password, 10);
  const result = await pool.query(
    `--sql
		INSERT INTO users (name, email, password, role)
		VALUES ($1, $2, $3, $4)
		RETURNING *
	`,
    [name, email, hashedPassword, role]
  );
  delete result.rows[0].password;
  return result.rows[0];
};
var generateLoginToken = async ({ email, password }) => {
  const result = await pool.query(
    `--sql
		SELECT id, name, email, password, role
		FROM users
		WHERE email = $1
	`,
    [email]
  );
  const user = result.rows[0];
  if (!user) throw new AppError(401, "Invalid email or password");
  const passwordMatched = await bcrypt.compare(password, user.password);
  if (!passwordMatched) throw new AppError(401, "Invalid email or password");
  const jwtPayload = {
    id: user.id,
    role: user.role
  };
  const token = jwt.sign(jwtPayload, env_default.jwt_secret, { expiresIn: env_default.jwt_expires_in });
  return {
    token,
    user: {
      name: user.name,
      email: user.email,
      ...jwtPayload
    }
  };
};
var authService = { insertUserIntoDb, generateLoginToken };

// src/modules/auth/auth.controller.ts
var signup = async (req, res) => {
  const user = await authService.insertUserIntoDb(req.body);
  sendResponse(res, {
    statusCode: 201,
    message: "User registered successfully",
    data: user
  });
};
var login = async (req, res) => {
  const result = await authService.generateLoginToken(req.body);
  sendResponse(res, {
    statusCode: 200,
    message: "Login successful",
    data: result
  });
};
var authController = { signup, login };

// src/middleware/validate.middleware.ts
var validate = (schemas) => {
  return (req, _res, next) => {
    if (schemas.body) req.body = schemas.body.parse(req.body);
    if (schemas.params) schemas.params.parse(req.params);
    if (schemas.query) schemas.query.parse(req.query);
    next();
  };
};
var validate_middleware_default = validate;

// src/modules/auth/auth.route.ts
var router = Router();
router.post("/signup", validate_middleware_default({ body: signupSchema }), authController.signup);
router.post("/login", validate_middleware_default({ body: loginSchema }), authController.login);
var auth_route_default = router;

// src/modules/booking/booking.validation.ts
import { z as z2 } from "zod";
var createBookingSchema = z2.object({
  event_id: z2.number().int().positive("Invalid event ID"),
  tickets_booked: z2.number().int().positive("Must be at least 1")
});
var bookingIdParamSchema = z2.object({ id: z2.coerce.number().int().positive("Invalid booking ID") });

// src/modules/booking/booking.route.ts
import { Router as Router2 } from "express";

// src/middleware/auth.middleware.ts
import jwt2 from "jsonwebtoken";
var auth = (...allowedRoles) => {
  return async (req, _res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader) throw new AppError(401, "Unauthorized");
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : authHeader;
    if (!token) throw new AppError(401, "Unauthorized");
    let decoded;
    try {
      decoded = jwt2.verify(token, env_default.jwt_secret);
    } catch {
      throw new AppError(401, "Invalid or Expired Token");
    }
    if (allowedRoles.length > 0 && !allowedRoles.includes(decoded.role)) throw new AppError(403, "Forbidden");
    req.user = decoded;
    next();
  };
};
var auth_middleware_default = auth;

// src/modules/booking/booking.service.ts
var createBookingInDb = async (attendeeId, { event_id, tickets_booked }) => {
  const eventResult = await pool.query(
    `--sql
		SELECT id, organizer_id, date, available_seats, price
		FROM events
		WHERE id = $1
	`,
    [event_id]
  );
  const event = eventResult.rows[0];
  if (!event) throw new AppError(404, "Event not found");
  if (event.organizer_id === attendeeId) throw new AppError(403, "Organizers cannot book their own events");
  if (new Date(event.date) <= /* @__PURE__ */ new Date()) throw new AppError(400, "Cannot book tickets for a past event");
  if (event.available_seats < tickets_booked) throw new AppError(400, "Insufficient available seats for this event");
  const totalPrice = Number(event.price) * tickets_booked;
  await pool.query(
    `--sql
		UPDATE events
		SET available_seats = available_seats - $1, updated_at = NOW()
		WHERE id = $2
	`,
    [tickets_booked, event_id]
  );
  const bookingResult = await pool.query(
    `--sql
		INSERT INTO bookings (event_id, attendee_id, tickets_booked, total_price, status)
		VALUES ($1, $2, $3, $4, 'confirmed')
		RETURNING *
	`,
    [event_id, attendeeId, tickets_booked, totalPrice]
  );
  return bookingResult.rows[0];
};
var getUserBookingsFromDb = async (userId) => {
  const result = await pool.query(
    `--sql
		SELECT b.id,
			json_build_object(
				'id', e.id,
				'title', e.title,
				'date', to_char(e.date AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
				'location', e.location
			) AS event,
			b.tickets_booked,
			b.total_price,
			b.status,
			b.created_at
		FROM bookings AS b
		JOIN events AS e
		ON b.event_id = e.id
		WHERE b.attendee_id = $1
		ORDER BY b.created_at DESC
	`,
    [userId]
  );
  return result.rows;
};
var cancelBookingInDb = async (bookingId, userId) => {
  const bookingResult = await pool.query(
    `--sql
		SELECT b.*, e.date AS event_date
		FROM bookings AS b
		JOIN events AS e
		ON b.event_id = e.id
		WHERE b.id = $1
	`,
    [bookingId]
  );
  const booking = bookingResult.rows[0];
  if (!booking) throw new AppError(404, "Booking not found");
  if (booking.attendee_id !== userId) throw new AppError(403, "Forbidden");
  if (booking.status === "cancelled") throw new AppError(409, "Booking is already cancelled");
  if (new Date(booking.event_date) <= /* @__PURE__ */ new Date()) throw new AppError(400, "Cannot cancel booking for a past event");
  const updatedBooking = await pool.query(
    `--sql
		UPDATE bookings
		SET status = 'cancelled', updated_at = NOW()
		WHERE id = $1
		RETURNING *
	`,
    [bookingId]
  );
  await pool.query(
    `--sql
		UPDATE events
		SET available_seats = available_seats + $1, updated_at = NOW()
		WHERE id = $2
	`,
    [booking.tickets_booked, booking.event_id]
  );
  return updatedBooking.rows[0];
};
var bookingService = { createBookingInDb, getUserBookingsFromDb, cancelBookingInDb };

// src/modules/booking/booking.controller.ts
var createBooking = async (req, res) => {
  const userId = req.user?.id;
  if (!userId) throw new AppError(401, "Unauthorized");
  const booking = await bookingService.createBookingInDb(userId, req.body);
  sendResponse(res, {
    statusCode: 201,
    message: "Tickets booked successfully",
    data: booking
  });
};
var getMyBookings = async (req, res) => {
  const userId = req.user?.id;
  if (!userId) throw new AppError(401, "Unauthorized");
  const bookings = await bookingService.getUserBookingsFromDb(userId);
  sendResponse(res, {
    statusCode: 200,
    message: "Bookings retrieved successfully",
    data: bookings
  });
};
var cancelBooking = async (req, res) => {
  const userId = req.user?.id;
  if (!userId) throw new AppError(401, "Unauthorized");
  const cancelledBooking = await bookingService.cancelBookingInDb(Number(req.params.id), userId);
  sendResponse(res, {
    statusCode: 200,
    message: "Booking cancelled successfully",
    data: cancelledBooking
  });
};
var bookingController = { createBooking, getMyBookings, cancelBooking };

// src/modules/booking/booking.route.ts
var router2 = Router2();
router2.post("/", auth_middleware_default(), validate_middleware_default({ body: createBookingSchema }), bookingController.createBooking);
router2.get("/", auth_middleware_default(), bookingController.getMyBookings);
router2.patch("/:id/cancel", auth_middleware_default(), validate_middleware_default({ params: bookingIdParamSchema }), bookingController.cancelBooking);
var booking_route_default = router2;

// src/modules/event/event.validation.ts
import { z as z3 } from "zod";
var createEventSchema = z3.object({
  title: z3.string().trim().min(1, "Title is required"),
  description: z3.string().trim().min(1, "Description is required"),
  category: z3.string().trim().min(1, "Category is required"),
  date: z3.string().refine((val) => !Number.isNaN(Date.parse(val)), "Invalid date"),
  location: z3.string().trim().min(1, "Location is required"),
  total_seats: z3.number().int().positive("Total number of seats must be greater than 0"),
  price: z3.number().min(0, "Price must be 0 or greater")
});
var eventIdParamSchema = z3.object({ id: z3.coerce.number().int().positive("Invalid event ID") });
var updateEventSchema = createEventSchema.partial().refine((data) => Object.keys(data).length > 0, { message: "At least one field is required" });

// src/modules/event/event.route.ts
import { Router as Router3 } from "express";

// src/modules/event/event.service.ts
var insertEventIntoDb = async (organizerId, { title, description, category, date, location, total_seats, price }) => {
  const result = await pool.query(
    `--sql
		INSERT INTO events (title, description, category, date, location, total_seats, available_seats, price, organizer_id)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
		RETURNING *
	`,
    [title, description, category, date, location, total_seats, total_seats, price, organizerId]
  );
  return result.rows[0];
};
var getEventsFromDb = async (search) => {
  let result;
  if (search) {
    result = await pool.query(
      `--sql
		SELECT * FROM events
		WHERE title ILIKE $1
		OR description ILIKE $1
		ORDER BY created_at DESC
	`,
      [`%${search}%`]
    );
  } else {
    result = await pool.query(`--sql
			SELECT * FROM events ORDER BY created_at DESC
		`);
  }
  return result.rows;
};
var getEventFromDbById = async (id) => {
  const result = await pool.query(
    `--sql
		SELECT e.*, json_build_object(
				'id', u.id,
				'name', u.name,
				'email', u.email
			) AS organizer
		FROM events AS e
		JOIN users AS u
		ON e.organizer_id = u.id
		WHERE e.id = $1
	`,
    [id]
  );
  if (!result.rows.length) throw new AppError(404, "Event not found");
  return result.rows[0];
};
var updateEventInDb = async (eventId, userId, payload) => {
  const event = await pool.query(
    `--sql
		SELECT * FROM events WHERE id = $1
	`,
    [eventId]
  );
  if (!event.rows.length) throw new AppError(404, "Event not found");
  if (event.rows[0].organizer_id !== userId) throw new AppError(403, "Forbidden");
  let soldResult;
  let availableSeats;
  if (payload.total_seats) {
    soldResult = await pool.query(
      `--sql
			SELECT COALESCE(SUM(tickets_booked), 0) AS sold
			FROM bookings
			WHERE event_id = $1 AND status = 'confirmed'
		`,
      [eventId]
    );
    availableSeats = payload.total_seats - Number(soldResult.rows[0].sold);
    if (availableSeats < 0) throw new AppError(400, "Total seats cannot be less than the number of tickets already sold");
  }
  const updates = { ...payload };
  if (availableSeats !== void 0) {
    updates.available_seats = availableSeats;
  }
  const fields = [];
  const values = [];
  for (const [key, value] of Object.entries(updates)) {
    if (value !== void 0) {
      values.push(value);
      fields.push(`${key} = $${values.length}`);
    }
  }
  values.push(eventId);
  const result = await pool.query(
    `--sql
		UPDATE events
		SET ${fields.join(", ")}, updated_at = NOW()
		WHERE id = $${values.length}
		RETURNING *
	`,
    values
  );
  return result.rows[0];
};
var deleteEventFromDb = async (eventId, userId) => {
  const event = await pool.query(
    `--sql
		SELECT id, organizer_id FROM events WHERE id = $1
	`,
    [eventId]
  );
  if (!event.rows.length) throw new AppError(404, "Event not found");
  if (event.rows[0].organizer_id !== userId) throw new AppError(403, "Forbidden");
  const bookings = await pool.query(
    `--sql
		SELECT id FROM bookings
		WHERE event_id = $1 AND status = 'confirmed'
		LIMIT 1
	`,
    [eventId]
  );
  if (bookings.rows.length) throw new AppError(400, "Cannot delete event with confirmed bookings");
  await pool.query(
    `--sql
		DELETE FROM events
		WHERE id = $1
	`,
    [eventId]
  );
};
var eventService = { insertEventIntoDb, getEventsFromDb, getEventFromDbById, updateEventInDb, deleteEventFromDb };

// src/modules/event/event.controller.ts
var createEvent = async (req, res) => {
  const userId = req.user?.id;
  if (!userId) throw new AppError(401, "Unauthorized");
  const event = await eventService.insertEventIntoDb(userId, req.body);
  sendResponse(res, {
    statusCode: 201,
    message: "Event created successfully",
    data: event
  });
};
var getEvents = async (req, res) => {
  const search = typeof req.query.search === "string" ? req.query.search : void 0;
  const events = await eventService.getEventsFromDb(search);
  sendResponse(res, {
    statusCode: 200,
    message: "Events retrieved successfully",
    data: events
  });
};
var getSingleEvent = async (req, res) => {
  const events = await eventService.getEventFromDbById(Number(req.params.id));
  sendResponse(res, {
    statusCode: 200,
    message: "Event retrieved successfully",
    data: events
  });
};
var updateEvent = async (req, res) => {
  const userId = req.user?.id;
  if (!userId) throw new AppError(401, "Unauthorized");
  const updatedEvent = await eventService.updateEventInDb(Number(req.params.id), userId, req.body);
  sendResponse(res, {
    statusCode: 200,
    message: "Event updated successfully",
    data: updatedEvent
  });
};
var deleteEvent = async (req, res) => {
  const userId = req.user?.id;
  if (!userId) throw new AppError(401, "Unauthorized");
  await eventService.deleteEventFromDb(Number(req.params.id), userId);
  sendResponse(res, {
    statusCode: 200,
    message: "Event deleted successfully",
    data: null
  });
};
var eventController = { createEvent, getEvents, getSingleEvent, updateEvent, deleteEvent };

// src/modules/event/event.route.ts
var router3 = Router3();
router3.post("/", auth_middleware_default(USER_ROLE.organizer), validate_middleware_default({ body: createEventSchema }), eventController.createEvent);
router3.get("/", eventController.getEvents);
router3.get("/:id", validate_middleware_default({ params: eventIdParamSchema }), eventController.getSingleEvent);
router3.patch("/:id", auth_middleware_default(), validate_middleware_default({ params: eventIdParamSchema, body: updateEventSchema }), eventController.updateEvent);
router3.delete("/:id", auth_middleware_default(), validate_middleware_default({ params: eventIdParamSchema }), eventController.deleteEvent);
var event_route_default = router3;

// src/app.ts
var app = express();
app.use(cors());
app.use(express.json());
app.get("/", (req, res) => {
  sendResponse(res, {
    statusCode: 200,
    message: "Root"
  });
});
app.use("/api/v1/auth", auth_route_default);
app.use("/api/v1/events", event_route_default);
app.use("/api/v1/bookings", booking_route_default);
app.use(notFound_middleware_default);
app.use(error_middleware_default);
var app_default = app;

// src/server.ts
var main = async () => {
  await initDB();
  app_default.listen(env_default.port, () => {
    console.log(`The Express server is running on port ${env_default.port}`);
  });
};
main();
//# sourceMappingURL=server.js.map