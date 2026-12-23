import type { CreateEventPayload, UpdateEventPayload } from './event.validation';

import { AppError } from '../../errors/AppError';
import type { QueryResult } from 'pg';
import { pool } from '../../db';

const insertEventIntoDb = async (organizerId: number, { title, description, category, date, location, total_seats, price }: CreateEventPayload) => {
	const result = await pool.query(
		`--sql
		INSERT INTO events (title, description, category, date, location, total_seats, available_seats, price, organizer_id)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
		RETURNING *
	`,
		[title, description, category, date, location, total_seats, total_seats, price, organizerId],
	);

	return result.rows[0];
};

const getEventsFromDb = async (search?: string) => {
	let result: QueryResult;

	if (search) {
		result = await pool.query(
			`--sql
		SELECT * FROM events
		WHERE title ILIKE $1
		OR description ILIKE $1
		ORDER BY created_at DESC
	`,
			[`%${search}%`],
		);
	} else {
		result = await pool.query(`--sql
			SELECT * FROM events ORDER BY created_at DESC
		`);
	}

	return result.rows;
};

const getEventFromDbById = async (id: number) => {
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
		[id],
	);

	if (!result.rows.length) throw new AppError(404, 'Event not found');

	return result.rows[0];
};

const updateEventInDb = async (eventId: number, userId: number, payload: UpdateEventPayload) => {
	const event = await pool.query(
		`--sql
		SELECT * FROM events WHERE id = $1
	`,
		[eventId],
	);

	if (!event.rows.length) throw new AppError(404, 'Event not found');
	if (event.rows[0].organizer_id !== userId) throw new AppError(403, 'Forbidden');

	let soldResult: QueryResult;
	let availableSeats: number | undefined;

	if (payload.total_seats) {
		soldResult = await pool.query(
			`--sql
			SELECT COALESCE(SUM(tickets_booked), 0) AS sold
			FROM bookings
			WHERE event_id = $1 AND status = 'confirmed'
		`,
			[eventId],
		);

		availableSeats = payload.total_seats - Number(soldResult.rows[0].sold);

		if (availableSeats < 0) throw new AppError(400, 'Total seats cannot be less than the number of tickets already sold');
	}

	const updates: Record<string, unknown> = { ...payload };
	if (availableSeats !== undefined) {
		updates.available_seats = availableSeats;
	}

	const fields: string[] = [];
	const values: unknown[] = [];

	for (const [key, value] of Object.entries(updates)) {
		if (value !== undefined) {
			values.push(value);
			fields.push(`${key} = $${values.length}`);
		}
	}

	values.push(eventId);

	const result = await pool.query(
		`--sql
		UPDATE events
		SET ${fields.join(', ')}, updated_at = NOW()
		WHERE id = $${values.length}
		RETURNING *
	`,
		values,
	);

	return result.rows[0];
};

const deleteEventFromDb = async (eventId: number, userId: number) => {
	const event = await pool.query(
		`--sql
		SELECT id, organizer_id FROM events WHERE id = $1
	`,
		[eventId],
	);

	if (!event.rows.length) throw new AppError(404, 'Event not found');
	if (event.rows[0].organizer_id !== userId) throw new AppError(403, 'Forbidden');

	const bookings = await pool.query(
		`--sql
		SELECT id FROM bookings
		WHERE event_id = $1 AND status = 'confirmed'
		LIMIT 1
	`,
		[eventId],
	);

	if (bookings.rows.length) throw new AppError(400, 'Cannot delete event with confirmed bookings');

	const result = await pool.query(
		`--sql
		DELETE FROM events
		WHERE id = $1
	`,
		[eventId],
	);
};

export const eventService = { insertEventIntoDb, getEventsFromDb, getEventFromDbById, updateEventInDb, deleteEventFromDb };
