import { AppError } from '../../errors/AppError';
import type { CreateBookingPayload } from './booking.validation';
import { pool } from '../../db';

const createBookingInDb = async (attendeeId: number, { event_id, tickets_booked }: CreateBookingPayload) => {
	const eventResult = await pool.query(
		`--sql
		SELECT id, organizer_id, date, available_seats, price
		FROM events
		WHERE id = $1
	`,
		[event_id],
	);

	const event = eventResult.rows[0];
	if (!event) throw new AppError(404, 'Event not found');
	if (event.organizer_id === attendeeId) throw new AppError(403, 'Organizers cannot book their own events');
	if (new Date(event.date) <= new Date()) throw new AppError(400, 'Cannot book tickets for a past event');
	if (event.available_seats < tickets_booked) throw new AppError(400, 'Insufficient available seats for this event');

	const totalPrice = Number(event.price) * tickets_booked;

	await pool.query(
		`--sql
		UPDATE events
		SET available_seats = available_seats - $1, updated_at = NOW()
		WHERE id = $2
	`,
		[tickets_booked, event_id],
	);

	const bookingResult = await pool.query(
		`--sql
		INSERT INTO bookings (event_id, attendee_id, tickets_booked, total_price, status)
		VALUES ($1, $2, $3, $4, 'confirmed')
		RETURNING *
	`,
		[event_id, attendeeId, tickets_booked, totalPrice],
	);

	return bookingResult.rows[0];
};

const getUserBookingsFromDb = async (userId: number) => {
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
		[userId],
	);

	return result.rows;
};

const cancelBookingInDb = async (bookingId: number, userId: number) => {
	const bookingResult = await pool.query(
		`--sql
		SELECT b.*, e.date AS event_date
		FROM bookings AS b
		JOIN events AS e
		ON b.event_id = e.id
		WHERE b.id = $1
	`,
		[bookingId],
	);

	const booking = bookingResult.rows[0];
	if (!booking) throw new AppError(404, 'Booking not found');
	if (booking.attendee_id !== userId) throw new AppError(403, 'Forbidden');
	if (booking.status === 'cancelled') throw new AppError(409, 'Booking is already cancelled');
	if (new Date(booking.event_date) <= new Date()) throw new AppError(400, 'Cannot cancel booking for a past event');

	const updatedBooking = await pool.query(
		`--sql
		UPDATE bookings
		SET status = 'cancelled', updated_at = NOW()
		WHERE id = $1
		RETURNING *
	`,
		[bookingId],
	);

	await pool.query(
		`--sql
		UPDATE events
		SET available_seats = available_seats + $1, updated_at = NOW()
		WHERE id = $2
	`,
		[booking.tickets_booked, booking.event_id],
	);

	return updatedBooking.rows[0];
};

export const bookingService = { createBookingInDb, getUserBookingsFromDb, cancelBookingInDb };

