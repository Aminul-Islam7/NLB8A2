import { z } from 'zod';

export const createEventSchema = z.object({
	title: z.string().trim().min(1, 'Title is required'),
	description: z.string().trim().min(1, 'Description is required'),
	category: z.string().trim().min(1, 'Category is required'),
	date: z.string().refine(val => !Number.isNaN(Date.parse(val)), 'Invalid date'),
	location: z.string().trim().min(1, 'Location is required'),
	total_seats: z.number().int().positive('Total number of seats must be greater than 0'),
	price: z.number().min(0, 'Price must be 0 or greater '),
});

export const eventIdParamSchema = z.object({ id: z.coerce.number().int().positive('Invalid event ID') });

export const updateEventSchema = createEventSchema.partial().refine(data => Object.keys(data).length > 0, { message: 'At least one field is required' });

export type CreateEventPayload = z.infer<typeof createEventSchema>;
export type UpdateEventPayload = z.infer<typeof updateEventSchema>;
