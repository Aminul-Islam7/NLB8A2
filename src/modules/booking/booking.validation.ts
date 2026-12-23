import { z } from 'zod';

export const createBookingSchema = z.object({
	event_id: z.number().int().positive('Invalid event ID'),
	tickets_booked: z.number().int().positive('Must be at least 1'),
});

export const bookingIdParamSchema = z.object({ id: z.coerce.number().int().positive('Invalid booking ID') });

export type CreateBookingPayload = z.infer<typeof createBookingSchema>;
